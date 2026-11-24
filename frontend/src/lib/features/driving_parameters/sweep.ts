/* Positions along the back and forth Sweep of a Driving Parameter. */

/**
 * Return the slider position for a sweep phase, easing with a sine at both ends.
 *
 * Args:
 *   phase: Sweep progress from 0 to 2, moving forward from 0 to 1 and backward from 1 to 2.
 *
 * Returns:
 *   The position between min (0) and max (1).
 */
export function sweep_position(phase: number): number {
	return (1 - Math.cos(Math.PI * phase)) / 2;
}

/**
 * Return the sweep phase that reaches a slider position in the given direction.
 *
 * Args:
 *   position: The position between min (0) and max (1).
 *   forward: Whether the sweep moves from min toward max.
 *
 * Returns:
 *   The phase from 0 to 2 that sweep_position maps back to the position.
 */
export function sweep_phase(position: number, forward: boolean): number {
	const forward_phase = Math.acos(1 - 2 * Math.min(1, Math.max(0, position))) / Math.PI;
	return forward ? forward_phase : 2 - forward_phase;
}
