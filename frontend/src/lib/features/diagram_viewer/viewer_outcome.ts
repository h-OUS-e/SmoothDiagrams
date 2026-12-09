/* Result of the viewer trying to show one diagram source. */

import type { DiagramControls, ParameterValues } from './diagram_parameters.ts';
import type { RenderFailureStage } from './sandbox/sandbox_messages.ts';

export type ViewerFailureStage = 'compile' | RenderFailureStage;

export type ViewerOutcome =
	| ({ ok: true; source: string; svg_markup: string } & DiagramControls)
	| { ok: false; source: string; stage: ViewerFailureStage; message: string };

// What a viewer exposes to the component that holds a reference to it.
export type ViewerExports = {
	// Return the markup of the diagram as it looks right now, or null when none is shown.
	capture: () => Promise<string | null>;
	// Return the markup of the diagram at other values and another time, leaving the screen as it is.
	capture_at: (values: ParameterValues, time: number) => Promise<string | null>;
};

export type DiagramSize = {
	width: number;
	height: number;
};

// Return the size rendered markup gives itself through its viewBox, in its own units.
export function read_view_box_size(svg_markup: string): DiagramSize | null {
	const view_box = /<svg\b[^>]*\bviewBox="([^"]+)"/.exec(svg_markup)?.[1];
	if (!view_box) return null;

	const [, , width, height] = view_box
		.trim()
		.split(/[\s,]+/)
		.map(Number);
	return width > 0 && height > 0 ? { width, height } : null;
}

// Return the width divided by the height of rendered markup, read from its viewBox.
export function read_aspect_ratio(svg_markup: string): number | null {
	const size = read_view_box_size(svg_markup);
	return size ? size.width / size.height : null;
}
