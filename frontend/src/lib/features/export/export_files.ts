/* Make the file of an export in the browser and hand it to the director. */

import type { ExportFormat } from '#lib/api/api_types.ts';
import { replace_prop_defaults_in_worker } from '#lib/features/diagram_viewer/compiler/compile_client.ts';
import type {
	DiagramAnimation,
	DrivingParameter,
	ParameterValues
} from '#lib/features/diagram_viewer/diagram_parameters.ts';
import {
	read_view_box_size,
	type DiagramSize
} from '#lib/features/diagram_viewer/viewer_outcome.ts';
import { format_details } from './export_formats.ts';
import { GifWriter, plan_gif, type GifFrame } from './gif_frames.ts';

// What the director chooses for an export.
export type ExportSettings = {
	format: ExportFormat;
	// What the director calls the file, without an extension.
	name: string;
	// Width of a PNG, JPEG, or GIF in pixels; its height follows the diagram's proportions.
	pixel_width: number;
};

// How far the frames of a GIF are drawn.
export type ExportProgress = {
	drawn_frame_count: number;
	frame_count: number;
};

// What the director follows a running export with.
export type ExportRun = {
	// Hear about every drawn frame of a GIF.
	on_progress: (progress: ExportProgress) => void;
	// Aborts once the director cancels the export.
	signal: AbortSignal;
};

export type ExportRequest = ExportSettings &
	ExportRun & {
		source: string;
		values: ParameterValues;
		// Animation of the diagram on screen, or null when it has none.
		animation: DiagramAnimation | null;
		// Driving Parameters whose sweep is playing, which a GIF plays too.
		swept_parameters: DrivingParameter[];
		// Return the markup of the diagram as the viewer shows it right now.
		capture: () => Promise<string | null>;
		// Return the markup of the diagram at other values and another time, or null once it is gone.
		capture_at: (values: ParameterValues, time: number) => Promise<string | null>;
	};

export type ExportFile = {
	blob: Blob;
	file_name: string;
	// Size of a PNG, JPEG, or GIF in pixels; null for the formats that have no fixed size.
	pixel_size: DiagramSize | null;
};

// What a diagram on screen gives an export: its markup and its size in its own units.
type CapturedDiagram = {
	svg_markup: string;
	view_box_size: DiagramSize;
};

// Quality of a JPEG, from 0 to 1.
const jpeg_quality = 0.92;

// Color painted under a JPEG or a GIF, which cannot keep areas partly transparent.
const opaque_background = '#ffffff';

// Milliseconds a downloaded file's address stays valid, which is long enough for the save to start.
const download_url_lifetime = 40_000;

/* ------------------------------------------------------------------ */
/* File names                                                          */
/* ------------------------------------------------------------------ */

// Return a file name for an export: a component name for Svelte, lower case words otherwise.
export function build_file_name(name: string, format: ExportFormat): string {
	const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
	const { file_extension } = format_details[format];

	// Name a component the way Svelte components are named, starting with a letter.
	if (format === 'svelte') {
		const component_name = words.map((word) => word[0].toUpperCase() + word.slice(1)).join('');
		const starts_with_letter = /^\p{L}/u.test(component_name);
		return `${starts_with_letter ? component_name : `Diagram${component_name}`}${file_extension}`;
	}
	return `${words.join('_').toLowerCase() || 'diagram'}${file_extension}`;
}

/* ------------------------------------------------------------------ */
/* Markup and pixels                                                   */
/* ------------------------------------------------------------------ */

// Return the height in pixels that keeps a diagram's proportions at a width.
export function scale_height(size: DiagramSize, pixel_width: number): number {
	return Math.max(1, Math.round((pixel_width * size.height) / size.width));
}

// Return markup whose root states a size, so it opens and draws at that size everywhere.
function set_svg_size(svg_markup: string, size: DiagramSize): string {
	// Parsing markup this way builds an inert document, so nothing inside it runs.
	const parsed = new DOMParser().parseFromString(svg_markup, 'image/svg+xml');
	if (parsed.querySelector('parsererror')) {
		throw new Error('The diagram on screen could not be read as SVG.');
	}

	parsed.documentElement.setAttribute('width', String(size.width));
	parsed.documentElement.setAttribute('height', String(size.height));
	return new XMLSerializer().serializeToString(parsed.documentElement);
}

// Return captured markup with the size its viewBox gives it.
function read_captured_diagram(
	svg_markup: string | null,
	missing_message: string
): CapturedDiagram {
	const view_box_size = svg_markup === null ? null : read_view_box_size(svg_markup);
	if (svg_markup === null || view_box_size === null) throw new Error(missing_message);
	return { svg_markup, view_box_size };
}

// Return a canvas context of a size in pixels, set up for reading pixels back when asked.
function create_canvas_context(
	pixel_size: DiagramSize,
	reads_pixels: boolean
): CanvasRenderingContext2D {
	const canvas = document.createElement('canvas');
	canvas.width = pixel_size.width;
	canvas.height = pixel_size.height;

	const context = canvas.getContext('2d', { willReadFrequently: reads_pixels });
	if (!context) throw new Error('The browser could not make an image this large.');
	return context;
}

// Draw markup over the whole canvas, on a background when the format has no transparency.
async function draw_markup(
	context: CanvasRenderingContext2D,
	svg_markup: string,
	background: string | null
) {
	const { width, height } = context.canvas;

	// Load the markup as an image, which keeps any script inside it from running.
	const markup_url = URL.createObjectURL(
		new Blob([set_svg_size(svg_markup, { width, height })], {
			type: format_details.svg.media_type
		})
	);
	const image = new Image();
	try {
		image.src = markup_url;
		await image.decode();
	} catch {
		throw new Error('The browser could not draw the diagram as an image.');
	} finally {
		URL.revokeObjectURL(markup_url);
	}

	// Replace whatever the canvas showed before, so one canvas can draw frame after frame.
	context.clearRect(0, 0, width, height);
	if (background !== null) {
		context.fillStyle = background;
		context.fillRect(0, 0, width, height);
	}
	context.drawImage(image, 0, 0, width, height);
}

// Return the diagram drawn into a PNG or a JPEG.
async function draw_image(
	svg_markup: string,
	pixel_size: DiagramSize,
	format: ExportFormat
): Promise<Blob> {
	const context = create_canvas_context(pixel_size, false);
	await draw_markup(context, svg_markup, format === 'jpeg' ? opaque_background : null);

	return new Promise((resolve, reject) => {
		context.canvas.toBlob(
			(blob) =>
				blob ? resolve(blob) : reject(new Error('The browser could not make an image this large.')),
			format_details[format].media_type,
			jpeg_quality
		);
	});
}

/**
 * Return the animation and the sweeps of a diagram drawn into a GIF, with its size in pixels.
 *
 * Every frame is drawn with the export's values, its own swept values, and its own time, so
 * a control or a sweep that moves while the frames are drawn changes nothing in the file.
 *
 * Args:
 *   request: What to export, and how to reach the viewer.
 *
 * Returns:
 *   The file's content and the size of its frames in pixels.
 *
 * Throws:
 *   Error: Nothing in the diagram moves or it moves for too long, it left the screen
 *     before every frame was drawn, or the browser could not draw a frame.
 *   DOMException: The director cancelled the export.
 */
async function draw_gif(request: ExportRequest): Promise<Pick<ExportFile, 'blob' | 'pixel_size'>> {
	const plan = plan_gif(request.animation, request.swept_parameters);
	if (!plan.ok) throw new Error(plan.message);

	// Return the markup of one frame, or null once the diagram is gone; stop when cancelled.
	const capture_frame = (frame: GifFrame) => {
		request.signal.throwIfAborted();
		return request.capture_at({ ...request.values, ...frame.swept_values }, frame.time);
	};

	// Size every frame from the first one, which is the diagram at the start of its animation.
	const [first_frame, ...later_frames] = plan.frames;
	const first_diagram = read_captured_diagram(
		await capture_frame(first_frame),
		'There is no diagram on screen to export.'
	);
	const pixel_size = {
		width: request.pixel_width,
		height: scale_height(first_diagram.view_box_size, request.pixel_width)
	};
	const context = create_canvas_context(pixel_size, true);
	const writer = new GifWriter(pixel_size);

	// Draw one frame onto the canvas, add its pixels to the file, and report it.
	const add_frame = async (svg_markup: string, frame_index: number) => {
		await draw_markup(context, svg_markup, opaque_background);
		const { data } = context.getImageData(0, 0, pixel_size.width, pixel_size.height);
		writer.add_frame(data, plan.frames[frame_index]);
		request.on_progress({ drawn_frame_count: frame_index + 1, frame_count: plan.frames.length });
	};

	// Draw the frames in order, asking the viewer for each one only when the one before is done.
	await add_frame(first_diagram.svg_markup, 0);
	for (const [index, frame] of later_frames.entries()) {
		const diagram = read_captured_diagram(
			await capture_frame(frame),
			'The diagram on screen changed before every frame was drawn.'
		);
		await add_frame(diagram.svg_markup, index + 1);
	}

	return { blob: writer.finish(), pixel_size };
}

/* ------------------------------------------------------------------ */
/* Entry points                                                        */
/* ------------------------------------------------------------------ */

/**
 * Make the file of an export.
 *
 * A Svelte component is the step's source with the director's values written in as its
 * defaults. A GIF is the diagram's whole animation and its playing sweeps with those
 * values. Every other format is the diagram as the viewer shows it at this moment.
 *
 * Args:
 *   request: What to export, in which format, and how to reach the viewer.
 *
 * Returns:
 *   The file's content, its name, and its size in pixels when it has one.
 *
 * Throws:
 *   Error: The viewer shows no diagram, or the browser could not make the file.
 */
export async function build_export_file(request: ExportRequest): Promise<ExportFile> {
	const { format } = request;
	const file_name = build_file_name(request.name, format);
	const media_type = format_details[format].media_type;

	if (format === 'svelte') {
		const outcome = await replace_prop_defaults_in_worker(request.source, request.values);
		if (!outcome.ok) throw new Error(outcome.message);
		return { blob: new Blob([outcome.source], { type: media_type }), file_name, pixel_size: null };
	}

	if (format === 'gif') return { ...(await draw_gif(request)), file_name };

	// Take the diagram as it looks now, with the director's values and the animation clock applied.
	const { svg_markup, view_box_size } = read_captured_diagram(
		await request.capture(),
		'There is no diagram on screen to export.'
	);

	if (format === 'svg') {
		const sized_markup = set_svg_size(svg_markup, view_box_size);
		return { blob: new Blob([sized_markup], { type: media_type }), file_name, pixel_size: null };
	}

	const pixel_size = {
		width: request.pixel_width,
		height: scale_height(view_box_size, request.pixel_width)
	};
	return { blob: await draw_image(svg_markup, pixel_size, format), file_name, pixel_size };
}

// Save a file to the director's computer through the browser's own download.
export function download_file(file: ExportFile) {
	const file_url = URL.createObjectURL(file.blob);
	const link = document.createElement('a');
	link.href = file_url;
	link.download = file.file_name;
	document.body.append(link);
	link.click();
	link.remove();

	// Release the address once the browser has had time to start saving.
	setTimeout(() => URL.revokeObjectURL(file_url), download_url_lifetime);
}
