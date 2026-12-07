/**
 * applyActionStyle Tests
 *
 * Verifies that applyActionStyle() applies a matched Action's visual settings (box color,
 * counter font size/weight, counter colors, and borderWidth toggle) via CSS custom properties
 * on `stage`, resets omitted properties, warns on out-of-range values, and warns/returns
 * safely if called before ensureSelectionUI().
 *
 * @file
 * @see {@link vitest.config.ts} - Global settings
 * @see {@link tests/shared/support/setup.ts} - Shared mocks
 */

import { describe, it, beforeEach, afterEach, expect, vi } from "vitest";
import { applyActionStyle } from "@/entrypoints/content/dom/applyActionStyle";
import { ensureSelectionUI, teardownSelectionUI } from "@/entrypoints/content/dom/selectionBox";
import type { ActionSetting } from "@/assets/js/types/Settings";
import { type IntentionalAnyForValidation } from "../../../shared/types";

describe("applyActionStyle", () => {
	beforeEach(() => {
		document.body.innerHTML = "";
		vi.spyOn(console, "warn").mockImplementation(() => {});
	});

	afterEach(() => {
		teardownSelectionUI();
		vi.restoreAllMocks();
	});

	it("warns and returns without throwing when called before ensureSelectionUI()", () => {
		applyActionStyle({ color: "blue" } as IntentionalAnyForValidation);
		expect(console.warn).toHaveBeenCalledTimes(1);
	});

	it("applies box color, counter colors, font size and font weight as CSS variables on stage", () => {
		const ui = ensureSelectionUI()!;
		const setting: Partial<ActionSetting> = {
			color: "#336699",
			options: {
				samebgcolorasbox: true,
				fontsizeofcounter: 20,
				fontweightofcounter: 700
			} as IntentionalAnyForValidation
		};

		applyActionStyle(setting as ActionSetting);

		expect(ui.box.style.borderWidth).toBe("2px");
		expect(ui.stage.style.getPropertyValue("--lc-box-color")).toBe("#336699");
		expect(ui.stage.style.getPropertyValue("--lc-link-highlight-color")).toBe("");
		expect(ui.stage.style.getPropertyValue("--lc-counter-color")).toBe("white");
		expect(ui.stage.style.getPropertyValue("--lc-counter-border-color")).toBe("white");
		expect(ui.stage.style.getPropertyValue("--lc-counter-bg-color")).toBe("#336699");
		expect(ui.stage.style.getPropertyValue("--lc-counter-size")).toBe("20px");
		expect(ui.stage.style.getPropertyValue("--lc-counter-weight")).toBe("700");
	});

	it("applies black/transparent counter colors when samebgcolorasbox is false", () => {
		const ui = ensureSelectionUI()!;
		applyActionStyle({
			color: "green",
			options: { samebgcolorasbox: false }
		} as IntentionalAnyForValidation);

		expect(ui.stage.style.getPropertyValue("--lc-counter-color")).toBe("black");
		expect(ui.stage.style.getPropertyValue("--lc-counter-border-color")).toBe("transparent");
		expect(ui.stage.style.getPropertyValue("--lc-counter-bg-color")).toBe("transparent");
	});

	it("removes previously set custom properties when optional settings are omitted", () => {
		const ui = ensureSelectionUI()!;
		applyActionStyle({
			color: "#112233",
			options: {
				samebgcolorasbox: true,
				fontsizeofcounter: 24,
				fontweightofcounter: 600
			}
		} as IntentionalAnyForValidation);

		applyActionStyle(undefined);

		expect(ui.stage.style.getPropertyValue("--lc-box-color")).toBe("red");
		expect(ui.stage.style.getPropertyValue("--lc-counter-color")).toBe("");
		expect(ui.stage.style.getPropertyValue("--lc-counter-border-color")).toBe("");
		expect(ui.stage.style.getPropertyValue("--lc-counter-bg-color")).toBe("");
		expect(ui.stage.style.getPropertyValue("--lc-counter-size")).toBe("");
		expect(ui.stage.style.getPropertyValue("--lc-counter-weight")).toBe("");
	});

	it("warns and resets out-of-range fontsizeofcounter and fontweightofcounter values", () => {
		const ui = ensureSelectionUI()!;
		const warnSpy = vi.mocked(console.warn);
		warnSpy.mockClear();

		applyActionStyle({
			color: "red",
			options: {
				fontsizeofcounter: 999,
				fontweightofcounter: 2000
			}
		} as IntentionalAnyForValidation);

		expect(ui.stage.style.getPropertyValue("--lc-counter-size")).toBe("");
		expect(ui.stage.style.getPropertyValue("--lc-counter-weight")).toBe("");
		expect(warnSpy).toHaveBeenCalledTimes(2);
	});
});
