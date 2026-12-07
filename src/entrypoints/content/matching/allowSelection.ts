import {
	OS_LINUX,
	OS_MAC,
	OS_WIN
} from "@/assets/js/constants/os";
import {
	MOUSE_BUTTON_LEFT,
	MOUSE_BUTTON_RIGHT
} from "@/assets/js/constants/mouseButton";
import {
	KEY_CODE_NONE,
	KEY_CODE_SHIFT,
	KEY_CODE_CTRL,
	KEY_CODE_ALT,
	KEY_CODE_META
} from "@/assets/js/constants/keyboard";

import type { ActionSetting } from "@/assets/js/types/Settings";

// ---------------------------------------------------------------------------
// allowSelection / findTouchSettingId
//
// Called from pointermove / pointerup / scroll / startSelection. allowSelection() is a
// pure matching function: it only decides whether the current mouse+key combination matches
// a configured Action and, if so, updates window.setting. It touches no DOM. Callers that
// need the matched Action's visual style applied call dom/applyActionStyle.ts's
// applyActionStyle() themselves (see lifecycle.ts), after ensuring the selection UI exists.
// ---------------------------------------------------------------------------

/**
 * Picks the setting that a confirmed touch hold should trigger. Touch input cannot hold
 * down modifier keys, so a "Left click" setting without a key (KEY_CODE_NONE) is
 * preferred; otherwise the first left-click setting found is used as a fallback.
 *
 * @returns {string | undefined} The matching entry's key in `window.settings`, or
 *   undefined if no left-click setting exists at all.
 */
export function findTouchSettingId(): string | undefined {
	let fallbackId: string | undefined;

	for (const i in window.settings) {
		const setting = window.settings[i];
		if (!setting || Number(setting.mouse) !== MOUSE_BUTTON_LEFT) {
			continue;
		}
		if (Number(setting.key) === KEY_CODE_NONE) {
			return i;
		}
		fallbackId ??= i;
	}

	return fallbackId;
}

/**
 * Returns the currently matched Action's settings (`window.settings[window.setting]`), or
 * undefined if no Action is matched yet or the index is out of range.
 *
 * @returns {ActionSetting | undefined}
 */
export function getMatchedSetting(): ActionSetting | undefined {
	return window.settings[window.setting];
}

/**
 * Checks whether the current mouse button + held key matches one of the configured
 * Actions, and if so, selects it (`window.setting`). Touches no DOM.
 * When called with a PointerEvent, first re-syncs `window.key_pressed` from the event's
 * own modifier flags (metaKey/ctrlKey/shiftKey/altKey), since a key held from before this
 * pointer interaction began would otherwise not be reflected in `window.key_pressed` yet.
 * A confirmed touch hold with no physical key counts as a match for whichever setting
 * findTouchSettingId() picks, even though touch can't literally hold a key down.
 *
 * @param {PointerEvent} [event] - The pointer event to re-sync modifier keys from, if any.
 * @returns {boolean} True if a matching setting was found, false otherwise.
 */
export function allowSelection(event?: PointerEvent): boolean {
	if (event) {
		if (event.metaKey && window.key_pressed === 0) {
			window.key_pressed = KEY_CODE_META;
		} else if (event.ctrlKey && window.key_pressed === 0) {
			window.key_pressed = KEY_CODE_CTRL;
		} else if (event.shiftKey && window.key_pressed === 0) {
			window.key_pressed = KEY_CODE_SHIFT;
		} else if (event.altKey && window.key_pressed === 0) {
			window.key_pressed = KEY_CODE_ALT;
		}
	}

	// Determine which setting a confirmed touch hold should trigger (once, before the loop)
	const touchSettingId = (window.pointer_type === "touch" && window.touch_active)
		? findTouchSettingId()
		: undefined;

	for (const i in window.settings) {
		const setting = window.settings[i];
		if (!setting) {
			continue;
		}

		const settingMouse = Number(setting.mouse);
		const settingKey = Number(setting.key);

		// On macOS, Ctrl + Left Click is synthesized by the OS as button: 2 (Right Click) with ctrlKey: true.
		// When the user configured Left Click + Ctrl, treat this simulated right click as a match.
		const isMacCtrlLeftClickEmulatedHere =
			window.os === OS_MAC &&
			window.mouse_button === MOUSE_BUTTON_RIGHT &&
			window.key_pressed === KEY_CODE_CTRL &&
			settingMouse === MOUSE_BUTTON_LEFT &&
			settingKey === KEY_CODE_CTRL;

		let isMouseMatch = settingMouse === window.mouse_button || isMacCtrlLeftClickEmulatedHere;
		let isKeyMatch = settingKey === window.key_pressed;

		// When touch hold is active without physical keyboard, allow the preferred left-button action
		if (touchSettingId !== undefined && i === touchSettingId) {
			isMouseMatch = true;
			isKeyMatch = true;
		}

		// need to check if key is 0 as key_pressed might not be accurate
		if (isMouseMatch && isKeyMatch) {
			window.setting = Number.parseInt(i, 10);

			return true;
		}
	}
	return false;
}

// ---------------------------------------------------------------------------
// DOM-free pure matching functions
//
// These exist solely to decide, at pointerdown time, whether the native context menu
// (window.stop_menu) should be suppressed. They never update window.setting and never
// touch box/counter styling, so they serve a different purpose from allowSelection()
// above and are not interchangeable with it.
// ---------------------------------------------------------------------------

export type OS = typeof OS_WIN | typeof OS_LINUX | typeof OS_MAC;

export interface RawPointerState {
	os: OS;
	mouseButton: number;
	ctrlKey: boolean;
	keyPressed: number;
	pointerType: string;
}

/**
 * On macOS, Ctrl + Left Click is synthesized by the OS at the button level as
 * button: 2 (Right Click), not button: 0. Do not assume button: 0 here.
 *
 * @param {RawPointerState} state - The current OS, mouse button, modifier keys, and pointer type.
 * @returns {boolean} True if this state represents an emulated Ctrl+Left-Click on macOS.
 */
export function isMacCtrlLeftClickEmulated(state: RawPointerState): boolean {
	return state.os === OS_MAC && state.mouseButton === MOUSE_BUTTON_RIGHT && state.ctrlKey;
}

/**
 * Pure, DOM-free check for whether a raw pointer state matches a given mouse+key setting,
 * accounting for macOS's Ctrl+Left-Click emulation (see isMacCtrlLeftClickEmulated).
 *
 * @param {RawPointerState} state - The current OS/mouse button/key/pointer type.
 * @param {{ mouse: number, key: number }} setting - The configured mouse button + key to compare against.
 * @returns {boolean} True if both the mouse button and key match.
 */
export function isMouseKeyMatch(state: RawPointerState, setting: { mouse: number; key: number }): boolean {
	const emulated = isMacCtrlLeftClickEmulated(state);
	const mouseMatch = setting.mouse === state.mouseButton || (emulated && setting.mouse === MOUSE_BUTTON_LEFT);
	const keyMatch = setting.key === state.keyPressed;
	return mouseMatch && keyMatch;
}

/**
 * Finds the first setting in window.settings whose mouse button + key matches the
 * given state, with no side effects. This mirrors allowSelection()'s search logic but
 * never updates window.setting or touches box/counter styling; it exists only to feed
 * computeStopMenuOnPointerDown() below at pointerdown time.
 *
 * @param {RawPointerState} state - The pointer and modifier key state to match against.
 * @returns {{ mouse: number, key: number } | null} The matched button+key pair, or null if none match.
 */
export function findMatchingMouseKeySetting(state: RawPointerState): { mouse: number; key: number } | null {
	for (const i in window.settings) {
		const setting = window.settings[i];
		if (!setting) { continue; }
		const candidate = { mouse: Number(setting.mouse), key: Number(setting.key) };
		if (isMouseKeyMatch(state, candidate)) {
			return candidate;
		}
	}
	return null;
}

/**
 * Decides, at pointerdown time, whether `window.stop_menu` should be updated and what
 * to set it to, so that the native context menu can be suppressed before it fires.
 *
 * MUST be called synchronously from the pointerdown handler itself. On macOS and Linux,
 * `contextmenu` fires in the same tick as `pointerdown` (before any `pointermove`), so
 * deciding this later - e.g. from a drag-start callback that only runs once a movement
 * threshold is crossed - would be too late to prevent the native menu from flashing.
 *
 * @param {RawPointerState} state - The current pointer and modifier state.
 * @param {{ mouse: number, key: number } | null} matchingSetting - The setting matched by findMatchingMouseKeySetting, if any.
 * @returns {boolean | null} Tri-state result:
 *   - true/false: safe to assign to window.stop_menu immediately.
 *   - null: this pointerdown should not touch stop_menu at all. This covers touch input
 *     (handled by separate touch-hold logic) and Linux, whose menu-suppression state
 *     continues to be owned by the keydown/keyup handlers rather than pointerdown.
 */
export function computeStopMenuOnPointerDown(
	state: RawPointerState,
	matchingSetting: { mouse: number; key: number } | null
): boolean | null {
	if (state.pointerType === "touch") { return null; }
	if (state.os === OS_LINUX) { return null; }
	if (state.os === OS_WIN) { return false; }
	// macOS (including the synthesized Ctrl+Left-Click case): decide right away.
	return matchingSetting !== null && isMouseKeyMatch(state, matchingSetting);
}
