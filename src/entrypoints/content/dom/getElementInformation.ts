/**
 * Computes an element's absolute position on the page, walking up the offsetParent chain
 * (accounting for any CSS `transform` applied to an ancestor) and then subtracting the
 * scroll offset of any scrollable ancestor between the element and `document.body`. This
 * is needed because `offsetLeft`/`offsetTop` alone ignore both transforms and nested
 * scroll containers, which would otherwise throw off link detection on pages that use them.
 *
 * @param {HTMLElement} element - The element to locate.
 * @returns {{ x: number, y: number }} The element's absolute page coordinates in pixels.
 */
export function getXY(element: HTMLElement): { x: number, y: number } {
	let x = 0;
	let y = 0;

	let parent: Element | null = element;
	let matrix;

	do {
		if (parent instanceof HTMLElement) {
			const style = window.getComputedStyle(parent);
			const transform = style?.transform;

			if (transform && transform !== "none") {
				try {
					matrix = new DOMMatrix(transform);
				} catch {
					// Fallback, older browsers supported (Google Chrome 60 and earlier)
					if ("WebKitCSSMatrix" in window) {
						matrix = new WebKitCSSMatrix(style.webkitTransform);
					} else {
						matrix = { m41: 0, m42: 0 };
					}
				}
			} else {
				matrix = { m41: 0, m42: 0 };
			}

			x += parent.offsetLeft + matrix.m41;
			y += parent.offsetTop + matrix.m42;

			parent = parent.offsetParent;
		} else {
			break;
		}
	} while (parent);

	let scrollParent: Element | null = element.parentElement;
	while (scrollParent && scrollParent !== document.body) {
		if (scrollParent.scrollLeft) {
			x -= scrollParent.scrollLeft;
		}
		if (scrollParent.scrollTop) {
			y -= scrollParent.scrollTop;
		}
		scrollParent = scrollParent.parentElement;
	}

	return {
		x: x,
		y: y
	};
}
