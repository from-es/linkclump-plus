/**
 * selectionBox Tests
 *
 * Verifies creation of the selection box and counter label, page dimension measurement, and box resizing/clamping.
 * JSDOM performs no layout, so layout values (offset*, scroll*, client*) are injected per case.
 *
 * Standard `it` block is used for the fixed defect verification section instead of `TestRunner` on purpose:
 * it verifies direct CSS style property assignment on a freshly created DOM element.
 *
 * @file
 * @see {@link vitest.config.ts} - Global settings
 * @see {@link tests/shared/support/setup.ts} - Shared mocks
 * @see {@link tests/shared/support/TestRunner.ts} - Test execution engine
 * @see {@link tests/shared/types/validation.ts} - Standard type for validation tests
 */

import { describe, it, afterEach, beforeEach, expect, vi } from "vitest";
import {
	createBox,
	createCountLabel,
	createCustomElement,
	ensureSelectionUI,
	getSelectionUI,
	isSelectionUIMounted,
	teardownSelectionUI,
	updateBox,
	updateDocumentDimensions
} from "@/entrypoints/content/dom/selectionBox";
import { SHADOW_STYLES } from "@/entrypoints/content/dom/shadowStyles";
import { CUSTOM_TAG_LINKCLUMP } from "@/assets/js/constants/ui";
import { TestRunner, type TestCase } from "../../../shared/support/TestRunner";
import { type IntentionalAnyForValidation } from "../../../shared/types";

// =============================================================================
// 1. Test Data (Separation of Data and Logic)
// =============================================================================

interface DimensionsInput {
	readonly clientWidth: number;
	readonly clientHeight: number;
	readonly bodyScrollWidth: number;
	readonly bodyScrollHeight: number;
	readonly docScrollWidth: number;
	readonly docScrollHeight: number;
	readonly bodyOffsetWidth: number;
	readonly bodyOffsetHeight: number;
	readonly innerWidth: number;
	readonly innerHeight: number;
	readonly bodyClientWidth: number;
	readonly bodyClientHeight?: number;
	readonly scrollingElement?: "documentElement" | "body" | null;
}

interface UpdateBoxInput {
	/** Anchor corner (`window.box.x` / `window.box.y`). */
	readonly anchor: { readonly x: number, readonly y: number };
	/** Pointer position passed to updateBox. */
	readonly pointer: { readonly x: number, readonly y: number };
	/** Page size and scrollbars: width/height = scroll size, scrollbar = vertical/horizontal scrollbar sizes. */
	readonly page: { readonly width: number, readonly height: number, readonly scrollbar: number, readonly scrollbarHeight?: number, readonly bodyClientWidth?: number };
	/** Layout size of the counter label. */
	readonly label: { readonly width: number, readonly height: number };
}

const DEFAULT_PAGE = { width: 1000, height: 2000, scrollbar: 0 } as const;
const NO_LABEL = { width: 0, height: 0 } as const;

const testData = {
	customElementCases: [
		{ name: "should create an element with the given tag name", input: "x-linkclump", expected: "X-LINKCLUMP" },
		{ name: "should create a standard element", input: "div", expected: "DIV" }
	],
	customElementErrorCases: [
		{ name: "should throw a TypeError for an empty tag name", input: "", expected: TypeError },
		{ name: "should throw a TypeError for a non-string tag name", input: 123 as IntentionalAnyForValidation, expected: TypeError },
		{ name: "should throw a TypeError for undefined", input: undefined as IntentionalAnyForValidation, expected: TypeError }
	],
	boxCases: [
		{
			name: "should create a selection-box span with zeroed coordinates",
			input: undefined,
			expected: {
				tag: "SPAN", className: "selection-box", coordinates: [ 0, 0, 0, 0, 0, 0 ]
			}
		}
	],
	countLabelCases: [
		{
			name: "should create a count-label span",
			input: undefined,
			expected: {
				tag: "SPAN", className: "count-label"
			}
		}
	],
	dimensionCases: [
		{
			name: "should use the largest of the client, scroll and offset sizes",
			input: { clientWidth: 985, clientHeight: 600, bodyScrollWidth: 900, bodyScrollHeight: 3000, docScrollWidth: 1200, docScrollHeight: 2500, bodyOffsetWidth: 700, bodyOffsetHeight: 700, innerWidth: 1000, innerHeight: 600, bodyClientWidth: 985, scrollingElement: "documentElement" },
			expected: { width: 1200, height: 3000, scrollbarWidth: 15, scrollbarHeight: 0 }
		},
		{
			name: "should report zero scrollbar sizes when the page has no scrollbars",
			input: { clientWidth: 800, clientHeight: 600, bodyScrollWidth: 0, bodyScrollHeight: 0, docScrollWidth: 0, docScrollHeight: 0, bodyOffsetWidth: 0, bodyOffsetHeight: 0, innerWidth: 800, innerHeight: 600, bodyClientWidth: 800, scrollingElement: "documentElement" },
			expected: { width: 800, height: 600, scrollbarWidth: 0, scrollbarHeight: 0 }
		},
		{
			name: "should measure scrollbar sizes from scrollingElement instead of a narrow body",
			input: { clientWidth: 1905, clientHeight: 250, bodyScrollWidth: 840, bodyScrollHeight: 729, docScrollWidth: 1905, docScrollHeight: 729, bodyOffsetWidth: 840, bodyOffsetHeight: 729, innerWidth: 1920, innerHeight: 250, bodyClientWidth: 840, scrollingElement: "documentElement" },
			expected: { width: 1905, height: 729, scrollbarWidth: 15, scrollbarHeight: 0 }
		},
		{
			name: "should use body when scrollingElement points to body in quirks mode",
			input: { clientWidth: 1537, clientHeight: 900, bodyScrollWidth: 600, bodyScrollHeight: 2000, docScrollWidth: 1537, docScrollHeight: 2000, bodyOffsetWidth: 600, bodyOffsetHeight: 2000, innerWidth: 1600, innerHeight: 900, bodyClientWidth: 1585, bodyClientHeight: 900, scrollingElement: "body" },
			expected: { width: 1537, height: 2000, scrollbarWidth: 15, scrollbarHeight: 0 }
		},
		{
			name: "should measure horizontal scrollbar height independently from vertical scrollbar width",
			input: { clientWidth: 800, clientHeight: 585, bodyScrollWidth: 1200, bodyScrollHeight: 585, docScrollWidth: 1200, docScrollHeight: 585, bodyOffsetWidth: 800, bodyOffsetHeight: 585, innerWidth: 800, innerHeight: 600, bodyClientWidth: 800, scrollingElement: "documentElement" },
			expected: { width: 1200, height: 585, scrollbarWidth: 0, scrollbarHeight: 15 }
		}
	],
	updateBoxCases: [
		{
			name: "should extend the box to the bottom-right of the anchor",
			input: { anchor: { x: 100, y: 100 }, pointer: { x: 300, y: 250 }, page: DEFAULT_PAGE, label: NO_LABEL },
			expected: { x1: 100, x2: 300, y1: 100, y2: 250, left: "100px", top: "100px", width: "200px", height: "150px", labelTop: "250px", labelLeft: "300px" }
		},
		{
			name: "should extend the box to the top-left of the anchor",
			input: { anchor: { x: 300, y: 250 }, pointer: { x: 100, y: 100 }, page: DEFAULT_PAGE, label: NO_LABEL },
			expected: { x1: 100, x2: 300, y1: 100, y2: 250, left: "100px", top: "100px", width: "200px", height: "150px", labelTop: "100px", labelLeft: "100px" }
		},
		{
			name: "should handle a pointer to the top-right of the anchor",
			input: { anchor: { x: 100, y: 250 }, pointer: { x: 300, y: 100 }, page: DEFAULT_PAGE, label: NO_LABEL },
			expected: { x1: 100, x2: 300, y1: 100, y2: 250, left: "100px", top: "100px", width: "200px", height: "150px", labelTop: "100px", labelLeft: "300px" }
		},
		{
			name: "should produce an empty box when the pointer is on the anchor",
			input: { anchor: { x: 50, y: 50 }, pointer: { x: 50, y: 50 }, page: DEFAULT_PAGE, label: NO_LABEL },
			expected: { x1: 50, x2: 50, y1: 50, y2: 50, left: "50px", top: "50px", width: "0px", height: "0px", labelTop: "50px", labelLeft: "50px" }
		},
		{
			name: "should clamp the box to the page size minus each axis scrollbar size",
			input: { anchor: { x: 100, y: 100 }, pointer: { x: 5000, y: 9000 }, page: { width: 1000, height: 2000, scrollbar: 15, scrollbarHeight: 10 }, label: NO_LABEL },
			expected: { x1: 100, x2: 985, y1: 100, y2: 1990, left: "100px", top: "100px", width: "885px", height: "1890px", labelTop: "1990px", labelLeft: "985px" }
		},
		{
			name: "should not clamp x early or push y negative on a short page with a narrow body",
			input: { anchor: { x: 550, y: 100 }, pointer: { x: 1800, y: 700 }, page: { width: 1905, height: 729, scrollbar: 15, scrollbarHeight: 0, bodyClientWidth: 840 }, label: NO_LABEL },
			expected: { x1: 550, x2: 1800, y1: 100, y2: 700, left: "550px", top: "100px", width: "1250px", height: "600px", labelTop: "700px", labelLeft: "1800px" }
		},
		{
			name: "should place the counter label up and to the left of the pointer by its own size",
			input: { anchor: { x: 100, y: 100 }, pointer: { x: 300, y: 250 }, page: DEFAULT_PAGE, label: { width: 40, height: 20 } },
			expected: { x1: 100, x2: 300, y1: 100, y2: 250, left: "100px", top: "100px", width: "200px", height: "150px", labelTop: "225px", labelLeft: "255px" }
		}
	]
} as const satisfies Record<string, readonly TestCase[]>;

// =============================================================================
// 2. Orchestration (Structure)
// =============================================================================

/**
 * Overrides a layout property (a prototype getter in JSDOM) on a single element.
 *
 * @param {object} target - Element (or document element) to override.
 * @param {string} key - Property name.
 * @param {unknown} value - Value to return.
 */
function defineLayout(target: object, key: string, value: unknown): void {
	Object.defineProperty(target, key, { configurable: true, value });
}

describe("selectionBox", () => {
	beforeEach(() => {
		document.body.innerHTML = "";
		vi.spyOn(console, "warn").mockImplementation(() => {});
	});

	afterEach(() => {
		teardownSelectionUI();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		for (const key of [ "clientWidth", "clientHeight", "scrollWidth", "scrollHeight", "offsetWidth", "offsetHeight" ]) {
			Reflect.deleteProperty(document.documentElement, key);
			Reflect.deleteProperty(document.body, key);
		}
		Reflect.deleteProperty(document, "scrollingElement");
		Reflect.deleteProperty(window, "innerWidth");
		Reflect.deleteProperty(window, "innerHeight");
		Reflect.deleteProperty(window, "scrollX");
		Reflect.deleteProperty(window, "scrollY");
		document.body.innerHTML = "";
	});

	describe("createCustomElement", () => {
		describe("Success cases", () => {
			TestRunner.success(testData.customElementCases, undefined, (tagName: string) => createCustomElement(tagName).tagName, { matcher: "toBe" });
		});

		describe("Error handling", () => {
			TestRunner.error(testData.customElementErrorCases, undefined, (tagName: string) => createCustomElement(tagName));
		});
	});

	describe("createBox", () => {
		TestRunner.success(testData.boxCases, undefined, () => {
			const box = createBox();

			return {
				tag: box.tagName,
				className: box.className,
				coordinates: [ box.x, box.y, box.x1, box.x2, box.y1, box.y2 ]
			};
		}, { matcher: "toMatchObject" });
	});

	describe("createCountLabel", () => {
		TestRunner.success(testData.countLabelCases, undefined, () => {
			const label = createCountLabel();

			return {
				tag: label.tagName,
				className: label.className
			};
		}, { matcher: "toMatchObject" });
	});

	describe("updateDocumentDimensions", () => {
		TestRunner.success(testData.dimensionCases, undefined, (input: DimensionsInput) => {
			defineLayout(document.documentElement, "clientWidth", input.clientWidth);
			defineLayout(document.documentElement, "clientHeight", input.clientHeight);
			defineLayout(document.documentElement, "scrollWidth", input.docScrollWidth);
			defineLayout(document.documentElement, "scrollHeight", input.docScrollHeight);
			defineLayout(document.body, "scrollWidth", input.bodyScrollWidth);
			defineLayout(document.body, "scrollHeight", input.bodyScrollHeight);
			defineLayout(document.body, "offsetWidth", input.bodyOffsetWidth);
			defineLayout(document.body, "offsetHeight", input.bodyOffsetHeight);
			defineLayout(document.body, "clientWidth", input.bodyClientWidth);
			defineLayout(document.body, "clientHeight", input.bodyClientHeight ?? input.clientHeight);
			defineLayout(window, "innerWidth", input.innerWidth);
			defineLayout(window, "innerHeight", input.innerHeight);
			const scrollingElement = input.scrollingElement === "body"
				? document.body
				: input.scrollingElement === null
					? null
					: document.documentElement;
			defineLayout(document, "scrollingElement", scrollingElement);

			return updateDocumentDimensions();
		});
	});

	describe("updateBox", () => {
		TestRunner.success(testData.updateBoxCases, undefined, ({ anchor, pointer, page, label }: UpdateBoxInput) => {
			window.settings = {} as IntentionalAnyForValidation;
			const ui = ensureSelectionUI()!;
			ui.box.x = anchor.x;
			ui.box.y = anchor.y;
			defineLayout(ui.countLabel, "offsetWidth", label.width);
			defineLayout(ui.countLabel, "offsetHeight", label.height);
			const scrollbarHeight = page.scrollbarHeight ?? 0;
			const viewportWidth = page.width + page.scrollbar;
			const viewportHeight = page.height + scrollbarHeight;
			defineLayout(document.documentElement, "clientWidth", page.width);
			defineLayout(document.documentElement, "clientHeight", page.height);
			defineLayout(document.body, "clientWidth", page.bodyClientWidth ?? page.width);
			defineLayout(window, "innerWidth", viewportWidth);
			defineLayout(window, "innerHeight", viewportHeight);
			defineLayout(document, "scrollingElement", document.documentElement);

			updateBox(pointer.x, pointer.y);

			return {
				x1: ui.box.x1,
				x2: ui.box.x2,
				y1: ui.box.y1,
				y2: ui.box.y2,
				left: ui.box.style.left,
				top: ui.box.style.top,
				width: ui.box.style.width,
				height: ui.box.style.height,
				labelTop: ui.countLabel.style.top,
				labelLeft: ui.countLabel.style.left
			};
		});

		it("updates stage transform to compensate for window.scrollX and window.scrollY", () => {
			const ui = ensureSelectionUI()!;
			defineLayout(document.documentElement, "clientWidth", 1000);
			defineLayout(document.documentElement, "clientHeight", 2000);
			defineLayout(document.body, "clientWidth", 1000);
			defineLayout(window, "innerWidth", 1000);
			defineLayout(window, "innerHeight", 2000);
			defineLayout(document, "scrollingElement", document.documentElement);

			defineLayout(window, "scrollX", 25);
			defineLayout(window, "scrollY", 120);
			updateBox(50, 150);
			expect(ui.stage.style.transform).toBe("translate(-25px, -120px)");

			defineLayout(window, "scrollX", 0);
			defineLayout(window, "scrollY", 300);
			updateBox(50, 350);
			expect(ui.stage.style.transform).toBe("translate(0px, -300px)");
		});
	});

	describe("ensureSelectionUI / teardownSelectionUI", () => {
		it("creates closed Shadow DOM host and stage, and removes them cleanly on teardown", () => {
			expect(isSelectionUIMounted()).toBe(false);

			const ui = ensureSelectionUI()!;
			expect(ui).not.toBeNull();
			expect(ui.host.tagName.toLowerCase()).toBe(CUSTOM_TAG_LINKCLUMP);
			expect(ui.host.shadowRoot).toBeNull();
			expect(ui.stage.className).toBe("selection-stage");
			expect(isSelectionUIMounted()).toBe(true);
			expect(ensureSelectionUI()).toBe(ui);

			teardownSelectionUI();
			expect(getSelectionUI()).toBeNull();
			expect(isSelectionUIMounted()).toBe(false);
			expect(document.querySelector(CUSTOM_TAG_LINKCLUMP)).toBeNull();

			// Idempotent second teardown
			expect(() => teardownSelectionUI()).not.toThrow();
		});

		it("removes popover attribute and warns when showPopover() throws", () => {
			const ui = ensureSelectionUI()!;
			expect(ui.stage.hasAttribute("popover")).toBe(false);
			expect(console.warn).toHaveBeenCalled();
		});

		it("handles SyntaxError from matches(':popover-open') during teardown without throwing", () => {
			const ui = ensureSelectionUI()!;
			(ui.stage as unknown as { hidePopover: () => void }).hidePopover = vi.fn();
			vi.spyOn(ui.stage, "matches").mockImplementation(() => {
				throw new SyntaxError("Unsupported pseudo-class");
			});

			expect(() => teardownSelectionUI()).not.toThrow();
			expect(getSelectionUI()).toBeNull();
		});

		it("recreates UI if the host was externally removed from the DOM", () => {
			const first = ensureSelectionUI()!;
			first.host.remove();
			expect(isSelectionUIMounted()).toBe(false);

			const second = ensureSelectionUI()!;
			expect(second).not.toBe(first);
			expect(isSelectionUIMounted()).toBe(true);
		});
	});

	describe("Fixed defects", () => {
		// .count-label in SHADOW_STYLES sets `font-family` so that Arial font family is applied.
		it("should include the Arial font family in SHADOW_STYLES for .count-label", () => {
			expect(SHADOW_STYLES).toContain("font-family: Arial, sans-serif;");
		});
	});
});
