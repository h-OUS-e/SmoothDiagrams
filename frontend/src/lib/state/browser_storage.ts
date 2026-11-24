/* Values kept in this browser between visits, which may be refused in a private window. */

// Prefix of every storage key, so keys cannot collide with another app on the same host.
const storage_prefix = 'smooth-diagrams:';

// Return the text stored under a key, or null when there is none or storage is blocked.
export function read_stored_text(key: string): string | null {
	try {
		return localStorage.getItem(storage_prefix + key);
	} catch {
		return null;
	}
}

// Store text under a key, and skip it silently when storage is blocked.
export function write_stored_text(key: string, value: string) {
	try {
		localStorage.setItem(storage_prefix + key, value);
	} catch {
		// Keep the value for this visit only; a private window can refuse storage.
	}
}
