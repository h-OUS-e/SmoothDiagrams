<script lang="ts">
	type Props = {
		playing: boolean;
		size?: number;
	};

	let { playing, size = 16 }: Props = $props();
</script>

<!-- Show what a press does: pause while playing, play otherwise -->
<svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
	{#if playing}
		<rect x="5" y="4" width="5" height="16" rx="1" />
		<rect x="14" y="4" width="5" height="16" rx="1" />
	{:else}
		<path d="M7 3.5a1 1 0 0 1 1.5-.86l12 8a1.64 1.64 0 0 1 0 2.72l-12 8A1 1 0 0 1 7 20.5z" />
	{/if}
</svg>
