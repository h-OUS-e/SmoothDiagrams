<script lang="ts">
	import { get_asset_url } from '#lib/api/api_client.ts';
	import type { NodeSummary } from '#lib/api/api_types.ts';
	import { scroll_within } from '#lib/components/interactions/scroll_within.ts';
	import StepFrame from './StepFrame.svelte';
	import { layout_tree, type TreeFrame } from './tree_layout.ts';

	type Props = {
		nodes: NodeSummary[];
		selected_node_id: string | null;
		// Step on screen in the selected node, or null when it shows none of its own.
		selected_step_id: string | null;
		// Node a generation is drawing a step for, or null when nothing is being drawn.
		drawing_node_id: string | null;
		// Whether selecting other nodes is off, which it is while a generation runs.
		is_locked: boolean;
		// Select a node, and one of its steps when the frame shows a step.
		on_select: (node_id: string, step_id: string | null) => void;
	};

	let { nodes, selected_node_id, selected_step_id, drawing_node_id, is_locked, on_select }: Props =
		$props();

	let layout = $derived(layout_tree(nodes, drawing_node_id));

	let scroll_area: HTMLElement | undefined = $state();

	// Return a key for a frame that stays the same while the tree grows.
	function frame_key(frame: TreeFrame): string {
		return frame.step?.id ?? `${frame.node.id}:${frame.kind}`;
	}

	// Return whether a frame is the one on screen in the viewer.
	function is_frame_selected(frame: TreeFrame): boolean {
		if (frame.node.id !== selected_node_id) return false;
		if (frame.kind === 'step') return frame.step?.id === selected_step_id;
		return frame.kind !== 'drawing';
	}

	// Return whether the tree keeps a frame in view: the step being drawn, or else the selected frame.
	function is_frame_followed(frame: TreeFrame): boolean {
		return drawing_node_id === null ? is_frame_selected(frame) : frame.kind === 'drawing';
	}

	// Return whether a frame carries its node's export mark, which sits on the node's first frame.
	function shows_export_mark(frame: TreeFrame): boolean {
		return frame.is_node_start && frame.node.export_count > 0;
	}

	// Return whether a frame carries its node's failure mark, which sits on the node's last frame.
	function shows_failure_mark(frame: TreeFrame): boolean {
		return frame.is_node_end && frame.node.status === 'failed';
	}

	// Return the accessible name of a frame, followed by the node marks it carries.
	function describe_frame(frame: TreeFrame): string {
		const marks = [
			shows_export_mark(frame) ? `node ${frame.node_letter} exported` : null,
			shows_failure_mark(frame) ? `node ${frame.node_letter} failed` : null
		];
		return [name_frame(frame), ...marks].filter((part) => part !== null).join(', ');
	}

	// Return the name of a frame: the step it shows, or the node when it shows no step.
	function name_frame(frame: TreeFrame): string {
		switch (frame.kind) {
			case 'step':
				return frame.label === null
					? `Rejected step of ${frame.node_letter}`
					: `Step ${frame.label}`;
			case 'image':
				return `Uploaded edit ${frame.node_letter}`;
			case 'empty':
				return `Node ${frame.node_letter}, ${frame.node.status} without steps`;
			case 'drawing':
				return `Drawing step ${frame.label}`;
		}
	}

	// Return the text under the pointer: the step's reasoning, or the node's prompt.
	function describe_title(frame: TreeFrame): string {
		if (frame.kind === 'image') return 'An edit you uploaded';
		if (frame.step) {
			return frame.step.is_rejected
				? `Rejected: ${frame.step.step_reasoning}`
				: frame.step.step_reasoning;
		}
		return frame.node.prompt;
	}

	// Keep the followed frame in view as steps are drawn and the selection changes.
	$effect(() => {
		void layout;
		void selected_step_id;
		void selected_node_id;
		const followed = scroll_area?.querySelector<HTMLElement>('.followed');
		if (scroll_area && followed) scroll_within(scroll_area, followed);
	});
</script>

<section class="piece_tree scroll_area" aria-label="Steps of this piece" bind:this={scroll_area}>
	{#if nodes.length === 0}
		<p class="empty">This piece has no diagram yet. Describe one in the prompt box to start.</p>
	{:else}
		<div class="grid" style:width="{layout.width}px" style:height="{layout.height}px">
			<!-- Draw the links from each step to the nodes that fork from it. -->
			<svg class="links" aria-hidden="true">
				{#each layout.links as link (link.child_node_id)}
					<path d={link.path} />
				{/each}
			</svg>

			<!-- Show every step of every node as a frame, larger where another node forks from it. -->
			{#each layout.frames as frame (frame_key(frame))}
				<div
					class={[
						'slot',
						{
							followed: is_frame_followed(frame),
							exported: shows_export_mark(frame),
							failed: shows_failure_mark(frame)
						}
					]}
					style:left="{frame.x}px"
					style:top="{frame.y}px"
					style:width="{frame.width}px"
					style:height="{frame.height}px"
				>
					<StepFrame
						svg_markup={frame.step?.render_svg ?? null}
						image_url={frame.kind === 'image' && frame.node.image_asset_id
							? get_asset_url(frame.node.image_asset_id)
							: null}
						label={frame.label}
						description={describe_frame(frame)}
						title={describe_title(frame)}
						is_selected={is_frame_selected(frame)}
						is_rejected={frame.step?.is_rejected ?? false}
						is_drawing={frame.kind === 'drawing'}
						disabled={is_locked && frame.node.id !== selected_node_id}
						on_select={() => on_select(frame.node.id, frame.step?.id ?? null)}
					/>
				</div>
			{/each}
		</div>
	{/if}
</section>

<style>
	.piece_tree {
		min-width: 0;
		min-height: 0;
		padding: 1rem;
		overflow: auto;
		background: var(--color-panel);
	}

	.empty {
		margin: 0;
		color: var(--color-graphite);
	}

	.grid {
		position: relative;
	}

	.links {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		fill: none;
		stroke: var(--color-graphite);
		stroke-width: 1;
	}

	.slot {
		position: absolute;
	}

	/* Mark a node the director exported with a red tab under its first frame. */
	.exported::before {
		content: '';
		position: absolute;
		left: 0;
		bottom: -5px;
		width: 1.25rem;
		height: 3px;
		background: var(--color-marker);
	}

	/* Mark a node whose generation failed with a red corner on its last frame. */
	.failed::after {
		content: '';
		position: absolute;
		top: 1px;
		right: 1px;
		border: 5px solid transparent;
		border-top-color: var(--color-marker);
		border-right-color: var(--color-marker);
		pointer-events: none;
	}
</style>
