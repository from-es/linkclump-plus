/**
 * Content script lifecycle Tests
 *
 * Verifies that applySettings enables or disables the content script (event listeners only,
 * with no eager DOM insertion) depending on the blocklist, including dynamic changes without
 * a page reload, and that invalidation tears down any active selection UI.
 *
 * @file
 * @see {@link vitest.config.ts} - Global settings
 * @see {@link tests/shared/support/setup.ts} - Shared mocks
 * @see {@link tests/shared/support/TestRunner.ts} - Test execution engine
 * @see {@link tests/shared/types/validation.ts} - Standard type for validation tests
 */

// @vitest-environment-options { "url": "https://example.com/test-page" }

import { describe, afterEach, beforeEach, expect, it, vi } from "vitest";
import { applySettings, initContentScriptContext } from "@/entrypoints/content/settings/applySettings";
import { ensureSelectionUI, getSelectionUI, teardownSelectionUI } from "@/entrypoints/content/dom/selectionBox";
import { CUSTOM_TAG_LINKCLUMP } from "@/assets/js/constants/ui";
import type { ContentScriptContext } from "wxt/utils/content-script-context";
import type { Settings } from "@/assets/js/types/Settings";
import { TestRunner, type TestCase } from "../../../shared/support/TestRunner";
import { type IntentionalAnyForValidation } from "../../../shared/types";

// =============================================================================
// 1. Test Data (Separation of Data and Logic)
// =============================================================================

type ApplicableSettings = Pick<Settings, "actions" | "blocked">;

interface StepsInput {
	/** Settings applied in order. The page URL is https://example.com/test-page. */
	readonly steps: readonly ApplicableSettings[];
}

const ACTIVE_ACTIONS: ApplicableSettings["actions"] = { 101: {} as IntentionalAnyForValidation };

const testData = {
	// Expected: whether the custom element exists in the DOM after each step (always false on idle applySettings)
	presenceCases: [
		{
			name: "should not insert custom elements into DOM on applySettings when not blocked (lazy creation)",
			input: { steps: [ { actions: ACTIVE_ACTIONS, blocked: [ "other-domain\\.com" ] } ] },
			expected: [ false ]
		},
		{
			name: "should keep DOM clean across blocklist updates without page reload",
			input: {
				steps: [
					{ actions: ACTIVE_ACTIONS, blocked: [] },
					{ actions: ACTIVE_ACTIONS, blocked: [ "example\\.com" ] }
				]
			},
			expected: [ false, false ]
		},
		{
			name: "should re-enable dynamically when blocklist rule is removed without eagerly inserting DOM",
			input: {
				steps: [
					{ actions: {}, blocked: [ "example\\.com" ] },
					{ actions: {}, blocked: [] }
				]
			},
			expected: [ false, false ]
		}
	]
} as const satisfies Record<string, readonly TestCase<StepsInput>[]>;

// =============================================================================
// 2. Orchestration (Structure)
// =============================================================================

describe("Content script lifecycle and blocklist coordination", () => {
	beforeEach(() => {
		document.body.innerHTML = "";
		vi.spyOn(console, "info").mockImplementation(() => {});
		vi.spyOn(console, "warn").mockImplementation(() => {});
	});

	afterEach(() => {
		applySettings({ actions: {}, blocked: [ ".*" ] });
		teardownSelectionUI();
		document.body.innerHTML = "";
		vi.restoreAllMocks();
	});

	describe("Custom element presence", () => {
		TestRunner.success(testData.presenceCases, undefined, ({ steps }: StepsInput) => {
			return steps.map((settings) => {
				applySettings(settings);

				return document.querySelector(CUSTOM_TAG_LINKCLUMP) !== null;
			});
		});
	});

	describe("Selection UI handles", () => {
		it("should expose host, root, stage, box and countLabel via getSelectionUI() once created", () => {
			applySettings({ actions: ACTIVE_ACTIONS, blocked: [ "other-domain\\.com" ] });
			expect(getSelectionUI()).toBeNull();

			const ui = ensureSelectionUI();
			const el = document.querySelector(CUSTOM_TAG_LINKCLUMP);

			expect(ui).not.toBeNull();
			expect(el).not.toBeNull();
			expect(ui?.host).toBe(el);
			expect(ui?.box).toBeDefined();
			expect(ui?.countLabel).toBeDefined();
			expect(ui?.stage).toBeDefined();
			expect(ui?.root).toBeDefined();
		});
	});

	describe("Context invalidation", () => {
		it("should disable content script and remove active selection UI when context is invalidated", () => {
			let invalidationCallback: (() => void) | undefined;
			const mockCtx = {
				isInvalid: false,
				onInvalidated: vi.fn((cb: () => void) => {
					invalidationCallback = cb;
				})
			} as unknown as ContentScriptContext;

			initContentScriptContext(mockCtx);
			applySettings({ actions: ACTIVE_ACTIONS, blocked: [] });
			ensureSelectionUI();
			expect(document.querySelector(CUSTOM_TAG_LINKCLUMP)).not.toBeNull();

			invalidationCallback?.();
			expect(document.querySelector(CUSTOM_TAG_LINKCLUMP)).toBeNull();
			expect(getSelectionUI()).toBeNull();
		});
	});
});
