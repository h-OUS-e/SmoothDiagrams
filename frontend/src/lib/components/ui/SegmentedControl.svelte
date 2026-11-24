<script lang="ts" generics="Value extends string">
	type Option = {
		value: Value;
		label: string;
	};

	type Props = {
		// Name of the choice for assistive technology.
		label: string;
		options: readonly Option[];
		selected: Value;
		disabled?: boolean;
		on_select: (value: Value) => void;
	};

	let { label, options, selected, disabled = false, on_select }: Props = $props();

	// Name the radio inputs uniquely, so two controls on one page never share a group.
	const group_name = $props.id();
</script>

<!-- Show the options as one row of joined buttons, exactly one of them selected -->
<div class={['segmented_control', { disabled }]} role="radiogroup" aria-label={label}>
	{#each options as option (option.value)}
		<label class={['option', { selected: option.value === selected }]}>
			<input
				class="input"
				type="radio"
				name={group_name}
				value={option.value}
				checked={option.value === selected}
				{disabled}
				onchange={() => on_select(option.value)}
			/>
			{option.label}
		</label>
	{/each}
</div>

<style>
	.segmented_control {
		display: inline-flex;
		padding: 2px;
		border: 1px solid var(--color-rule);
		border-radius: 999px;
	}

	.option {
		position: relative;
		padding: 0.125rem 0.625rem;
		border-radius: 999px;
		color: var(--color-graphite);
		font-size: 0.8125rem;
		font-weight: 600;
		font-stretch: 92%;
		cursor: pointer;
	}

	.option:hover {
		color: var(--color-ink);
	}

	.selected {
		background: var(--color-ink);
		color: var(--color-desk);
	}

	.selected:hover {
		color: var(--color-desk);
	}

	/* Hide the radio input but keep it focusable, so the keyboard moves between options */
	.input {
		position: absolute;
		inset: 0;
		margin: 0;
		opacity: 0;
		cursor: inherit;
	}

	.option:has(.input:focus-visible) {
		outline: 2px solid var(--color-ink);
		outline-offset: 2px;
	}

	.disabled {
		opacity: 0.45;
	}

	.disabled .option {
		cursor: default;
	}

	.disabled .option:hover {
		color: var(--color-graphite);
	}

	.disabled .selected:hover {
		color: var(--color-desk);
	}
</style>
