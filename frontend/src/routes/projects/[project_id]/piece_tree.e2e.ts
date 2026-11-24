import { expect, test, type Locator, type Page } from '@playwright/test';
import type { NodeDetail, PieceDetail, StepDetail } from '../../../lib/api/api_types.ts';
import {
	backend_url,
	empty_piece,
	generating_node,
	mock_project_routes,
	project,
	sample_render_svg
} from '../../../../e2e/mock_backend.ts';
import { sample_diagram_source } from '../../../../e2e/sample_diagram.ts';

// Return a finished node with a number of steps, forked from a step of another node.
function build_node(
	id_digit: string,
	step_count: number,
	parent_step: StepDetail | null
): NodeDetail {
	const node_id = `33333333-3333-4333-8333-33333333333${id_digit}`;
	const steps = Array.from({ length: step_count }, (_, step_index) => ({
		id: `44444444-4444-4444-8444-0000000000${id_digit}${step_index}`,
		node_id,
		step_index,
		source: sample_diagram_source,
		step_reasoning: `Reasoning of ${id_digit} ${step_index + 1}`,
		render_svg: sample_render_svg,
		is_rejected: false,
		rejection_reason: null,
		created_at: generating_node.created_at
	}));
	return {
		...generating_node,
		id: node_id,
		status: 'finished',
		parent_node_id: parent_step?.node_id ?? null,
		parent_step_id: parent_step?.id ?? null,
		parent_step,
		steps
	};
}

// Node A has three steps; B forks from A2 and C, made after it, forks from A3.
const node_a = build_node('1', 3, null);
const node_b = build_node('2', 2, node_a.steps[1]);
const node_c = build_node('3', 1, node_a.steps[2]);

// Answer the piece and node requests with the three nodes.
async function mock_branching_piece(page: Page) {
	const nodes = [node_a, node_b, node_c];
	const piece: PieceDetail = {
		...empty_piece,
		nodes: nodes.map((node) => ({ ...node, export_count: 0 }))
	};
	await page.route(`${backend_url}/pieces/${piece.id}`, (route) => route.fulfill({ json: piece }));
	for (const node of nodes) {
		await page.route(`${backend_url}/nodes/${node.id}`, (route) => route.fulfill({ json: node }));
	}
}

// Return the box of a step frame in the tree, which must be on screen.
async function read_box(frame: Locator) {
	const box = await frame.boundingBox();
	if (!box) throw new Error('Expected the step frame to be on screen');
	return box;
}

test.beforeEach(async ({ page }) => {
	await mock_project_routes(page);
	await mock_branching_piece(page);
	await page.goto(`/projects/${project.id}`);
});

test('names steps by node letter and step number, and draws forked steps larger', async ({
	page
}) => {
	const tree = page.getByRole('region', { name: 'Steps of this piece' });
	for (const name of ['A1', 'A2', 'A3', 'B1', 'B2', 'C1']) {
		await expect(tree.getByRole('button', { name: `Step ${name}`, exact: true })).toBeVisible();
	}

	// A2 and A3 are forked from, so they are larger than A1.
	const a1 = await read_box(tree.getByRole('button', { name: 'Step A1', exact: true }));
	const a2 = await read_box(tree.getByRole('button', { name: 'Step A2', exact: true }));
	const a3 = await read_box(tree.getByRole('button', { name: 'Step A3', exact: true }));
	expect(a2.width).toBeGreaterThan(a1.width);
	expect(a3.width).toBeGreaterThan(a1.width);

	// C continues A's row from its last step, and B drops to a row under A2.
	const b1 = await read_box(tree.getByRole('button', { name: 'Step B1', exact: true }));
	const c1 = await read_box(tree.getByRole('button', { name: 'Step C1', exact: true }));
	expect(c1.y + c1.height / 2).toBeCloseTo(a1.y + a1.height / 2, 0);
	expect(c1.x).toBeGreaterThan(a3.x + a3.width);
	expect(b1.y).toBeGreaterThan(a2.y + a2.height);
	expect(b1.x).toBeGreaterThan(a2.x);
});

test('selects a step of another node from the tree', async ({ page }) => {
	const tree = page.getByRole('region', { name: 'Steps of this piece' });

	// The newest node is selected first, on its newest step.
	await expect(page.getByLabel('Continue from C1')).toBeVisible();

	// Picking an earlier step of another node opens that node on that step.
	await tree.getByRole('button', { name: 'Step B1', exact: true }).click();
	await expect(page.getByLabel('Fork from B1')).toBeVisible();
	await expect(tree.getByRole('button', { name: 'Step B1', exact: true })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expect(page.getByText('Reasoning of 2 1')).toBeVisible();
});
