import { CUSTOM_TAG_LINKCLUMP } from "@/assets/js/constants/ui";
import { SHADOW_STYLES } from "./shadowStyles";

export type SelectionBoxElement = HTMLElement & {
	x: number;
	y: number;
	x1: number;
	x2: number;
	y1: number;
	y2: number;
};

export interface SelectionUI {
	readonly host: HTMLElement;
	readonly root: ShadowRoot;
	readonly stage: HTMLElement;
	readonly box: SelectionBoxElement;
	readonly countLabel: HTMLElement;
}

let selectionUI: SelectionUI | null = null;

/**
 * Returns the currently active selection UI handles, or null when no selection UI is mounted.
 *
 * @returns {SelectionUI | null}
 */
export function getSelectionUI(): SelectionUI | null {
	return selectionUI;
}

/**
 * Reports whether the selection UI host element is currently created and connected to the DOM.
 *
 * @returns {boolean}
 */
export function isSelectionUIMounted(): boolean {
	return Boolean(selectionUI?.host.isConnected);
}

/**
 * Creates a custom element with the given tag name and optional `is` option,
 * throwing an error if the tag name is invalid. This is a wrapper around `document.createElement`
 * that validates the tag name before creation.
 *
 * @param {string} tagName - The tag name of the custom element to create.
 * @param {ElementCreationOptions} [options] - { is: "Custom Element Tag Name" }
 * @returns {HTMLElement} The created custom element.
 */
export function createCustomElement(tagName: string, options?: ElementCreationOptions): HTMLElement {
	if (!tagName || typeof tagName !== "string") {
		throw new TypeError(`Invalid value passed to createCustomElement(tagName). tagName >> ${String(tagName)}`);
	}

	return document.createElement(tagName, options);
}

/**
 * Creates the dotted selection rectangle element with class `"selection-box"` and its
 * initial coordinate fields (x/y/x1/x2/y1/y2), which updateBox() later maintains as the
 * drag progresses.
 *
 * @returns {SelectionBoxElement} The created box element.
 */
export function createBox(): SelectionBoxElement {
	return Object.assign(document.createElement("span"), {
		className: "selection-box",
		x: 0,
		y: 0,
		x1: 0,
		x2: 0,
		y1: 0,
		y2: 0
	});
}

/**
 * Creates the small counter label element with class `"count-label"` that shows the
 * number of links currently inside the selection box.
 *
 * @returns {HTMLElement} The created counter label element.
 */
export function createCountLabel(): HTMLElement {
	const countLabel = document.createElement("span");
	countLabel.className = "count-label";

	return countLabel;
}

/**
 * Creates the selection UI (`<linkclump-plus>` host, closed Shadow DOM, `.selection-stage`
 * popover, `.selection-box`, and `.count-label`) and promotes the stage to the Top Layer via
 * `showPopover()`, only if it is not already mounted and connected (idempotent). Called once
 * a mouse+key combination actually matches a configured Action (see `startSelection()`);
 * never called on page load.
 *
 * @returns {SelectionUI | null} The active SelectionUI handles, or null if `document.body` is unavailable.
 */
export function ensureSelectionUI(): SelectionUI | null {
	if (selectionUI?.host.isConnected) {
		return selectionUI;
	}
	if (selectionUI) {
		teardownSelectionUI();
	}
	if (!document.body) {
		return null;
	}

	const host = createCustomElement(CUSTOM_TAG_LINKCLUMP);
	const root = host.attachShadow({ mode: "closed" });

	const style = document.createElement("style");
	style.textContent = SHADOW_STYLES;
	root.appendChild(style);

	const stage = document.createElement("div");
	stage.className = "selection-stage";
	stage.setAttribute("popover", "manual");

	const box = createBox();
	const countLabel = createCountLabel();
	stage.appendChild(box);
	stage.appendChild(countLabel);
	root.appendChild(stage);

	document.body.appendChild(host);

	// Promote the Shadow-internal stage to the Top Layer. Catching exceptions handles
	// environments without Popover API support or unexpected DOM interference; removing the
	// popover attribute ensures UA `[popover]:not(:popover-open)` does not hide the fallback.
	try {
		stage.showPopover();
	} catch (error) {
		stage.removeAttribute("popover");
		console.warn(
			"Failed to promote selection UI to the Top Layer via showPopover(); falling back to fixed positioning:",
			error
		);
	}

	selectionUI = { host, root, stage, box, countLabel };

	return selectionUI;
}

/**
 * Reverses `ensureSelectionUI()`: closes the popover (guarded against non-Popover engines where
 * `:popover-open` selector throws SyntaxError) and removes `<linkclump-plus>` from the DOM entirely,
 * then clears the internal `selectionUI` state. Idempotent - safe to call even if unmounted.
 *
 * @returns {void}
 */
export function teardownSelectionUI(): void {
	if (!selectionUI) {
		return;
	}

	const { host, stage } = selectionUI;
	if (typeof stage.hidePopover === "function") {
		try {
			if (stage.matches(":popover-open")) {
				stage.hidePopover();
			}
		} catch (error) {
			console.warn("Failed to hide selection UI popover:", error);
		}
	}

	host.remove();

	selectionUI = null;
}

/**
 * Measures the full scrollable size of the current page (not just the viewport) and the
 * width of the vertical scrollbar, so that updateBox() can clamp the selection box to the
 * page's actual bounds instead of letting it extend past the content or under the scrollbar.
 *
 * @returns {{ width: number, height: number, scrollbarWidth: number }} The page's full
 *   scrollable width/height and the scrollbar width, all in pixels.
 */
export function updateDocumentDimensions(): { width: number; height: number; scrollbarWidth: number; } {
	const width = Math.max(document.documentElement.clientWidth, document.body.scrollWidth, document.documentElement.scrollWidth, document.body.offsetWidth, document.documentElement.offsetWidth);
	const height = Math.max(document.documentElement.clientHeight, document.body.scrollHeight, document.documentElement.scrollHeight, document.body.offsetHeight, document.documentElement.offsetHeight);
	const scrollbarWidth = window.innerWidth - document.body.clientWidth;

	return { width, height, scrollbarWidth };
}

/**
 * Resizes and repositions the selection box (`box`) and the counter label (`countLabel`) to
 * follow the pointer at (x, y), clamping the position to the page's scrollable bounds so the
 * box never extends past the document or under the scrollbar. Also updates the Top Layer
 * stage's `transform: translate(-scrollX, -scrollY)` so page-coordinate children stay aligned
 * with the viewport during scrolling.
 *
 * @param {number} x - The pointer's current page X coordinate.
 * @param {number} y - The pointer's current page Y coordinate.
 * @returns {void}
 */
export function updateBox(x: number, y: number): void {
	if (!selectionUI) {
		return;
	}

	const { box, countLabel, stage } = selectionUI;
	const documentDimensions = updateDocumentDimensions();

	x = Math.min(x, documentDimensions.width  - documentDimensions.scrollbarWidth);
	y = Math.min(y, documentDimensions.height - documentDimensions.scrollbarWidth);

	if (x > box.x) {
		box.x1 = box.x;
		box.x2 = x;
	} else {
		box.x1 = x;
		box.x2 = box.x;
	}
	if (y > box.y) {
		box.y1 = box.y;
		box.y2 = y;
	} else {
		box.y1 = y;
		box.y2 = box.y;
	}

	box.style.left = box.x1 + "px";
	box.style.width = box.x2 - box.x1 + "px";
	box.style.top = box.y1 + "px";
	box.style.height = box.y2 - box.y1 + "px";

	const adjustPositionTop = countLabel.offsetHeight + countLabel.offsetHeight * 0.25;
	const adjustPositionLeft = countLabel.offsetWidth + countLabel.offsetHeight * 0.25;
	countLabel.style.top = (y - adjustPositionTop) + "px";
	countLabel.style.left = (x - adjustPositionLeft) + "px";

	stage.style.transform = `translate(${-window.scrollX}px, ${-window.scrollY}px)`;
}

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
