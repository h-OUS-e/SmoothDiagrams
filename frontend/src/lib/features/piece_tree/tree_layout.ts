/* Place the steps of a piece's nodes: each node is a run of frames, and a node forked from an earlier step drops to a row below that step. */

import type { NodeSummary, StepSummary } from '#lib/api/api_types.ts';
import { letter_nodes, number_steps, step_label } from './step_labels.ts';

// Size of a step frame, and of a frame another node forks from, in pixels.
const frame_width = 56;
const frame_height = 42;
const fork_frame_width = 88;
const fork_frame_height = 66;

// Space between frames of one node, along a link, and between rows, in pixels.
const frame_gap = 4;
const link_length = 20;
const row_gap = 14;
const row_pitch = fork_frame_height + row_gap;

// What a frame shows: a step, an uploaded image, a node with nothing drawn, or the step being drawn.
export type TreeFrameKind = 'step' | 'image' | 'empty' | 'drawing';

export type TreeFrame = {
	node: NodeSummary;
	kind: TreeFrameKind;
	// The step a frame of kind step shows; null for every other kind.
	step: StepSummary | null;
	node_letter: string;
	// Name such as "B2", or the node's letter for a frame that is not a step; null for a rejected step.
	label: string | null;
	// Whether another node forks from the frame, which draws it larger.
	is_fork: boolean;
	is_node_start: boolean;
	is_node_end: boolean;
	x: number;
	y: number;
	width: number;
	height: number;
};

export type TreeLink = {
	child_node_id: string;
	// SVG path from the frame the child forks from to the child's first frame.
	path: string;
};

export type TreeLayout = {
	frames: TreeFrame[];
	links: TreeLink[];
	width: number;
	height: number;
};

type UnplacedFrame = Omit<TreeFrame, 'x' | 'y' | 'is_node_start' | 'is_node_end'>;

/**
 * Lay out a piece's nodes as runs of frames, one frame per step.
 *
 * The first child forked from a node's last frame continues the row; every other child drops
 * to a new row under the frame it forks from. Children are placed latest fork first, so a link
 * dropping from an earlier frame passes left of every branch already placed.
 *
 * Args:
 *   nodes: Every node of the piece, oldest first.
 *   drawing_node_id: The node a generation is drawing a step for, which gets a frame for it.
 *
 * Returns:
 *   A position for every frame, the links between nodes, and the size of the whole tree.
 */
export function layout_tree(nodes: NodeSummary[], drawing_node_id: string | null): TreeLayout {
	const letters = letter_nodes(nodes);

	// Group the nodes by parent; a node whose parent is gone counts as a root.
	const node_ids = new Set(nodes.map((node) => node.id));
	const children_by_parent = new Map<string | null, NodeSummary[]>();
	for (const node of nodes) {
		const parent_id =
			node.parent_node_id !== null && node_ids.has(node.parent_node_id)
				? node.parent_node_id
				: null;
		children_by_parent.set(parent_id, [...(children_by_parent.get(parent_id) ?? []), node]);
	}

	// Collect the steps other nodes fork from, which are drawn larger.
	const fork_step_ids = new Set(
		nodes.flatMap((node) => (node.parent_step_id === null ? [] : [node.parent_step_id]))
	);

	const frames: TreeFrame[] = [];
	const links: TreeLink[] = [];
	let next_row = 0;

	// Return the frames of a node in the order they were drawn, before they are placed.
	function list_frames(node: NodeSummary): UnplacedFrame[] {
		const letter = letters.get(node.id) ?? '';
		const has_children = (children_by_parent.get(node.id)?.length ?? 0) > 0;
		const node_frame = (kind: TreeFrameKind, label: string | null, is_fork: boolean) => ({
			node,
			kind,
			step: null,
			node_letter: letter,
			label,
			is_fork,
			width: is_fork ? fork_frame_width : frame_width,
			height: is_fork ? fork_frame_height : frame_height
		});

		// Show an uploaded node as its image, which children fork from as a whole.
		if (node.kind === 'uploaded') return [node_frame('image', letter, has_children)];

		// Show every step, rejected ones included, numbering only the kept ones.
		const step_numbers = number_steps(node.steps);
		const node_frames: UnplacedFrame[] = node.steps.map((step, index) => {
			const step_number = step_numbers[index];
			const is_fork = fork_step_ids.has(step.id);
			return {
				...node_frame(
					'step',
					step_number === null ? null : step_label(letter, step_number),
					is_fork
				),
				step
			};
		});

		// Add the frame of the step being drawn, named after the next kept step.
		if (node.id === drawing_node_id) {
			const kept_count = step_numbers.filter((step_number) => step_number !== null).length;
			node_frames.push(node_frame('drawing', step_label(letter, kept_count + 1), false));
		}

		// Keep a node without steps visible, so it can still be selected.
		if (node_frames.length === 0) node_frames.push(node_frame('empty', letter, has_children));
		return node_frames;
	}

	// Return the index of the frame a child forks from: its parent step, or the last frame.
	function find_fork_index(node_frames: TreeFrame[], child: NodeSummary): number {
		const index = node_frames.findIndex((frame) => frame.step?.id === child.parent_step_id);
		return index === -1 ? node_frames.length - 1 : index;
	}

	// Place a node's frames on a row, then its children beside or below the frames they fork from.
	function place(node: NodeSummary, start_x: number, row: number) {
		const row_top = row * row_pitch;
		const row_middle = row_top + fork_frame_height / 2;

		// Lay the frames side by side, centered on the row.
		const unplaced_frames = list_frames(node);
		let x = start_x;
		const node_frames = unplaced_frames.map((frame, index) => {
			const placed: TreeFrame = {
				...frame,
				is_node_start: index === 0,
				is_node_end: index === unplaced_frames.length - 1,
				x,
				y: row_middle - frame.height / 2
			};
			x += frame.width + frame_gap;
			return placed;
		});
		frames.push(...node_frames);

		// Order the children by the frame they fork from, latest first; the sort keeps creation order on ties.
		const last_index = node_frames.length - 1;
		const children = (children_by_parent.get(node.id) ?? [])
			.map((child) => ({ child, fork_index: find_fork_index(node_frames, child) }))
			.sort((first, second) => second.fork_index - first.fork_index);

		// Continue the row once from the last frame; drop every other child under its frame.
		let is_row_continued = false;
		for (const { child, fork_index } of children) {
			const fork_frame = node_frames[fork_index];
			if (fork_index === last_index && !is_row_continued) {
				is_row_continued = true;
				const fork_right = fork_frame.x + fork_frame.width;
				const child_x = fork_right + link_length;
				links.push({ child_node_id: child.id, path: `M${fork_right} ${row_middle}H${child_x}` });
				place(child, child_x, row);
			} else {
				next_row += 1;
				const child_row = next_row;
				const fork_middle = fork_frame.x + fork_frame.width / 2;
				const fork_bottom = fork_frame.y + fork_frame.height;
				const child_x = fork_middle + link_length;
				const child_middle = child_row * row_pitch + fork_frame_height / 2;
				links.push({
					child_node_id: child.id,
					path: `M${fork_middle} ${fork_bottom}V${child_middle}H${child_x}`
				});
				place(child, child_x, child_row);
			}
		}
	}

	// Start every root on a row of its own.
	(children_by_parent.get(null) ?? []).forEach((root, index) => {
		if (index > 0) next_row += 1;
		place(root, 0, next_row);
	});

	return {
		frames,
		links,
		width: Math.max(0, ...frames.map((frame) => frame.x + frame.width)),
		height: frames.length === 0 ? 0 : (next_row + 1) * row_pitch - row_gap
	};
}
