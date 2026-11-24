/* Sweeps of the shown diagram's Driving Parameters: which ones play, and the frames that move them. */

import { MediaQuery } from 'svelte/reactivity';
import type {
	DrivingParameter,
	ParameterValue
} from '#lib/features/diagram_viewer/diagram_parameters.ts';
import { sweep_phase, sweep_position } from './sweep.ts';

// What the sweeps read from and write to, which belongs to whoever holds the parameter values.
export type SweepTarget = {
	// Return the value the director gave a parameter, or undefined while it is at its default.
	read_value: (name: string) => ParameterValue | undefined;
	// Show a value a sweep reached, without counting it as a change the director made.
	write_value: (name: string, value: number) => void;
	// Return whether sweeps the director has not played or paused start playing.
	is_autoplay_allowed: () => boolean;
};

export class DrivingSweeps {
	driving_parameters: DrivingParameter[] = $state.raw([]);

	// Pause choice per parameter name, missing until the director presses play or pause, or drags.
	#paused_by_director: Record<string, boolean> = $state({});

	// Progress of each sweep by parameter name, kept outside reactive state since only the frames read it.
	#phases: Record<string, number> = {};
	#forward: Record<string, boolean> = {};

	// Value each sweep wrote last, which shows when something else moved the parameter.
	#written_values: Record<string, number> = {};

	#reduced_motion = new MediaQuery('(prefers-reduced-motion: reduce)', false);
	#target: SweepTarget;

	// Names of the Driving Parameters whose sweep is playing.
	playing_names: string[] = $derived(
		this.driving_parameters
			.map((driving_parameter) => driving_parameter.parameter.name)
			.filter((name) => !this.is_paused(name))
	);

	constructor(target: SweepTarget) {
		this.#target = target;
	}

	// Return the value a Driving Parameter shows, falling back to its default.
	value_of(driving_parameter: DrivingParameter): number {
		const value = this.#target.read_value(driving_parameter.parameter.name);
		return typeof value === 'number' ? value : driving_parameter.parameter.value;
	}

	// Return the director's pause choice, or pause untouched sweeps when autoplay or motion is unwanted.
	is_paused(name: string): boolean {
		return (
			this.#paused_by_director[name] ??
			(this.#reduced_motion.current || !this.#target.is_autoplay_allowed())
		);
	}

	toggle_play(name: string) {
		this.#paused_by_director[name] = !this.is_paused(name);
	}

	pause(name: string) {
		this.#paused_by_director[name] = true;
	}

	// Take the Driving Parameters of a newly rendered step, keeping the pause choices made so far.
	set_driving_parameters(driving_parameters: DrivingParameter[]) {
		this.driving_parameters = driving_parameters;
	}

	// Forget every Driving Parameter, pause choice, and sweep progress, as for another node.
	reset() {
		this.driving_parameters = [];
		this.#paused_by_director = {};
		this.#phases = {};
		this.#forward = {};
		this.#written_values = {};
	}

	// Move every playing sweep on each animation frame, and return the function that stops them.
	run_frames(): (() => void) | undefined {
		// Read the playing sweeps here, so an effect that calls this restarts when they change.
		const playing_names = this.playing_names;
		const playing = this.driving_parameters.filter((driving_parameter) =>
			playing_names.includes(driving_parameter.parameter.name)
		);
		if (playing.length === 0) return;

		// Advance every playing sweep by the time since the previous frame.
		let previous_time: number | undefined;
		const step = (time: number) => {
			const elapsed = previous_time === undefined ? 0 : (time - previous_time) / 1000;
			previous_time = time;
			for (const driving_parameter of playing) this.#advance(driving_parameter, elapsed);
			frame_id = requestAnimationFrame(step);
		};
		let frame_id = requestAnimationFrame(step);

		return () => cancelAnimationFrame(frame_id);
	}

	// Move one Driving Parameter along its sweep by the elapsed seconds.
	#advance(driving_parameter: DrivingParameter, elapsed: number) {
		const { parameter, sweep_duration } = driving_parameter;
		const range = parameter.max - parameter.min;
		const value = this.value_of(driving_parameter);

		// Start from the value on screen when something other than this sweep moved it.
		let phase: number | undefined = this.#phases[parameter.name];
		if (phase === undefined || value !== this.#written_values[parameter.name]) {
			const forward = this.#forward[parameter.name] ?? true;
			phase = sweep_phase((value - parameter.min) / range, forward);
		}

		// Advance the phase so one way of the sweep takes the sweep duration.
		phase = (phase + elapsed / sweep_duration) % 2;
		const next_value = parameter.min + range * sweep_position(phase);
		this.#phases[parameter.name] = phase;
		this.#forward[parameter.name] = phase < 1;
		this.#written_values[parameter.name] = next_value;
		this.#target.write_value(parameter.name, next_value);
	}
}
