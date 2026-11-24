/* Size of a resizable panel, kept in this browser so a reload keeps it. */

import { read_stored_text, write_stored_text } from './browser_storage.ts';

// Prefix of the storage keys of panel sizes.
const storage_prefix = 'panel-size:';

export class PanelSize {
	readonly default_size: number;
	readonly min_size: number;
	readonly max_size: number;
	#storage_key: string;
	#size: number = $state(0);

	/**
	 * Read the stored size of a panel, or start from its default.
	 *
	 * Args:
	 *   name: Name of the panel, unique among the panels that store a size.
	 *   default_size: Size in pixels before the viewer resizes the panel.
	 *   min_size: Smallest size in pixels the panel can be given.
	 *   max_size: Largest size in pixels the panel can be given.
	 */
	constructor(name: string, default_size: number, min_size: number, max_size: number) {
		this.default_size = default_size;
		this.min_size = min_size;
		this.max_size = max_size;
		this.#storage_key = storage_prefix + name;
		this.#size = this.#clamp(read_stored_number(this.#storage_key) ?? default_size);
	}

	get size(): number {
		return this.#size;
	}

	// Change the size within its bounds and store it for the next visit.
	set size(size: number) {
		this.#size = this.#clamp(size);
		write_stored_text(this.#storage_key, String(this.#size));
	}

	// Return the size moved inside the bounds, which also discards a stored value from older bounds.
	#clamp(size: number): number {
		return Math.min(this.max_size, Math.max(this.min_size, size));
	}
}

// Return the number stored under a key, or null when there is none.
function read_stored_number(key: string): number | null {
	const stored = read_stored_text(key);
	const value = stored === null ? NaN : Number(stored);
	return Number.isFinite(value) ? value : null;
}
