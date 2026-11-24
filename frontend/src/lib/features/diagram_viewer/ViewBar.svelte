<script lang="ts">
	import SegmentedControl from '#lib/components/ui/SegmentedControl.svelte';
	import type { SliderPlacement } from './diagram_parameters.ts';
	import type { DiagramView } from './viewer_choices.svelte.ts';

	type Props = {
		view: DiagramView;
		slider_placement: SliderPlacement;
		// Whether the diagram declares Driving Parameters, without which there is only Static View.
		has_driving_parameters: boolean;
		on_view_change: (view: DiagramView) => void;
		on_slider_placement_change: (slider_placement: SliderPlacement) => void;
	};

	let {
		view,
		slider_placement,
		has_driving_parameters,
		on_view_change,
		on_slider_placement_change
	}: Props = $props();

	const view_options = [
		{ value: 'parametric', label: 'Parametric' },
		{ value: 'static', label: 'Static' }
	] as const;

	const slider_placement_options = [
		{ value: 'inside', label: 'Inside' },
		{ value: 'outside', label: 'Outside' }
	] as const;

	let is_parametric = $derived(has_driving_parameters && view === 'parametric');
</script>

<!-- Offer how the viewer shows the diagram, and where the Driving Parameter sliders sit -->
<div class="view_bar">
	<SegmentedControl
		label="View"
		options={view_options}
		selected={has_driving_parameters ? view : 'static'}
		disabled={!has_driving_parameters}
		on_select={on_view_change}
	/>

	<SegmentedControl
		label="Slider placement"
		options={slider_placement_options}
		selected={slider_placement}
		disabled={!is_parametric}
		on_select={on_slider_placement_change}
	/>
</div>

<style>
	.view_bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
	}
</style>
