import { readFile } from 'node:fs/promises';
import { expect, test, type Download, type Page } from '@playwright/test';
import type { ExportDetail, ExportInput } from '../../../lib/api/api_types.ts';
import {
	backend_url,
	build_finished_node,
	mock_piece_with_node,
	mock_project_routes,
	project
} from '../../../../e2e/mock_backend.ts';
import { driving_diagram_source, sample_diagram_source } from '../../../../e2e/sample_diagram.ts';

const node = build_finished_node(sample_diagram_source);

// Bytes every PNG file starts with.
const png_signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

// Return how long each frame of a GIF file stays on screen, in hundredths of a second.
function read_gif_frame_delays(image: Buffer): number[] {
	const delays: number[] = [];

	// Return the position after a run of sub-blocks, which ends with a block of size zero.
	const skip_sub_blocks = (position: number) => {
		while (image[position] !== 0) position += image[position] + 1;
		return position + 1;
	};

	// Return the bytes a color table takes, read from the flags that announce it.
	const read_color_table_size = (flags: number) => (flags & 0x80 ? 3 * 2 ** ((flags & 7) + 1) : 0);

	// Skip the header, the screen size, and the color table every frame shares.
	let position = 13 + read_color_table_size(image[10]);

	// Walk the blocks up to the trailer, reading the delay each frame announces.
	while (image[position] !== 0x3b) {
		if (image[position] === 0x21) {
			if (image[position + 1] === 0xf9) delays.push(image.readUInt16LE(position + 4));
			position = skip_sub_blocks(position + 2);
		} else {
			// Skip an image: its placement, its own color table, the code size, and its pixels.
			position = skip_sub_blocks(position + 11 + read_color_table_size(image[position + 9]));
		}
	}
	return delays;
}

// Answer a remembered export with what was sent, the way the server does.
async function mock_export_route(page: Page) {
	await page.route(`${backend_url}/nodes/${node.id}/exports`, (route) => {
		const export_input = route.request().postDataJSON() as ExportInput;
		const node_export: ExportDetail = {
			...export_input,
			id: '99999999-9999-4999-8999-99999999999a',
			node_id: node.id,
			created_at: '2026-11-22T10:00:00Z'
		};
		return route.fulfill({ status: 201, json: node_export });
	});
}

// Export with the settings on screen and return the saved file and what the server was told.
async function export_and_wait(page: Page): Promise<{ download: Download; sent: ExportInput }> {
	const download_started = page.waitForEvent('download');
	const export_request = page.waitForRequest((request) => request.url().endsWith('/exports'));
	await page.getByRole('button', { name: 'Export', exact: true }).click();

	const download = await download_started;
	return { download, sent: (await export_request).postDataJSON() as ExportInput };
}

// The driving diagram with a second sweep that never lines up with the first within a GIF.
const uneven_sweeps_source = driving_diagram_source.replace(
	"[{ name: 'spacing', sweep_duration: 1 }]",
	"[{ name: 'spacing', sweep_duration: 1 }, { name: 'ring_count', sweep_duration: 1.05 }]"
);

// Show a diagram that has sweeping Driving Parameters and no animation in place of the sample.
async function show_driving_diagram(page: Page, source = driving_diagram_source) {
	await mock_piece_with_node(page, build_finished_node(source));
	await page.reload();

	// Wait for any ring, since a sweep of the ring count changes how many there are.
	const diagram = page.frameLocator('iframe[title="Diagram"]').first();
	await expect(diagram.locator('circle').first()).toBeAttached();
}

test.beforeEach(async ({ page }) => {
	await mock_project_routes(page);
	await mock_piece_with_node(page, node);
	await mock_export_route(page);
	await page.goto(`/projects/${project.id}`);

	// Wait for the diagram, which is what an export is made from.
	const diagram = page.frameLocator('iframe[title="Diagram"]').first();
	await expect(diagram.locator('circle')).toHaveCount(3);
});

test('exports a Svelte component whose defaults are the values on screen', async ({ page }) => {
	// Change a number and a color, so the export has both kinds of value to carry.
	await page.getByRole('slider', { name: 'Rings' }).fill('7');
	await page.getByRole('tab', { name: 'Effects' }).click();
	await page.getByLabel('Ink').fill('#d3262e');
	await page.getByRole('tab', { name: 'Export' }).click();
	await page.getByLabel('Format').selectOption('svelte');
	await expect(page.getByText('Saves Piece1.svelte.')).toBeVisible();

	const { download, sent } = await export_and_wait(page);

	// The file is the step's source with the changed defaults, and nothing else touched.
	const exported_source = await readFile(await download.path(), 'utf-8');
	expect(download.suggestedFilename()).toBe('Piece1.svelte');
	expect(exported_source).toBe(
		sample_diagram_source
			.replace('ring_count = 3', 'ring_count = 7')
			.replace("ink = '#1b1d21'", "ink = '#d3262e'")
	);

	expect(sent).toEqual({
		step_id: node.steps[0].id,
		format: 'svelte',
		parameter_values: { ring_count: 7, ink: '#d3262e' },
		animation_time: 0,
		swept_parameter_names: [],
		pixel_width: null,
		pixel_height: null
	});

	// The export is listed, and the node is marked as exported in the tree.
	await expect(page.getByRole('heading', { name: 'Exports of this node' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Step A1, node A exported' })).toBeVisible();
});

test('exports a PNG at the width the director sets', async ({ page }) => {
	await page.getByRole('tab', { name: 'Export' }).click();

	// A new image is offered at twice the diagram's own size.
	await expect(page.getByLabel('Width in pixels')).toHaveValue('800');
	await page.getByLabel('File name').fill('Launch post');
	await page.getByLabel('Width in pixels').fill('1080');
	await expect(page.getByText('Saves launch_post.png, 1080 by 810 pixels.')).toBeVisible();

	const { download, sent } = await export_and_wait(page);

	// The file is a PNG whose header states the size asked for.
	const image = await readFile(await download.path());
	expect([...image.subarray(0, 8)]).toEqual(png_signature);
	expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1080, 810]);
	expect(sent).toMatchObject({ format: 'png', pixel_width: 1080, pixel_height: 810 });
	await expect(page.getByText('PNG, 1080 by 810', { exact: true })).toBeVisible();
});

test('exports the diagram as it looks now as an SVG file', async ({ page }) => {
	await page.getByLabel('Animation time').fill('2');
	await page.getByRole('tab', { name: 'Export' }).click();
	await page.getByLabel('Format').selectOption('svg');

	const { download, sent } = await export_and_wait(page);

	// The markup stands on its own: it states its size and carries the diagram's styles.
	const markup = await readFile(await download.path(), 'utf-8');
	expect(download.suggestedFilename()).toBe('piece_1.svg');
	expect(markup).toContain('width="400"');
	expect(markup).toContain('stroke-width: 2');
	expect(markup.match(/<circle/g)).toHaveLength(3);
	expect(markup).toContain('r="22"');
	expect(sent).toMatchObject({ format: 'svg', animation_time: 2, pixel_width: null });
});

test('exports the whole animation as a GIF that plays again without end', async ({ page }) => {
	// Leave the clock away from the start, which a GIF must neither depend on nor move.
	await page.getByLabel('Animation time').fill('2');
	await page.getByRole('tab', { name: 'Export' }).click();
	await page.getByLabel('Format').selectOption('gif');
	await page.getByLabel('Width in pixels').fill('200');
	await expect(page.getByText('Saves piece_1.gif, 200 by 150 pixels, 96 frames.')).toBeVisible();

	const { download, sent } = await export_and_wait(page);

	// The file is a GIF of the size asked for that repeats.
	const image = await readFile(await download.path());
	expect(image.subarray(0, 6).toString('latin1')).toBe('GIF89a');
	expect([image.readUInt16LE(6), image.readUInt16LE(8)]).toEqual([200, 150]);
	expect(image.includes('NETSCAPE2.0')).toBe(true);

	// Its frames cover the four seconds of the animation at 24 frames a second.
	const delays = read_gif_frame_delays(image);
	expect(delays).toHaveLength(96);
	expect(delays.reduce((total, delay) => total + delay, 0)).toBe(400);

	// The export is recorded at the start of the clock, and the diagram on screen stayed where it was.
	expect(sent).toMatchObject({
		format: 'gif',
		animation_time: 0,
		swept_parameter_names: [],
		pixel_width: 200,
		pixel_height: 150
	});
	const diagram = page.frameLocator('iframe[title="Diagram"]').first();
	await expect(diagram.locator('circle').first()).toHaveAttribute('r', '22');
	await expect(page.getByText('GIF, 200 by 150', { exact: true })).toBeVisible();
});

test('plays the sweep of a Driving Parameter in a GIF', async ({ page }) => {
	await show_driving_diagram(page);
	await page.getByRole('tab', { name: 'Export' }).click();
	await page.getByLabel('Format').selectOption('gif');
	await page.getByLabel('Width in pixels').fill('200');

	// A sweep that takes one second each way is back where it started after two.
	await expect(page.getByText('Saves piece_1.gif, 200 by 150 pixels, 48 frames.')).toBeVisible();
	const { download, sent } = await export_and_wait(page);

	const delays = read_gif_frame_delays(await readFile(await download.path()));
	expect(delays).toHaveLength(48);
	expect(delays.reduce((total, delay) => total + delay, 0)).toBe(200);
	expect(sent).toMatchObject({ format: 'gif', swept_parameter_names: ['spacing'] });
});

test('retimes sweeps that never line up, so the GIF still repeats without a jump', async ({
	page
}) => {
	await show_driving_diagram(page, uneven_sweeps_source);
	await page.getByRole('tab', { name: 'Export' }).click();
	await page.getByLabel('Format').selectOption('gif');
	await page.getByLabel('Width in pixels').fill('200');

	// The GIF lasts one cycle of the first sweep, and the second one is fitted to it.
	await expect(page.getByText('Saves piece_1.gif, 200 by 150 pixels, 48 frames.')).toBeVisible();
	await expect(page.getByText('Sweeps run a little faster or slower than on screen')).toBeVisible();

	const { download, sent } = await export_and_wait(page);
	expect(read_gif_frame_delays(await readFile(await download.path()))).toHaveLength(48);
	expect(sent).toMatchObject({ swept_parameter_names: ['spacing', 'ring_count'] });
});

test('cancels a GIF while its frames are drawn, saving and remembering nothing', async ({
	page
}) => {
	const export_requests: string[] = [];
	const downloads: Download[] = [];
	page.on('request', (request) => {
		if (request.url().endsWith('/exports')) export_requests.push(request.url());
	});
	page.on('download', (download) => downloads.push(download));

	// Ask for frames large enough that the export is still running when it is cancelled.
	await page.getByRole('tab', { name: 'Export' }).click();
	await page.getByLabel('Format').selectOption('gif');
	await page.getByLabel('Width in pixels').fill('2000');
	await page.getByRole('button', { name: 'Export', exact: true }).click();
	await expect(page.getByText(/Drew \d+ of 96 frames/)).toBeVisible();
	await page.getByRole('button', { name: 'Cancel' }).click();

	// The panel is ready for another export and reports no problem.
	await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeEnabled();
	await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0);
	await expect(page.getByText(/Drew \d+ of 96 frames/)).toHaveCount(0);
	await expect(page.getByRole('alert')).toHaveCount(0);
	expect(downloads).toHaveLength(0);
	expect(export_requests).toHaveLength(0);
});

test('refuses a GIF of a diagram in which nothing moves', async ({ page }) => {
	await show_driving_diagram(page);

	// Static View pauses the sweep, and the diagram has no animation.
	await page.getByRole('main').getByRole('radio', { name: 'Static' }).check({ force: true });
	await page.getByRole('tab', { name: 'Export' }).click();
	await page.getByLabel('Format').selectOption('gif');

	await expect(page.getByRole('alert')).toHaveText(
		'A GIF plays the animation and the playing sweeps of a diagram, and this one has neither.'
	);
	await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeDisabled();
});

test('refuses an image wider than a browser can draw', async ({ page }) => {
	await page.getByRole('tab', { name: 'Export' }).click();
	await page.getByLabel('Width in pixels').fill('20000');

	await expect(page.getByRole('alert')).toHaveText(
		'An image can be at most 16384 pixels on a side.'
	);
	await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeDisabled();
});
