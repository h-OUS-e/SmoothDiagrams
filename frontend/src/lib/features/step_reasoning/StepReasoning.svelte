<script lang="ts">
	import type { StepDetail } from '#lib/api/api_types.ts';
	import { number_steps, step_label } from '#lib/features/piece_tree/step_labels.ts';

	type Props = {
		// Every step of the node, rejected ones included.
		steps: StepDetail[];
		selected_step: StepDetail | null;
		// Letter of the node in the piece's tree, which names its steps.
		node_letter: string;
		// Whether a step is being written right now.
		is_drawing: boolean;
		// Step Reasoning of the step being written, as far as it has streamed.
		drawing_reasoning: string;
		// Problem with the latest attempt, while the model repairs it.
		failure_message: string | null;
	};

	let { steps, selected_step, node_letter, is_drawing, drawing_reasoning, failure_message }: Props =
		$props();

	let step_numbers = $derived(number_steps(steps));
	let kept_count = $derived(step_numbers.filter((step_number) => step_number !== null).length);
	let drawing_label = $derived(step_label(node_letter, kept_count + 1));

	// Name the selected step, or say it was rejected, since a rejected step has no number.
	let selected_label = $derived.by(() => {
		if (!selected_step) return null;
		const step_number = step_numbers[steps.indexOf(selected_step)];
		return step_number === null || step_number === undefined
			? 'Rejected'
			: step_label(node_letter, step_number);
	});

	let is_following = $derived(
		is_drawing && selected_step?.id === steps.findLast((step) => !step.is_rejected)?.id
	);
</script>

<!-- Show the reasoning of the step being drawn, or of the selected step. -->
<p class="step_reasoning" aria-live="polite">
	{#if failure_message && is_drawing}
		<span class="repair">Repairing a step that did not render.</span>
	{:else if (is_following || !selected_step) && is_drawing}
		<span class="label">{drawing_label}</span>
		{drawing_reasoning || 'Thinking about the next step.'}
	{:else if selected_step}
		<span class="label">{selected_label}</span>
		{selected_step.step_reasoning}
		{#if selected_step.is_rejected && selected_step.rejection_reason}
			<span class="rejection">You rejected it: {selected_step.rejection_reason}</span>
		{/if}
	{/if}
</p>

<style>
	.step_reasoning {
		min-height: 2.8em;
		margin: 0;
		color: var(--color-blueprint);
		font-family: var(--font-note);
		font-size: 1rem;
		font-style: italic;
		line-height: 1.4;
	}

	/* Name the step in the interface's own type, apart from the model's words. */
	.label {
		margin-right: 0.375rem;
		color: var(--color-graphite);
		font-family: var(--font-sans);
		font-size: 0.75rem;
		font-style: normal;
		font-weight: 600;
		font-stretch: 85%;
		font-variant-numeric: tabular-nums;
	}

	.repair {
		color: var(--color-graphite);
	}

	.rejection {
		display: block;
		color: var(--color-marker);
		font-family: var(--font-sans);
		font-size: 0.8125rem;
		font-style: normal;
	}
</style>
