<script lang="ts">
	import DiagramThumbnail from '#lib/features/diagram_viewer/DiagramThumbnail.svelte';

	type Props = {
		// Rendered markup of a step, or null when there is none.
		svg_markup: string | null;
		// Address of an uploaded image, shown when there is no markup.
		image_url?: string | null;
		// Name shown in the corner, such as "B2"; null shows none.
		label: string | null;
		// Accessible name of the frame.
		description: string;
		// Text shown under the pointer.
		title?: string;
		is_selected?: boolean;
		is_rejected?: boolean;
		// Whether the frame stands for a step still being drawn, which cannot be selected.
		is_drawing?: boolean;
		disabled?: boolean;
		on_select?: () => void;
	};

	let {
		svg_markup,
		image_url = null,
		label,
		description,
		title,
		is_selected = false,
		is_rejected = false,
		is_drawing = false,
		disabled = false,
		on_select
	}: Props = $props();
</script>

{#if is_drawing}
	<span class="frame drawing" role="img" aria-label={description} {title}>
		{#if label}<span class="label">{label}</span>{/if}
	</span>
{:else}
	<button
		class={['frame', { selected: is_selected, rejected: is_rejected }]}
		type="button"
		aria-label={description}
		aria-pressed={is_selected}
		{title}
		{disabled}
		onclick={on_select}
	>
		<DiagramThumbnail {svg_markup} {image_url} label="" />
		{#if label}<span class="label">{label}</span>{/if}
	</button>
{/if}

<style>
	.frame {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		padding: 0;
		border: 1px solid var(--color-rule);
		background: var(--color-paper);
		cursor: pointer;
	}

	.frame:hover:not(:disabled, .drawing) {
		border-color: var(--color-graphite);
	}

	.frame:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.selected {
		border-color: var(--color-ink);
		box-shadow: 0 0 0 1px var(--color-ink);
	}

	.rejected {
		opacity: 0.55;
	}

	/* Strike a rejected step with the director's red. */
	.rejected::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(
			to top right,
			transparent calc(50% - 1px),
			var(--color-marker) calc(50% - 1px),
			var(--color-marker) calc(50% + 1px),
			transparent calc(50% + 1px)
		);
	}

	/* Mark the step being drawn with the model's blue. */
	.drawing {
		border-style: dashed;
		border-color: var(--color-blueprint);
		background: var(--color-blueprint-wash);
		cursor: default;
	}

	.label {
		position: absolute;
		left: 0;
		bottom: 0;
		padding: 0 0.1875rem;
		background: var(--color-paper);
		color: var(--color-graphite);
		font-size: 0.625rem;
		font-weight: 600;
		font-stretch: 85%;
		font-variant-numeric: tabular-nums;
		line-height: 1.3;
	}

	.selected .label {
		color: var(--color-ink);
	}

	.drawing .label {
		background: none;
		color: var(--color-blueprint);
	}
</style>
