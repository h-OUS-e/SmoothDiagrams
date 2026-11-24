<script lang="ts">
	import PlaybackSlider from '#lib/components/ui/PlaybackSlider.svelte';
	import type { DiagramAnimation } from '#lib/features/diagram_viewer/diagram_parameters.ts';

	type Props = {
		animation: DiagramAnimation;
		// Position of the animation clock, in seconds.
		time: number;
		on_time_change: (time: number) => void;
	};

	let { animation, time, on_time_change }: Props = $props();

	let is_playing = $state(false);

	// Start from the beginning when play is pressed at the end of an animation that does not loop.
	function toggle_playing() {
		if (!is_playing && time >= animation.duration) on_time_change(0);
		is_playing = !is_playing;
	}

	// Advance the clock on every animation frame while playing.
	$effect(() => {
		if (!is_playing) return;

		let last_frame_time = performance.now();
		let frame_id = requestAnimationFrame(function advance(frame_time) {
			const elapsed = (frame_time - last_frame_time) / 1000;
			last_frame_time = frame_time;

			// Wrap around when looping; otherwise stop at the end.
			let next_time = time + elapsed;
			if (next_time >= animation.duration) {
				if (animation.loop) {
					next_time %= animation.duration;
				} else {
					next_time = animation.duration;
					is_playing = false;
				}
			}
			on_time_change(next_time);
			frame_id = requestAnimationFrame(advance);
		});

		return () => cancelAnimationFrame(frame_id);
	});
</script>

<!-- Show the play button and the time scrubber, then the time out of the duration -->
<div class="playback_bar">
	<PlaybackSlider
		playing={is_playing}
		value={time}
		min={0}
		max={animation.duration}
		step={0.01}
		play_label="Play the animation"
		pause_label="Pause the animation"
		slider_label="Animation time"
		value_text={`${time.toFixed(1)} of ${animation.duration.toFixed(1)} seconds`}
		on_toggle_play={toggle_playing}
		on_input={on_time_change}
	/>

	<span class="time">{time.toFixed(1)} / {animation.duration.toFixed(1)} s</span>
</div>

<style>
	.playback_bar {
		--playback-icon-color: var(--color-desk);

		display: flex;
		align-items: center;
		gap: 0.625rem;
		color: var(--color-ink);
	}

	.time {
		flex: none;
		color: var(--color-graphite);
		font-size: 0.8125rem;
		font-variant-numeric: tabular-nums;
	}
</style>
