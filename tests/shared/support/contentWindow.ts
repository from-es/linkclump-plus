/**
 * Helpers for tests of the content script, which keeps its state on `window`.
 *
 * @file
 * @see {@link tests/shared/support/setup.ts} - Shared mocks
 */

import { OS_WIN } from "@/assets/js/constants/os";
import { MOUSE_BUTTON_NONE } from "@/assets/js/constants/mouseButton";
import { CUSTOM_TAG_LINKCLUMP } from "@/assets/js/constants/ui";

import type { SelectionBoxElement, SelectionUI } from "@/entrypoints/content/dom/selectionBox";
import type { IntentionalAnyForValidation } from "../types";

/**
 * Creates a detached-ready or mounted `SelectionUI` structure mirroring `ensureSelectionUI()`
 * for unit tests that mock `getSelectionUI()`.
 *
 * @returns {SelectionUI} The created SelectionUI handles.
 */
export function createTestSelectionUI(): SelectionUI {
	const host = document.createElement(CUSTOM_TAG_LINKCLUMP);
	const root = host.attachShadow({ mode: "closed" });
	const stage = document.createElement("div");
	stage.className = "selection-stage";
	stage.setAttribute("popover", "manual");

	const box: SelectionBoxElement = Object.assign(document.createElement("span"), {
		className: "selection-box",
		x: 0,
		y: 0,
		x1: 0,
		x2: 0,
		y1: 0,
		y2: 0
	});
	const countLabel = document.createElement("span");
	countLabel.className = "count-label";

	stage.appendChild(box);
	stage.appendChild(countLabel);
	root.appendChild(stage);
	document.body.append(host);

	return { host, root, stage, box, countLabel };
}

/**
 * Resets every `window.*` global used by the content script to a neutral "idle" state:
 * no selection, no keys, no timers, empty settings, and a fresh SelectionUI in the DOM
 * for tests that mock `selectionBox` handles.
 *
 * @returns {SelectionUI} The created SelectionUI handles.
 */
export function resetContentWindow(): SelectionUI {
	document.body.innerHTML = "";
	document.body.style.userSelect = "";

	window.os = OS_WIN;
	window.settings = {} as IntentionalAnyForValidation;
	window.setting = 0;
	window.key_pressed = 0;
	window.mouse_button = MOUSE_BUTTON_NONE;
	window.pointer_type = null;
	window.stop_menu = false;
	window.touch_active = false;
	window.box_on = false;
	window.smart_select = false;
	window.scroll_bug_ignore = false;
	window.mouse_x = 0;
	window.mouse_y = 0;
	window.timer = 0;
	window.scroll_id = 0;
	window.links = [];

	return createTestSelectionUI();
}
