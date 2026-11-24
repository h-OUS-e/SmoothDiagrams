<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { SliderPlacement } from './diagram_parameters.ts';

	type Props = {
		// Width divided by height of the drawing.
		aspect_ratio: number;
		slider_placement: SliderPlacement;
		drawing: Snippet;
		// Sliders to show on or below the sheet, or undefined to show the drawing alone.
		sliders?: Snippet;
	};

	let { aspect_ratio, slider_placement, drawing, sliders }: Props = $props();

	// Space between the sheet and sliders placed below it, in pixels.
	const outside_gap = 12;

	let inside_height = $state(0);
	let outside_height = $state(0);

	let shows_inside = $derived(sliders !== undefined && slider_placement === 'inside');
	let shows_outside = $derived(sliders !== undefined && slider_placement === 'outside');

	// Height the sliders take from the stage, which the drawing gives up to keep its proportions.
	let sliders_height = $derived(
		(shows_inside ? inside_height : 0) + (shows_outside ? outside_height + outside_gap : 0)
	);
</script>

<div
	class="diagram_block"
	style:--aspect-ratio={aspect_ratio}
	style:--sliders-height={`${sliders_height}px`}
	style:--outside-gap={`${outside_gap}px`}
>
	<!-- Show the drawing on a sheet, with the sliders on the sheet or below it -->
	<div class="diagram_frame">
		<div class="sheet">
			<div class="drawing">
				{@render drawing()}
			</div>

			{#if shows_inside && sliders}
				<div class="inside_sliders" bind:offsetHeight={inside_height}>
					{@render sliders()}
				</div>
			{/if}
		</div>

		{#if shows_outside && sliders}
			<div class="outside_sliders" bind:offsetHeight={outside_height}>
				{@render sliders()}
			</div>
		{/if}
	</div>
</div>

<style>
	.diagram_block {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		container-type: size;
	}

	/* Fit the drawing in the stage after the sliders take their height */
	.diagram_frame {
		display: flex;
		flex-direction: column;
		gap: var(--outside-gap);
		width: min(100cqw, calc((100cqh - var(--sliders-height)) * var(--aspect-ratio)));
	}

	.sheet {
		background: var(--color-sheet);
		box-shadow:
			0 1px 0 var(--color-rule),
			0 18px 40px -22px rgb(27 29 33 / 0.45);
	}

	.drawing {
		aspect-ratio: var(--aspect-ratio);
	}

	/* Draw sliders on the sheet in the sheet's own ink, which stays dark in every theme */
	.inside_sliders {
		--playback-icon-color: var(--color-sheet);

		padding: 4px 16px 14px;
		color: var(--color-sheet-ink);
	}

	.outside_sliders {
		--playback-icon-color: var(--color-desk);

		color: var(--color-ink);
	}
</style>
