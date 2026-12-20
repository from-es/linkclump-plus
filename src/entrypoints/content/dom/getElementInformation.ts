/**
 * Measured geometry of an element, all derived from a single `getBoundingClientRect()` call.
 */
export interface ElementInformation {
	/** Final page (document) coordinates in pixels: `rawPosition` + `scrollOffset`. Same basis as `pageX`/`pageY`. */
	position: { x: number, y: number };

	/** Viewport coordinates before scroll compensation: `getBoundingClientRect().left` / `.top`. */
	rawPosition: { x: number, y: number };

	/** Current scroll amount of the window: `window.scrollX` / `window.scrollY`. */
	scrollOffset: { x: number, y: number };

	/** Size of the rendered bounding box: `getBoundingClientRect().width` / `.height`. */
	dimensions: { width: number, height: number };
}

/**
 * Measures an element's rendered position and size from its bounding client rectangle.
 *
 * `position` is in page (document) coordinates, the same basis as `pageX`/`pageY`, which is what
 * the selection box and the link hit test compare against. It is the viewport rectangle
 * (`rawPosition`) plus the window scroll amount (`scrollOffset`). Because the rectangle is the
 * browser's own rendering result, borders, margins, `position`, transforms and scrolled
 * ancestors are already reflected, so no ancestor walk is needed.
 *
 * `getBoundingClientRect()` is called exactly once, and `rawPosition` and `dimensions` come from
 * that same rectangle, so position and size always share one basis and the element is measured
 * only once. For a rotated or scaled element this is the axis-aligned bounding box, and for a
 * wrapped inline element it is the box enclosing all of its line fragments. An element without
 * a layout box (e.g. inside a `display: none` ancestor) yields zero size at the scroll origin.
 *
 * @param {HTMLElement} element - The element to measure.
 * @returns {ElementInformation} The element's page position, viewport position, scroll amount and size.
 */
export function getElementInformation(element: HTMLElement): ElementInformation {
	const rect = element.getBoundingClientRect();

	const rawPosition = {
		x: rect.left,
		y: rect.top
	};
	const scrollOffset = {
		x: window.scrollX,
		y: window.scrollY
	};
	const dimensions = {
		width: rect.width,
		height: rect.height
	};
	const position = {
		x: rawPosition.x + scrollOffset.x,
		y: rawPosition.y + scrollOffset.y
	};

	return {
		position,
		rawPosition,
		scrollOffset,
		dimensions
	};
}
