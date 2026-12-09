/* Plan the frames of an animated GIF and write them into a file. */

import { applyPalette, GIFEncoder, quantize, type Encoder } from 'gifenc';
import type {
	DiagramAnimation,
	DrivingParameter
} from '#lib/features/diagram_viewer/diagram_parameters.ts';
import type { DiagramSize } from '#lib/features/diagram_viewer/viewer_outcome.ts';
import { sweep_value } from '#lib/features/driving_parameters/sweep.ts';
import { format_details } from './export_formats.ts';

// Frames a GIF shows for every second of the animation.
export const gif_frame_rate = 24;

// Longest a GIF may play before it repeats, in seconds, which keeps the file and the wait small.
export const gif_duration_limit = 30;

// Most colors one frame of a GIF can hold.
const palette_size = 256;

// A GIF stores how long each frame stays on screen in hundredths of a second.
const hundredths_per_second = 100;
const milliseconds_per_hundredth = 10;

// Largest share of its duration a sweep may be retimed by before a longer GIF is tried.
const retiming_tolerance = 0.2;

// Value of the encoder's repeat option that plays the animation again without end.
const repeat_without_end = 0;

export type GifFrame = {
	// Position of the animation clock the frame is drawn at, in seconds.
	time: number;
	// Value each swept Driving Parameter has in the frame, by parameter name.
	swept_values: Record<string, number>;
	// Hundredths of a second the frame stays on screen.
	delay: number;
};

export type GifPlan =
	// Whether a sweep runs faster or slower than on screen, so the GIF repeats without a jump.
	{ ok: true; frames: GifFrame[]; has_retimed_sweeps: boolean } | { ok: false; message: string };

/* ------------------------------------------------------------------ */
/* Frames                                                              */
/* ------------------------------------------------------------------ */

// Return the seconds a sweep takes to go from its minimum to its maximum and back.
function read_cycle_duration(driving_parameter: DrivingParameter): number {
	return 2 * driving_parameter.sweep_duration;
}

// Return the seconds one way of a sweep takes when it goes back and forth whole times in a GIF.
function retime_sweep(driving_parameter: DrivingParameter, gif_duration: number): number {
	const cycle_duration = read_cycle_duration(driving_parameter);
	const cycle_count = Math.max(1, Math.round(gif_duration / cycle_duration));
	return gif_duration / cycle_count / 2;
}

// Return the largest share of its duration any sweep is retimed by to fit a GIF.
function read_retiming(swept_parameters: DrivingParameter[], gif_duration: number): number {
	const retimings = swept_parameters.map((driving_parameter) => {
		const { sweep_duration } = driving_parameter;
		return (
			Math.abs(retime_sweep(driving_parameter, gif_duration) - sweep_duration) / sweep_duration
		);
	});
	return Math.max(0, ...retimings);
}

/**
 * Return the durations a GIF of a diagram could have, shortest first.
 *
 * A looping animation keeps its own pace, so the GIF plays it whole times. Without one,
 * the GIF plays whole cycles of one of the sweeps. An animation that plays once is given
 * the time to reach its end.
 *
 * Args:
 *   animation: The animation of the diagram, or null when it has none.
 *   swept_parameters: The Driving Parameters whose sweep the GIF plays.
 *
 * Returns:
 *   Every duration in seconds that fits the limit, or none when the motion is too long.
 */
function list_gif_durations(
	animation: DiagramAnimation | null,
	swept_parameters: DrivingParameter[]
): number[] {
	const cycle_durations = animation?.loop
		? [animation.duration]
		: swept_parameters.map(read_cycle_duration);
	const once_duration = animation !== null && !animation.loop ? animation.duration : 0;

	// List the whole repeats of every cycle, never more than one for each frame of the longest GIF.
	const repeat_limit = gif_duration_limit * gif_frame_rate;
	const durations = cycle_durations.flatMap((cycle_duration) => {
		const repeat_count = Math.min(Math.floor(gif_duration_limit / cycle_duration), repeat_limit);
		return Array.from({ length: repeat_count }, (_, index) => (index + 1) * cycle_duration);
	});

	// Offer the animation's own duration too, and drop what would cut it short.
	if (once_duration > 0 && once_duration <= gif_duration_limit) durations.push(once_duration);
	return durations
		.filter((duration) => duration >= once_duration)
		.sort((first, second) => first - second);
}

// Return the shortest duration that barely retimes the sweeps, or else the one that retimes them least.
function choose_gif_duration(durations: number[], swept_parameters: DrivingParameter[]): number {
	const retimings = durations.map((duration) => read_retiming(swept_parameters, duration));
	const fitting_index = retimings.findIndex((retiming) => retiming <= retiming_tolerance);
	return durations[
		fitting_index === -1 ? retimings.indexOf(Math.min(...retimings)) : fitting_index
	];
}

/**
 * Plan the frames that play a diagram's animation and sweeps as a GIF.
 *
 * The GIF repeats without a jump: it plays a looping animation whole times, and each sweep
 * goes back and forth whole times, a little faster or slower than on screen when it must.
 * The frames are spread evenly over the duration, as near to the frame rate as fits. Motion
 * that ends where it started leaves out the frame at its end, which is its first frame again.
 *
 * Args:
 *   animation: The animation of the diagram, or null when it has none.
 *   swept_parameters: The Driving Parameters whose sweep is playing.
 *
 * Returns:
 *   The time, the swept values, and the delay of every frame, or why there can be no GIF.
 */
export function plan_gif(
	animation: DiagramAnimation | null,
	swept_parameters: DrivingParameter[]
): GifPlan {
	if (animation === null && swept_parameters.length === 0) {
		return {
			ok: false,
			message:
				'A GIF plays the animation and the playing sweeps of a diagram, and this one has neither.'
		};
	}

	// Refuse motion that cannot fit the limit however the sweeps are retimed.
	const durations = list_gif_durations(animation, swept_parameters);
	if (durations.length === 0) {
		const reason =
			animation === null
				? 'every playing sweep takes longer'
				: `this animation runs for ${Number(animation.duration.toFixed(1))}`;
		return {
			ok: false,
			message: `A GIF can play at most ${gif_duration_limit} seconds, and ${reason}.`
		};
	}
	const duration = choose_gif_duration(durations, swept_parameters);
	const retimed_parameters = swept_parameters.map((driving_parameter) => ({
		...driving_parameter,
		sweep_duration: retime_sweep(driving_parameter, duration)
	}));

	// Split the duration into equal steps, one frame apart.
	const step_count = Math.max(1, Math.round(duration * gif_frame_rate));
	const step_duration = duration / step_count;
	const is_cycle = animation === null || animation.loop || swept_parameters.length > 0;
	const frame_count = is_cycle ? step_count : step_count + 1;

	// Return where the animation clock stands after some seconds of the GIF.
	const read_time = (elapsed: number) => {
		if (animation === null) return 0;
		return animation.loop ? elapsed % animation.duration : Math.min(elapsed, animation.duration);
	};

	// Round the start of every frame instead of its delay, so the rounding never adds up.
	const read_start = (frame_index: number) =>
		Math.round(frame_index * step_duration * hundredths_per_second);
	const frames = Array.from({ length: frame_count }, (_, frame_index) => {
		const elapsed = frame_index * step_duration;
		return {
			time: read_time(elapsed),
			swept_values: Object.fromEntries(
				retimed_parameters.map((driving_parameter) => [
					driving_parameter.parameter.name,
					sweep_value(driving_parameter, elapsed)
				])
			),
			delay: read_start(frame_index + 1) - read_start(frame_index)
		};
	});

	// Count a sweep as retimed only when the change is more than rounding.
	const has_retimed_sweeps = read_retiming(swept_parameters, duration) > 1e-9;
	return { ok: true, frames, has_retimed_sweeps };
}

/* ------------------------------------------------------------------ */
/* File                                                                */
/* ------------------------------------------------------------------ */

// Write frames of pixels into one GIF file that plays again without end.
export class GifWriter {
	#encoder: Encoder = GIFEncoder();
	#pixel_size: DiagramSize;

	constructor(pixel_size: DiagramSize) {
		this.#pixel_size = pixel_size;
	}

	// Add a frame from RGBA pixels, reduced to the colors that suit this frame best.
	add_frame(rgba_pixels: Uint8ClampedArray, frame: GifFrame) {
		const palette = quantize(rgba_pixels, palette_size);
		const indexed_pixels = applyPalette(rgba_pixels, palette);

		this.#encoder.writeFrame(indexed_pixels, this.#pixel_size.width, this.#pixel_size.height, {
			palette,
			delay: frame.delay * milliseconds_per_hundredth,
			repeat: repeat_without_end
		});
	}

	// Close the file and return it.
	finish(): Blob {
		this.#encoder.finish();
		return new Blob([this.#encoder.bytes()], { type: format_details.gif.media_type });
	}
}
