<script lang="ts">
	import PlaybackSlider from '#lib/components/ui/PlaybackSlider.svelte';
	import type { NumberParameter } from '#lib/features/diagram_viewer/diagram_parameters.ts';
	import type { DrivingSweeps } from './driving_sweeps.svelte.ts';

	type Props = {
		driving_sweeps: DrivingSweeps;
		on_change: (name: string, value: number) => void;
		// Called once the director settles on a value, so a whole drag counts as one change.
		on_change_ended: () => void;
	};

	let { driving_sweeps, on_change, on_change_ended }: Props = $props();

	// Return the value as text with as many decimals as the parameter's step.
	function format_value(value: number, parameter: NumberParameter): string {
		const decimals = String(parameter.step).split('.')[1]?.length ?? 0;
		return value.toFixed(decimals);
	}
</script>

<!-- Show each Driving Parameter's label, sweep slider, and current value in shared columns -->
<div class="driving_sliders">
	{#each driving_sweeps.driving_parameters as driving_parameter (driving_parameter.parameter.name)}
		{@const parameter = driving_parameter.parameter}
		{@const value = driving_sweeps.value_of(driving_parameter)}
		{@const value_text = format_value(value, parameter)}
		<div class="driving_slider">
			<span class="label">{parameter.label}</span>
			<PlaybackSlider
				playing={!driving_sweeps.is_paused(parameter.name)}
				{value}
				min={parameter.min}
				max={parameter.max}
				step={parameter.step}
				play_label={`Play ${parameter.label}`}
				pause_label={`Pause ${parameter.label}`}
				slider_label={parameter.label}
				{value_text}
				on_toggle_play={() => driving_sweeps.toggle_play(parameter.name)}
				on_input={(next_value: number) => on_change(parameter.name, next_value)}
				{on_change_ended}
			/>
			<span class="value">{value_text}</span>
		</div>
	{/each}
</div>

<style>
	/* Align labels, sliders, and values across rows */
	.driving_sliders {
		--playback-button-size: 20px;

		display: grid;
		grid-template-columns: auto 1fr auto;
		gap: 4px 12px;
		font-size: 0.8125rem;
	}

	.driving_slider {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: subgrid;
		align-items: center;
		height: var(--playback-button-size);
	}

	.label {
		white-space: nowrap;
	}

	.value {
		min-width: 4ch;
		font-variant-numeric: tabular-nums;
		text-align: right;
	}
</style>
