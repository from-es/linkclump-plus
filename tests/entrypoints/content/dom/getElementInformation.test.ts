/**
 * getElementInformation Tests
 *
 * Verifies absolute position calculation (offsetParent chain, CSS transforms, scrolled ancestors).
 * JSDOM performs no layout, so layout values (offset*, scroll*) are injected per case.
 *
 * @file
 * @see {@link vitest.config.ts} - Global settings
 * @see {@link tests/shared/support/setup.ts} - Shared mocks
 * @see {@link tests/shared/support/TestRunner.ts} - Test execution engine
 * @see {@link tests/shared/types/validation.ts} - Standard type for validation tests
 */

import { describe, afterEach, beforeEach, vi } from "vitest";
import { getXY } from "@/entrypoints/content/dom/getElementInformation";
import { TestRunner, type TestCase } from "../../../shared/support/TestRunner";

// =============================================================================
// 1. Test Data (Separation of Data and Logic)
// =============================================================================

/** One element in an offsetParent chain; the first node is the measured element, the last is the outermost. */
interface Node {
	readonly offsetLeft: number;
	readonly offsetTop: number;
	readonly transform?: string;
	readonly scrollLeft?: number;
	readonly scrollTop?: number;
}

interface XYInput {
	readonly nodes: readonly Node[];
	/** How DOMMatrix behaves: normal parsing, or throwing (older browsers). */
	readonly matrix?: "parse" | "throw";
	/** Whether the legacy WebKitCSSMatrix exists (used when DOMMatrix throws). */
	readonly webkitMatrix?: boolean;
}

const testData = {
	xyCases: [
		{ name: "should return the offset of a single element", input: { nodes: [ { offsetLeft: 10, offsetTop: 20 } ] }, expected: { x: 10, y: 20 } },
		{ name: "should sum offsets along the offsetParent chain", input: { nodes: [ { offsetLeft: 10, offsetTop: 20 }, { offsetLeft: 100, offsetTop: 200 }, { offsetLeft: 1000, offsetTop: 2000 } ] }, expected: { x: 1110, y: 2220 } },
		{
			name: "should add a CSS translate transform of an ancestor",
			input: { nodes: [ { offsetLeft: 10, offsetTop: 20 }, { offsetLeft: 100, offsetTop: 200, transform: "matrix(1, 0, 0, 1, 7, 9)" } ] },
			expected: { x: 117, y: 229 }
		},
		{
			name: "should ignore a 'none' transform",
			input: { nodes: [ { offsetLeft: 10, offsetTop: 20, transform: "none" } ] },
			expected: { x: 10, y: 20 }
		},
		{
			name: "should ignore the transform when DOMMatrix throws and no legacy matrix exists",
			input: { nodes: [ { offsetLeft: 10, offsetTop: 20, transform: "matrix(1, 0, 0, 1, 7, 9)" } ], matrix: "throw", webkitMatrix: false },
			expected: { x: 10, y: 20 }
		},
		{
			name: "should fall back to WebKitCSSMatrix when DOMMatrix throws",
			input: { nodes: [ { offsetLeft: 10, offsetTop: 20, transform: "matrix(1, 0, 0, 1, 7, 9)" } ], matrix: "throw", webkitMatrix: true },
			expected: { x: 17, y: 29 }
		},
		{
			name: "should subtract the scroll offset of a scrollable ancestor",
			input: { nodes: [ { offsetLeft: 10, offsetTop: 20 }, { offsetLeft: 100, offsetTop: 200, scrollLeft: 30, scrollTop: 40 } ] },
			expected: { x: 80, y: 180 }
		},
		{
			name: "should not subtract the element's own scroll offset",
			input: { nodes: [ { offsetLeft: 10, offsetTop: 20, scrollLeft: 50, scrollTop: 60 } ] },
			expected: { x: 10, y: 20 }
		},
		{
			name: "should subtract the scroll offsets of every scrollable ancestor",
			input: { nodes: [ { offsetLeft: 0, offsetTop: 0 }, { offsetLeft: 0, offsetTop: 0, scrollTop: 10 }, { offsetLeft: 0, offsetTop: 0, scrollTop: 5, scrollLeft: 3 } ] },
			expected: { x: -3, y: -15 }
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

describe("getElementInformation", () => {
	beforeEach(() => {
		document.body.innerHTML = "";
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		document.body.innerHTML = "";
	});

	describe("getXY", () => {
		TestRunner.success(testData.xyCases, undefined, ({ nodes, matrix, webkitMatrix }: XYInput) => {
			// Arrange: Build the element chain (nodes[0] is the innermost) and inject layout values
			const elements = nodes.map(() => document.createElement("div"));
			const transforms = new Map<Element, string>();
			elements.forEach((el, i) => {
				const node = nodes[i];
				if (!node) {
					return;
				}
				defineLayout(el, "offsetLeft", node.offsetLeft);
				defineLayout(el, "offsetTop", node.offsetTop);
				defineLayout(el, "offsetParent", elements[i + 1] ?? null);
				defineLayout(el, "scrollLeft", node.scrollLeft ?? 0);
				defineLayout(el, "scrollTop", node.scrollTop ?? 0);
				if (node.transform) {
					transforms.set(el, node.transform);
				}
				(elements[i + 1] ?? document.body).append(el);
			});
			vi.spyOn(window, "getComputedStyle").mockImplementation((el) => ({ transform: transforms.get(el) ?? "none", webkitTransform: transforms.get(el) ?? "" }) as CSSStyleDeclaration);

			const parse = (value: string) => {
				const [ , tx, ty ] = /matrix\(1, 0, 0, 1, (-?\d+), (-?\d+)\)/.exec(value) ?? [];

				return { m41: Number(tx), m42: Number(ty) };
			};
			vi.stubGlobal("DOMMatrix", class {
				constructor(value: string) {
					if (matrix === "throw") {
						throw new Error("DOMMatrix unsupported");
					}
					Object.assign(this, parse(value));
				}
			});
			if (webkitMatrix) {
				vi.stubGlobal("WebKitCSSMatrix", class {
					constructor(value: string) {
						Object.assign(this, parse(value));
					}
				});
			}

			const target = elements[0];
			if (!target) {
				throw new Error("A case needs at least one node");
			}

			return getXY(target);
		});
	});
});
