import { expect, test, type Page } from '@playwright/test';
import {
	backend_url,
	build_finished_node,
	mock_piece_with_node,
	mock_project_routes,
	project
} from '../../../../e2e/mock_backend.ts';
import { driving_diagram_source } from '../../../../e2e/sample_diagram.ts';

const node = build_finished_node(driving_diagram_source);

// Return the radius of the diagram's outer ring, which grows with the swept spacing.
async function read_outer_radius(page: Page): Promise<string | null> {
	const diagram = page.frameLocator('iframe[title="Diagram"]').first();
	return diagram.locator('circle').last().getAttribute('r');
}

test.beforeEach(async ({ page }) => {
	await mock_project_routes(page);
	await mock_piece_with_node(page, node);
	await page.route(`${backend_url}/nodes/${node.id}/parameter_values`, (route) =>
		route.fulfill({ json: node })
	);
	await page.goto(`/projects/${project.id}`);

	// Wait for the diagram, whose Driving Parameter starts sweeping once it renders.
	const diagram = page.frameLocator('iframe[title="Diagram"]').first();
	await expect(diagram.locator('circle')).toHaveCount(3);
});

test('sweeps a Driving Parameter on the sheet and pauses it when dragged', async ({ page }) => {
	const viewer = page.getByRole('main');

	// The sweep moves the diagram without the director touching anything.
	const first_radius = await read_outer_radius(page);
	await expect.poll(() => read_outer_radius(page)).not.toBe(first_radius);
	await expect(viewer.getByRole('button', { name: 'Pause Spacing' })).toBeVisible();

	// Dragging the slider pauses the sweep at the chosen value.
	await viewer.getByRole('slider', { name: 'Spacing' }).fill('30');
	await expect(viewer.getByRole('button', { name: 'Play Spacing' })).toBeVisible();
	const diagram = page.frameLocator('iframe[title="Diagram"]').first();
	await expect(diagram.locator('circle').last()).toHaveAttribute('r', '80');

	// The drag is one step of undo, and undoing it keeps the sweep paused.
	await page.getByRole('button', { name: 'Undo parameter change' }).click();
	await expect(viewer.getByRole('button', { name: 'Play Spacing' })).toBeVisible();
	await expect(diagram.locator('circle').last()).not.toHaveAttribute('r', '80');
});

test('shows Driving Parameters on the Driving tab and not on the Parameters tab', async ({
	page
}) => {
	const controls = page.getByRole('complementary', { name: 'Controls' });

	// The Parameters tab keeps only the parameters that do not drive the diagram.
	await expect(controls.getByRole('slider', { name: 'Rings' })).toBeVisible();
	await expect(controls.getByRole('slider', { name: 'Spacing' })).toHaveCount(0);

	// The Driving tab pauses the same sweep the viewer shows.
	await controls.getByRole('tab', { name: 'Driving' }).click();
	await controls.getByRole('button', { name: 'Pause Spacing' }).click();
	await expect(
		page.getByRole('main').getByRole('button', { name: 'Play Spacing' })
	).toBeVisible();
	const paused_radius = await read_outer_radius(page);
	await page.waitForTimeout(300);
	expect(await read_outer_radius(page)).toBe(paused_radius);
});

test('switches between Parametric and Static View and moves the sliders', async ({ page }) => {
	const viewer = page.getByRole('main');
	const spacing_slider = viewer.getByRole('slider', { name: 'Spacing' });
	await expect(spacing_slider).toBeVisible();

	// Static View shows the diagram alone and stops sweeps the director never started.
	await viewer.getByRole('radio', { name: 'Static' }).check({ force: true });
	await expect(spacing_slider).toHaveCount(0);
	const static_radius = await read_outer_radius(page);
	await page.waitForTimeout(300);
	expect(await read_outer_radius(page)).toBe(static_radius);

	// Back in Parametric View, the director can move the sliders below the sheet.
	await viewer.getByRole('radio', { name: 'Parametric' }).check({ force: true });
	await viewer.getByRole('radio', { name: 'Outside' }).check({ force: true });
	await expect(spacing_slider).toBeVisible();
	await expect(viewer.getByRole('radio', { name: 'Outside' })).toBeChecked();
});
