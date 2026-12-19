/**
 * getElementInformation Tests
 *
 * Verifies the structured result (position, rawPosition, scrollOffset, dimensions) derived from one
 * getBoundingClientRect() call and the window scroll amount, and that the element is measured only once.
 * JSDOM performs no layout (getBoundingClientRect() always returns zeros), so the rectangle and the window
 * scroll amount are injected per case. The correctness of the coordinates in a real browser is verified
 * manually (see the migration report's verify step), not here.
 *
 * @file
 * @see {@link vitest.config.ts} - Global settings
 * @see {@link tests/shared/support/setup.ts} - Shared mocks
 * @see {@link tests/shared/support/TestRunner.ts} - Test execution engine
 * @see {@link tests/shared/types/validation.ts} - Standard type for validation tests
 */

import { describe, it, afterEach, beforeEach, expect, vi } from "vitest";
import { getElementInformation } from "@/entrypoints/content/dom/getElementInformation";
import { TestRunner, type TestCase } from "../../../shared/support/TestRunner";

// =============================================================================
// 1. Test Data (Separation of Data and Logic)
// =============================================================================

interface InformationInput {
	/** The rectangle returned by the element's getBoundingClientRect(). */
	readonly rect: { readonly left: number, readonly top: number, readonly width: number, readonly height: number };
	/** `window.scrollX` / `window.scrollY`. */
	readonly scroll: { readonly x: number, readonly y: number };
}

const testData = {
	informationCases: [
		{
			name: "should return the viewport position as the page position when the page is not scrolled",
			input: { rect: { left: 10, top: 20, width: 50, height: 15 }, scroll: { x: 0, y: 0 } },
			expected: { position: { x: 10, y: 20 }, rawPosition: { x: 10, y: 20 }, scrollOffset: { x: 0, y: 0 }, dimensions: { width: 50, height: 15 } }
		},
		{
			name: "should add the window scroll amount to the viewport position (position = rawPosition + scrollOffset)",
			input: { rect: { left: 10, top: 20, width: 50, height: 15 }, scroll: { x: 30, y: 400 } },
			expected: { position: { x: 40, y: 420 }, rawPosition: { x: 10, y: 20 }, scrollOffset: { x: 30, y: 400 }, dimensions: { width: 50, height: 15 } }
		},
		{
			name: "should keep a negative viewport position (element scrolled out of view) and add the scroll amount",
			input: { rect: { left: -15, top: -25, width: 50, height: 15 }, scroll: { x: 0, y: 100 } },
			expected: { position: { x: -15, y: 75 }, rawPosition: { x: -15, y: -25 }, scrollOffset: { x: 0, y: 100 }, dimensions: { width: 50, height: 15 } }
		},
		{
			name: "should keep sub-pixel values without rounding",
			input: { rect: { left: 10.5, top: 20.25, width: 50.75, height: 15.5 }, scroll: { x: 0.5, y: 100.25 } },
			expected: { position: { x: 11, y: 120.5 }, rawPosition: { x: 10.5, y: 20.25 }, scrollOffset: { x: 0.5, y: 100.25 }, dimensions: { width: 50.75, height: 15.5 } }
		},
		{
			name: "should place an element without a layout box (zero rectangle) at the scroll origin with zero size",
			input: { rect: { left: 0, top: 0, width: 0, height: 0 }, scroll: { x: 10, y: 300 } },
			expected: { position: { x: 10, y: 300 }, rawPosition: { x: 0, y: 0 }, scrollOffset: { x: 10, y: 300 }, dimensions: { width: 0, height: 0 } }
		}
	]
} as const satisfies Record<string, readonly TestCase[]>;

// =============================================================================
// 2. Orchestration (Structure)
// =============================================================================

/**
 * Overrides a layout property (a prototype getter in JSDOM) on a single object.
 *
 * @param {object} target - Object to override (an element, or `window`).
 * @param {string} key - Property name.
 * @param {unknown} value - Value to return.
 */
function defineLayout(target: object, key: string, value: unknown): void {
	Object.defineProperty(target, key, { configurable: true, value });
}

/**
 * Builds a DOMRect-like object from the four values that getElementInformation() reads.
 *
 * @param {InformationInput["rect"]} rect - Left, top, width and height.
 * @returns {DOMRect} A rectangle with the derived edges filled in.
 */
function toRect({ left, top, width, height }: InformationInput["rect"]): DOMRect {
	return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top } as DOMRect;
}

describe("getElementInformation", () => {
	beforeEach(() => {
		document.body.innerHTML = "";
	});

	afterEach(() => {
		vi.restoreAllMocks();
		// Remove the scroll stubs so that they cannot leak into following cases
		Reflect.deleteProperty(window, "scrollX");
		Reflect.deleteProperty(window, "scrollY");
		document.body.innerHTML = "";
	});

	describe("result structure", () => {
		TestRunner.success(testData.informationCases, undefined, ({ rect, scroll }: InformationInput) => {
			// Arrange: Stub the element's rectangle and the window scroll amount
			const element = document.createElement("a");
			document.body.append(element);
			defineLayout(element, "getBoundingClientRect", () => toRect(rect));
			defineLayout(window, "scrollX", scroll.x);
			defineLayout(window, "scrollY", scroll.y);

			return getElementInformation(element);
		});
	});

	describe("measuring behavior", () => {
		it("should not call getComputedStyle (no style dependent compensation)", () => {
			const element = document.createElement("a");
			document.body.append(element);
			defineLayout(element, "getBoundingClientRect", () => toRect({ left: 1, top: 2, width: 3, height: 4 }));
			defineLayout(window, "scrollX", 0);
			defineLayout(window, "scrollY", 0);
			const computedStyle = vi.spyOn(window, "getComputedStyle");

			getElementInformation(element);

			expect(computedStyle).not.toHaveBeenCalled();
		});

		it("should read getBoundingClientRect() only once per element", () => {
			// Arrange: Spy on the prototype (not on a per-element stub) to count the calls made inside the function
			const element = document.createElement("a");
			document.body.append(element);
			defineLayout(window, "scrollX", 0);
			defineLayout(window, "scrollY", 0);
			const spy = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(toRect({ left: 1, top: 2, width: 3, height: 4 }));

			const info = getElementInformation(element);

			expect(spy).toHaveBeenCalledTimes(1);
			expect(info.rawPosition).toEqual({ x: 1, y: 2 });
			expect(info.dimensions).toEqual({ width: 3, height: 4 });
		});

		it("should measure each element separately when called for a link and its image", () => {
			const link = document.createElement("a");
			const image = document.createElement("img");
			link.append(image);
			document.body.append(link);
			defineLayout(window, "scrollX", 0);
			defineLayout(window, "scrollY", 0);
			const spy = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(toRect({ left: 0, top: 0, width: 1, height: 1 }));

			getElementInformation(link);
			getElementInformation(image);

			expect(spy).toHaveBeenCalledTimes(2);
		});
	});
});
