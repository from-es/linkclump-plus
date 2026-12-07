import {
	blur,
	keydown,
	keyup
} from "../keyboard/keyState";
import {
	contextmenu,
	pointerdown,
	touchmove
} from "../pointer/pointerEvents";
import { stop } from "../selection/lifecycle";
import { isBlockedUrl } from "./blocklist";

import type { ContentScriptContext } from "wxt/utils/content-script-context";
import type { Settings } from "@/assets/js/types/Settings";

/**
 * Content script context provided by WXT to detect extension reload and invalidation.
 */
let contentContext: ContentScriptContext | null = null;

/**
 * Aborts the listeners registered by enableContentScript() all at once. Null while the content script is
 * turned off for this frame (blocked URL, or settings not loaded yet).
 */
let listenerController: AbortController | null = null;

/**
 * Initializes the content script context to watch for extension reload/invalidation.
 *
 * @param {ContentScriptContext} ctx - Content script context provided by WXT.
 * @returns {void}
 */
export function initContentScriptContext(ctx: ContentScriptContext): void {
	contentContext = ctx;
	ctx.onInvalidated(() => {
		disableContentScript();
	});
}

/**
 * Wraps an event listener with a check for context invalidation. If the extension
 * context is invalidated, the listener drops the event.
 *
 * @template {Event} E
 * @param {(event: E) => void} listener - Event listener to wrap.
 * @returns {(event: E) => void} Guarded listener.
 */
function guarded<E extends Event>(listener: (event: E) => void): (event: E) => void {
	return (event: E): void => {
		if (contentContext?.isInvalid) {
			return;
		}
		listener(event);
	};
}

/**
 * Applies the settings received from the background script (on page load and whenever the
 * settings are updated): stores the actions, then turns this content script on or off for
 * this frame depending on whether the URL of the frame matches the blocklist. Calling it
 * again with changed settings therefore takes effect without reloading the page.
 *
 * @param {Pick<Settings, "actions" | "blocked">} settings - Settings received from the background.
 * @returns {void}
 */
export function applySettings(settings: Pick<Settings, "actions" | "blocked">): void {
	window.settings = settings.actions;

	if (isBlockedUrl(settings.blocked ?? [], window.location.href)) {
		disableContentScript();
	} else {
		enableContentScript();
	}
}

/**
 * Turns the content script on for this frame: registers the always-on event listeners only.
 * No DOM is created here - the selection UI is created lazily by ensureSelectionUI() (see
 * dom/selectionBox.ts) only once a matching mouse+key combination is actually used, and torn
 * down again as soon as that selection attempt ends (see lifecycle.ts's stop()). Does nothing
 * if already enabled.
 *
 * @returns {void}
 */
function enableContentScript(): void {
	if (listenerController !== null) {
		return;
	}

	listenerController = new AbortController();
	const { signal } = listenerController;

	// add event listeners (all of them are removed at once through the signal in disableContentScript())
	window.addEventListener("pointerdown", guarded(pointerdown), { capture: true, signal });
	window.addEventListener("keydown", guarded(keydown), { capture: true, signal });
	window.addEventListener("keyup", guarded(keyup), { capture: true, signal });
	window.addEventListener("blur", guarded(blur), { capture: true, signal });
	window.addEventListener("contextmenu", guarded(contextmenu), { capture: true, signal });
	// non-passive: required to cancel native panning once the touch hold is confirmed
	window.addEventListener("touchmove", guarded(touchmove), { capture: true, passive: false, signal });
}

/**
 * Turns the content script off for this frame: removes the always-on event listeners and ends
 * any selection in progress. stop() (see lifecycle.ts) unconditionally tears down the selection
 * UI if it exists. Does nothing if already disabled.
 *
 * @returns {void}
 */
function disableContentScript(): void {
	if (listenerController === null) {
		return;
	}

	listenerController.abort();
	listenerController = null;

	stop();
	window.key_pressed = 0;
	window.stop_menu = false;
}
