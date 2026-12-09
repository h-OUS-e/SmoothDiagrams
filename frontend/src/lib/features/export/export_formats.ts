/* The formats a node can be exported in, and what each one is called. */

import type { ExportFormat } from '#lib/api/api_types.ts';

type FormatDetail = {
	label: string;
	file_extension: string;
	media_type: string;
	// Longest side a file of this format may have, in pixels; null when it is not made of pixels.
	pixel_size_limit: number | null;
};

// Longest side an exported image may have, in pixels; keep in step with the server's limit.
const image_pixel_size_limit = 16384;

// Longest side a GIF may have, in pixels, which keeps its many frames quick to draw.
const gif_pixel_size_limit = 2048;

export const format_details: Record<ExportFormat, FormatDetail> = {
	svelte: {
		label: 'Svelte component',
		file_extension: '.svelte',
		media_type: 'text/plain',
		pixel_size_limit: null
	},
	svg: {
		label: 'SVG',
		file_extension: '.svg',
		media_type: 'image/svg+xml',
		pixel_size_limit: null
	},
	png: {
		label: 'PNG',
		file_extension: '.png',
		media_type: 'image/png',
		pixel_size_limit: image_pixel_size_limit
	},
	jpeg: {
		label: 'JPEG',
		file_extension: '.jpg',
		media_type: 'image/jpeg',
		pixel_size_limit: image_pixel_size_limit
	},
	gif: {
		label: 'GIF',
		file_extension: '.gif',
		media_type: 'image/gif',
		pixel_size_limit: gif_pixel_size_limit
	}
};

// Every format, in the order the director is offered them.
export const export_formats = Object.keys(format_details) as ExportFormat[];
