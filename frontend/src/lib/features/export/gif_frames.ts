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
const milliseconds_per_second = 1000;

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

export type GifPlan = { ok: true; frames: GifFrame[] } | { ok: false; message: string };

/* ------------------------------------------------------------------ */
/* Frames                                                              */
/* ------------------------------------------------------------------ */

// Return the greatest whole number that divides two whole numbers.
function greatest_common_divisor(first: number, second: number): number {
	return second === 0 ? first : greatest_common_divisor(second, first % second);
}

// Return the smallest whole number that two whole numbers both divide.
function least_common_multiple(first: number, second: number): number {
	return (first / greatest_common_divisor(first, second)) * second;
}

// Return seconds as a whole number of milliseconds, and never as none.
function to_milliseconds(seconds: number): number {
	return Math.max(1, Math.round(seconds * milliseconds_per_second));
}

/**
 * Return the seconds a GIF plays before it repeats, or null when nothing in the diagram moves.
 *
 * A looping animation and every sweep come back to where they started, so the GIF lasts
 * until all of them do at once and repeats without a jump. An animation that plays once is
 * given the time to reach its end, and then holds it.
 *
 * Args:
 *   animation: The animation of the diagram, or null when it has none.
 *   swept_parameters: The Driving Parameters whose sweep the GIF plays.
 *
 * Returns:
 *   The duration in seconds, with whether the motion ends where it started.
 */
function read_gif_duration(
	animation: DiagramAnimation | null,
	swept_parameters: DrivingParameter[]
): { duration: number; is_cycle: boolean } | null {
	// Collect how long each motion takes to come back to where it started.
	const cycle_durations = swept_parameters.map((driving_parameter) =>
		to_milliseconds(2 * driving_parameter.sweep_duration)
	);
	if (animation?.loop) cycle_durations.push(to_milliseconds(animation.duration));
	const once_duration = animation !== null && !animation.loop ? animation.duration : 0;

	// Play an animation on its own from its start to its end.
	if (cycle_durations.length === 0) {
		return once_duration > 0 ? { duration: once_duration, is_cycle: false } : null;
	}

	// Repeat the shared cycle until an animation that plays once has reached its end.
	const cycle_duration = cycle_durations.reduce(least_common_multiple) / milliseconds_per_second;
	const cycle_count = Math.max(1, Math.ceil(once_duration / cycle_duration));
	return { duration: cycle_duration * cycle_count, is_cycle: true };
}

/**
 * Plan the frames that play a diagram's animation and sweeps as a GIF.
 *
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
	const gif_duration = read_gif_duration(animation, swept_parameters);
	if (gif_duration === null) {
		return {
			ok: false,
			message:
				'A GIF plays the animation and the playing sweeps of a diagram, and this one has neither.'
		};
	}
	const { duration, is_cycle } = gif_duration;
	if (duration > gif_duration_limit) {
		const way_out = swept_parameters.length > 0 ? ' Pause a sweep to leave it out.' : '';
		return {
			ok: false,
			message: `A GIF can play at most ${gif_duration_limit} seconds, and this diagram needs ${Number(duration.toFixed(1))} to play through.${way_out}`
		};
	}

	// Split the duration into equal steps, one frame apart.
	const step_count = Math.max(1, Math.round(duration * gif_frame_rate));
	const step_duration = duration / step_count;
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
				swept_parameters.map((driving_parameter) => [
					driving_parameter.parameter.name,
					sweep_value(driving_parameter, elapsed)
				])
			),
			delay: read_start(frame_index + 1) - read_start(frame_index)
		};
	});
	return { ok: true, frames };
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
