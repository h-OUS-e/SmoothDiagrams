/* Bring an element into view inside its scroll container only, leaving the page where it is. */

/**
 * Scroll a container the least distance that shows the whole element, with a margin around it.
 *
 * Unlike element.scrollIntoView, this never scrolls the page or any other ancestor.
 *
 * Args:
 *   container: The element that scrolls.
 *   element: An element inside the container.
 *   margin: Space to keep between the element and the container's edges, in pixels.
 */
export function scroll_within(container: HTMLElement, element: HTMLElement, margin = 8) {
	const container_box = container.getBoundingClientRect();
	const element_box = element.getBoundingClientRect();

	// Measure the visible part of the container, which leaves out its scrollbars.
	const visible_left = container_box.left + container.clientLeft;
	const visible_top = container_box.top + container.clientTop;
	const visible_right = visible_left + container.clientWidth;
	const visible_bottom = visible_top + container.clientHeight;

	// Scroll sideways toward whichever edge the element crosses, preferring its start.
	if (element_box.left - margin < visible_left) {
		container.scrollLeft += element_box.left - margin - visible_left;
	} else if (element_box.right + margin > visible_right) {
		container.scrollLeft += element_box.right + margin - visible_right;
	}

	// Scroll up or down the same way.
	if (element_box.top - margin < visible_top) {
		container.scrollTop += element_box.top - margin - visible_top;
	} else if (element_box.bottom + margin > visible_bottom) {
		container.scrollTop += element_box.bottom + margin - visible_bottom;
	}
}
