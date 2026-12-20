import {
	COUNTER_FONT_SIZE_MIN,
	COUNTER_FONT_SIZE_MAX,
	COUNTER_FONT_WEIGHT_MIN,
	COUNTER_FONT_WEIGHT_MAX
} from "@/assets/js/constants/ui";
import { getSelectionUI } from "./selectionBox";

import type { ActionSetting } from "@/assets/js/types/Settings";

/**
 * Applies a matched Action's visual settings (box color, counter font size/weight, counter
 * text/border/background color) to the currently active selection UI, via CSS custom
 * properties on `stage` (`SelectionUI["stage"]`, read by shadowStyles.ts's `.selection-box`,
 * `.count-label`, and `.link-highlight` rules). `box`'s `borderWidth` is set directly as a
 * simple on/off toggle (0 while idle, 2px while a selection is matched).
 *
 * Does nothing if the selection UI has not been created yet (see `ensureSelectionUI()`) -
 * callers are expected to call `ensureSelectionUI()` first.
 *
 * @param {ActionSetting | undefined} setting - The matched Action's settings (`window.settings[window.setting]`).
 * @returns {void}
 */
export function applyActionStyle(setting: ActionSetting | undefined): void {
	const ui = getSelectionUI();
	if (!ui) {
		console.warn("applyActionStyle() called before ensureSelectionUI(); ignoring.");
		return;
	}

	const stageStyle = ui.stage.style;

	ui.box.style.borderWidth = "2px";
	stageStyle.setProperty("--lc-box-color", (setting?.color || "red").toString());
	// Keep link highlights at the default red from SHADOW_STYLES; reserved for future option support.
	stageStyle.removeProperty("--lc-link-highlight-color");

	if (
		(setting?.color && typeof setting.color === "string")
		&& (setting?.options && Object.hasOwn(setting.options, "samebgcolorasbox") && typeof setting.options.samebgcolorasbox === "boolean")
	) {
		if (setting.options.samebgcolorasbox === true) {
			stageStyle.setProperty("--lc-counter-color", "white");
			stageStyle.setProperty("--lc-counter-border-color", "white");
			stageStyle.setProperty("--lc-counter-bg-color", setting.color.toString());
		} else {
			stageStyle.setProperty("--lc-counter-color", "black");
			stageStyle.setProperty("--lc-counter-border-color", "transparent");
			stageStyle.setProperty("--lc-counter-bg-color", "transparent");
		}
	} else {
		stageStyle.removeProperty("--lc-counter-color");
		stageStyle.removeProperty("--lc-counter-border-color");
		stageStyle.removeProperty("--lc-counter-bg-color");
	}

	const size = setting?.options?.fontsizeofcounter;
	if (typeof size === "number" && (COUNTER_FONT_SIZE_MIN <= size && size <= COUNTER_FONT_SIZE_MAX)) {
		stageStyle.setProperty("--lc-counter-size", `${size}px`);
	} else {
		stageStyle.removeProperty("--lc-counter-size");
		if (size !== undefined) {
			console.warn(`Invalid fontsizeofcounter value (expected number between ${COUNTER_FONT_SIZE_MIN} and ${COUNTER_FONT_SIZE_MAX}):`, size);
		}
	}

	const weight = setting?.options?.fontweightofcounter;
	if (typeof weight === "number" && (COUNTER_FONT_WEIGHT_MIN <= weight && weight <= COUNTER_FONT_WEIGHT_MAX)) {
		stageStyle.setProperty("--lc-counter-weight", weight.toString());
	} else {
		stageStyle.removeProperty("--lc-counter-weight");
		if (weight !== undefined) {
			console.warn(`Invalid fontweightofcounter value (expected number between ${COUNTER_FONT_WEIGHT_MIN} and ${COUNTER_FONT_WEIGHT_MAX}):`, weight);
		}
	}
}
