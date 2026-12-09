/* Types for the parts of gifenc this app calls, because the package ships none. */

declare module 'gifenc' {
	// Colors of one frame, each as red, green, and blue from 0 to 255.
	export type Palette = number[][];

	export type FrameOptions = {
		palette?: Palette;
		// Milliseconds the frame stays on screen, which the encoder rounds to hundredths of a second.
		delay?: number;
		// Times the animation plays again: 0 for without end, -1 for never.
		repeat?: number;
	};

	export type Encoder = {
		// Add one frame from pixels given as indexes into its palette.
		writeFrame: (
			indexed_pixels: Uint8Array,
			width: number,
			height: number,
			options?: FrameOptions
		) => void;
		// Close the file after its last frame.
		finish: () => void;
		// Return a copy of everything written so far.
		bytes: () => Uint8Array<ArrayBuffer>;
	};

	export function GIFEncoder(): Encoder;

	// Return a palette of at most `max_colors` colors chosen from RGBA pixels.
	export function quantize(
		rgba_pixels: Uint8Array | Uint8ClampedArray,
		max_colors: number
	): Palette;

	// Return the index of the nearest palette color for every RGBA pixel.
	export function applyPalette(
		rgba_pixels: Uint8Array | Uint8ClampedArray,
		palette: Palette
	): Uint8Array;
}
