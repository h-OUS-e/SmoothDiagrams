<script lang="ts">
	import PlayPauseIcon from '#lib/components/icons/PlayPauseIcon.svelte';

	type Props = {
		playing: boolean;
		value: number;
		min: number;
		max: number;
		step?: number | 'any';
		disabled?: boolean;
		play_label: string;
		pause_label: string;
		slider_label: string;
		value_text?: string;
		on_toggle_play: () => void;
		on_input: (value: number) => void;
		// Called once the director releases the slider or stops stepping it with the keyboard.
		on_change_ended?: () => void;
	};

	let {
		playing,
		value,
		min,
		max,
		step = 'any',
		disabled = false,
		play_label,
		pause_label,
		slider_label,
		value_text,
		on_toggle_play,
		on_input,
		on_change_ended
	}: Props = $props();

	let progress = $derived(
		max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0
	);
</script>

<!-- Show a play and pause button beside a range input that follows the current color -->
<div class="playback_slider" style:--playback-progress={`${progress}%`}>
	<button
		class="play_button"
		type="button"
		aria-label={playing ? pause_label : play_label}
		onclick={on_toggle_play}
	>
		<PlayPauseIcon {playing} />
	</button>
	<input
		class="slider"
		type="range"
		{min}
		{max}
		{step}
		{value}
		{disabled}
		aria-label={slider_label}
		aria-valuetext={value_text}
		oninput={(event) => on_input(Number(event.currentTarget.value))}
		onchange={() => on_change_ended?.()}
	/>
</div>

<style>
	.playback_slider {
		--button-size: var(--playback-button-size, 20px);

		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
	}

	.play_button {
		display: grid;
		flex: 0 0 var(--button-size);
		place-items: center;
		width: var(--button-size);
		height: var(--button-size);
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: currentColor;
		cursor: pointer;
	}

	/* Draw the icon in the button's contrast color, since the button background uses currentColor */
	.play_button :global(svg) {
		color: var(--playback-icon-color, #fff);
	}

	.slider {
		flex: 1;
		width: 100%;
		min-width: 0;
		height: 16px;
		margin: 0;
		appearance: none;
		background: transparent;
		color: inherit;
		cursor: pointer;
	}

	.slider:disabled {
		cursor: default;
	}

	.slider::-webkit-slider-runnable-track {
		height: 3px;
		border-radius: 999px;
		background: linear-gradient(
			to right,
			currentColor var(--playback-progress),
			color-mix(in srgb, currentColor 35%, transparent) var(--playback-progress)
		);
	}

	.slider::-moz-range-track {
		height: 3px;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 35%, transparent);
	}

	.slider::-moz-range-progress {
		height: 3px;
		border-radius: 999px;
		background: currentColor;
	}

	.slider::-webkit-slider-thumb {
		width: 10px;
		height: 10px;
		margin-top: -3.5px;
		appearance: none;
		border: 0;
		border-radius: 50%;
		background: currentColor;
	}

	.slider::-moz-range-thumb {
		width: 10px;
		height: 10px;
		border: 0;
		border-radius: 50%;
		background: currentColor;
	}

	.play_button:focus-visible,
	.slider:focus-visible {
		outline: 2px solid currentColor;
		outline-offset: 2px;
	}
</style>
