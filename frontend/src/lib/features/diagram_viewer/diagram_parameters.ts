/* Types describing what a diagram's source exposes to the Controls. */

export const parameter_groups = ['general', 'styling', 'animation', 'copy'] as const;

export type ParameterGroup = (typeof parameter_groups)[number];

type ParameterBase = {
	name: string;
	label: string;
	group: ParameterGroup;
};

export type NumberParameter = ParameterBase & {
	kind: 'number';
	value: number;
	min: number;
	max: number;
	step: number;
};

export type ColorParameter = ParameterBase & {
	kind: 'color';
	value: string;
};

export type TextParameter = ParameterBase & {
	kind: 'text';
	value: string;
};

export type BooleanParameter = ParameterBase & {
	kind: 'boolean';
	value: boolean;
};

export type SelectParameter = ParameterBase & {
	kind: 'select';
	value: string;
	options: string[];
};

export type DiagramParameter =
	NumberParameter | ColorParameter | TextParameter | BooleanParameter | SelectParameter;

export type ParameterValue = DiagramParameter['value'];

export type ParameterValues = Record<string, ParameterValue>;

export type DiagramAnimation = {
	duration: number;
	loop: boolean;
};

/* ------------------------------------------------------------------ */
/* Driving Parameters                                                  */
/* ------------------------------------------------------------------ */

// Most Driving Parameters a diagram may declare.
export const max_driving_parameter_count = 5;

// Seconds a sweep takes from min to max when the source gives no sweep duration.
export const default_sweep_duration = 4;

export const slider_placements = ['inside', 'outside'] as const;

// Place the Driving Parameter sliders on the sheet or below it.
export type SliderPlacement = (typeof slider_placements)[number];

export const default_slider_placement: SliderPlacement = 'inside';

export type DrivingParameter = {
	parameter: NumberParameter;
	// Seconds a sweep takes from min to max, and again from max back to min.
	sweep_duration: number;
};

/* ------------------------------------------------------------------ */
/* Everything a diagram exposes                                        */
/* ------------------------------------------------------------------ */

export type DiagramControls = {
	parameters: DiagramParameter[];
	driving_parameters: DrivingParameter[];
	slider_placement: SliderPlacement;
	animation: DiagramAnimation | null;
};

// Name of the prop the viewer drives with the animation clock, in seconds.
export const time_prop = 'time';
