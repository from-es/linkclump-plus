// ---------------------------------------------------------------------------
// Shared DOM / Overlay Helpers
// ---------------------------------------------------------------------------

const OVERLAY_SAMPLE_LINKS = [
	"https://placehold.jp/3d4070/ffffff/150x150.png",
	"https://placehold.jp/d9534f/ffffff/150x150.png"
];

/**
 * Shared CSS for the Shadow DOM overlay so its internal panel, links, and Close
 * button match the Light DOM overlays styled by css/style.css & common.css.
 */
const SHADOW_OVERLAY_CSS = `
	#inner {
		position: fixed;
		top: 0;
		left: 0;
		z-index: var(--z-index-property);

		width: 100%;
		height: 100%;
		padding: 1rem;
		box-sizing: border-box;

		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;

		background: rgba(0, 0, 0, 0.85);
		color: #fff;
		font-size: 1.15rem;
		text-align: center;

		pointer-events: none;
	}
	.overlay-panel {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		max-width: 36rem;
	}
	.overlay-title {
		margin: 0;
		font-size: 1.15rem;
		font-weight: 700;
	}
	.overlay-links {
		margin: 0;
		padding-left: 1.25rem;
		text-align: left;
		list-style: disc;
	}
	.overlay-links li {
		margin: 0.25rem 0;
	}
	.overlay-links a {
		color: #9ecbff;
		text-decoration: underline;
	}
	.overlay-links a:hover {
		color: #d2e8ff;
	}
	.overlay-close-btn {
		display: inline-block;
		padding: 0.4rem 0.8rem;
		font-size: 0.9rem;
		font-weight: 500;
		color: #fff;
		background-color: #0066cc;
		border: 1px solid #0052a3;
		border-radius: 4px;
		cursor: pointer;
		pointer-events: auto;
		box-shadow: 0 0 0.25rem 0.25rem rgba(255, 255, 255, 0.35);
	}
	.overlay-close-btn:hover {
		background-color: #004c99;
	}
`;

function getCheckedRadioValue(name, fallback) {
	const checked = document.querySelector(`input[name="${name}"]:checked`);
	return checked ? checked.value : fallback;
}

function describeElementRef(el) {
	if (!el) {
		return "(none)";
	}
	return `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}>`;
}

/**
 * Builds the unified `<section class="overlay-panel">` content shared by all four
 * overlay types (injected Light DOM overlay, Shadow DOM overlay, <dialog>, and popover).
 *
 * @param {string} titleText
 * @param {() => void} onClose
 * @returns {HTMLElement}
 */
function createOverlayPanel(titleText, onClose) {
	const panel = document.createElement("section");
	panel.className = "overlay-panel";

	const title = document.createElement("p");
	title.className = "overlay-title";
	title.textContent = titleText;
	panel.appendChild(title);

	const list = document.createElement("ul");
	list.className = "overlay-links";
	OVERLAY_SAMPLE_LINKS.forEach((url, index) => {
		const item = document.createElement("li");
		const anchor = document.createElement("a");
		anchor.href = url;
		anchor.target = "_blank";
		anchor.rel = "noopener";
		anchor.textContent = `${String(index + 1).padStart(2, "0")}: ${url}`;
		item.appendChild(anchor);
		list.appendChild(item);
	});
	panel.appendChild(list);

	const closeBtn = document.createElement("button");
	closeBtn.type = "button";
	closeBtn.className = "action-btn overlay-close-btn";
	closeBtn.textContent = "Close";
	closeBtn.addEventListener("click", onClose);
	panel.appendChild(closeBtn);

	return panel;
}

// ---------------------------------------------------------------------------
// Dynamic Light DOM Overlay (with optional continuous re-injection)
// ---------------------------------------------------------------------------

const targetLinkList = document.getElementById("target-link-list");
const injectBtn = document.getElementById("injectOverlayBtn");
const removeBtn = document.getElementById("removeOverlayBtn");
const continuousReinjectCheckbox = document.getElementById("continuousReinject");
const statusEl = document.getElementById("overlay-status");
const placementEl = document.getElementById("overlay-placement");

let overlayEl = null;
let reinjectTimerId = null;

function stopContinuousReinject() {
	if (reinjectTimerId) {
		clearInterval(reinjectTimerId);
		reinjectTimerId = null;
		continuousReinjectCheckbox.checked = false;
	}
}

function removeOverlay() {
	overlayEl?.remove();
	overlayEl = null;
	placementEl.textContent = "(no overlay currently present)";
}

function closeOverlayFromPanel() {
	removeOverlay();
	stopContinuousReinject();
	statusEl.textContent = "Overlay removed.";
}

/**
 * Creates a brand-new overlay element. Deliberately NOT reused across injections - a fresh
 * element each time mirrors how a real competing extension replaces
 * its own previous render rather than mutating it in place.
 */
function createOverlayElement(zIndexValue) {
	const el = document.createElement("div");
	el.className = "injected-overlay";
	el.style.zIndex = zIndexValue;
	el.appendChild(createOverlayPanel(`Injected overlay (z-index: ${zIndexValue})`, closeOverlayFromPanel));
	return el;
}

function updatePlacementReadout(el) {
	placementEl.textContent =
		`parent: ${describeElementRef(el.parentElement)}, ` +
		`previous sibling: ${describeElementRef(el.previousElementSibling)}, ` +
		`next sibling: ${describeElementRef(el.nextElementSibling)}`;
}

/**
 * Removes any existing overlay and inserts a fresh one at the currently selected insertion
 * point and z-index.
 */
function injectOverlay() {
	removeOverlay();

	const point = getCheckedRadioValue("insertion-point", "after-target");
	const zIndexValue = getCheckedRadioValue("z-index-value", "1");
	const el = createOverlayElement(zIndexValue);

	if (point === "after-body") {
		document.body.insertAdjacentElement("afterend", el);
		statusEl.textContent = `Injected as a child of <html>, immediately after <body> (z-index: ${zIndexValue}).`;
	} else {
		targetLinkList.insertAdjacentElement("afterend", el);
		statusEl.textContent = `Injected inside <section class="case-card">, immediately after #target-link-list (z-index: ${zIndexValue}).`;
	}

	overlayEl = el;
	updatePlacementReadout(el);
}

injectBtn.addEventListener("click", injectOverlay);
removeBtn.addEventListener("click", closeOverlayFromPanel);

continuousReinjectCheckbox.addEventListener("change", () => {
	if (continuousReinjectCheckbox.checked) {
		injectOverlay();
		reinjectTimerId = setInterval(injectOverlay, 1000);
	} else {
		stopContinuousReinject();
	}
});

// ---------------------------------------------------------------------------
// Shadow DOM host with internal links (reproduces a competing extension's
// overlay structure: appended as the last child of <body>, open Shadow DOM,
// internal position: fixed element driven by a CSS custom property z-index,
// containing its own <a> links).
// ---------------------------------------------------------------------------

const injectShadowLinkOverlayBtn = document.getElementById("injectShadowLinkOverlayBtn");
const removeShadowLinkOverlayBtn = document.getElementById("removeShadowLinkOverlayBtn");
const shadowLinkOverlayStatusEl = document.getElementById("shadow-link-overlay-status");
const shadowLinkOverlayDetectionEl = document.getElementById("shadow-link-overlay-detection");

let shadowLinkOverlayHostEl = null;

function removeShadowLinkOverlay() {
	shadowLinkOverlayHostEl?.remove();
	shadowLinkOverlayHostEl = null;
	shadowLinkOverlayStatusEl.textContent = "No Shadow DOM overlay injected yet.";
	shadowLinkOverlayDetectionEl.textContent = "(inject the overlay to run the detection check)";
}

/**
 * Builds a host element that structurally mirrors a competing extension's
 * Shadow DOM overlay: an open Shadow DOM whose internal element is
 * position: fixed (full-viewport overlay) with a CSS-custom-property z-index
 * (--z-index-property), and which contains its own <a> links.
 *
 * @param {string} zIndexValue
 * @returns {HTMLElement}
 */
function createShadowLinkOverlayHost(zIndexValue) {
	const host = document.createElement("div");
	const shadow = host.attachShadow({ mode: "open" });

	const style = document.createElement("style");
	style.textContent = SHADOW_OVERLAY_CSS;
	shadow.appendChild(style);

	const inner = document.createElement("div");
	inner.id = "inner";
	inner.style.setProperty("--z-index-property", zIndexValue);
	inner.appendChild(createOverlayPanel(`Injected Shadow DOM overlay (z-index: ${zIndexValue})`, removeShadowLinkOverlay));
	shadow.appendChild(inner);

	return host;
}

function injectShadowLinkOverlay() {
	removeShadowLinkOverlay();

	const zIndexValue = getCheckedRadioValue("shadow-link-overlay-z-index", "1");
	const host = createShadowLinkOverlayHost(zIndexValue);

	document.body.appendChild(host);
	shadowLinkOverlayHostEl = host;

	shadowLinkOverlayStatusEl.textContent =
		`Injected as the last child of <body> (z-index: ${zIndexValue}). ` +
		`parent: ${describeElementRef(host.parentElement)}, next sibling: ${describeElementRef(host.nextElementSibling)}`;

	const linksVisibleToDocument = document.links.length;
	const linksInsideShadowRoot = host.shadowRoot.querySelectorAll("a").length;
	shadowLinkOverlayDetectionEl.textContent =
		`document.links sees ${linksVisibleToDocument} link(s) in the main document ` +
		`(does NOT include the ${linksInsideShadowRoot} link(s) actually inside this overlay's Shadow DOM). ` +
		"Confirm with your own drag-select whether Linkclump Plus can select the Shadow-internal links below.";
}

injectShadowLinkOverlayBtn.addEventListener("click", injectShadowLinkOverlay);
removeShadowLinkOverlayBtn.addEventListener("click", removeShadowLinkOverlay);

// ---------------------------------------------------------------------------
// Competing Top Layer elements (<dialog> via showModal() & popover="manual")
// ---------------------------------------------------------------------------

/**
 * Wires open, delayed-open, and close controls for a competing Top Layer element.
 */
function setupDelayedTopLayerControl(config) {
	const openBtn = document.getElementById(config.openBtnId);
	const openDelayedBtn = document.getElementById(config.delayedBtnId);
	const closeBtn = document.getElementById(config.closeBtnId);
	const delayInput = document.getElementById(config.delayInputId);
	const statusEl = document.getElementById(config.statusElId);

	let element = null;
	let delayTimerId = null;

	function close() {
		if (delayTimerId) {
			clearTimeout(delayTimerId);
			delayTimerId = null;
		}
		if (element && config.isOpen(element)) {
			config.closeElement(element);
		}
		statusEl.textContent = `${config.label} closed (or was never opened).`;
	}

	function ensureElement() {
		if (!element) {
			element = config.createElement(close, () => {
				statusEl.textContent = `${config.label} closed.`;
			});
			document.body.appendChild(element);
		}
		return element;
	}

	function open() {
		const el = ensureElement();
		try {
			config.openElement(el);
			statusEl.textContent = config.openedMessage;
		} catch (error) {
			statusEl.textContent = `${config.openMethodName}() failed: ${error.name}: ${error.message}`;
		}
	}

	openBtn.addEventListener("click", open);

	openDelayedBtn.addEventListener("click", () => {
		const parsedDelay = Number.parseInt(delayInput.value, 10);
		const delayMs = Number.isNaN(parsedDelay) || parsedDelay < 0 ? 2000 : parsedDelay;
		statusEl.textContent = `Opening in ${delayMs}ms - start a drag-select now to test what happens if this ${config.label.toLowerCase()} opens mid-drag.`;
		if (delayTimerId) {
			clearTimeout(delayTimerId);
		}
		delayTimerId = setTimeout(open, delayMs);
	});

	closeBtn.addEventListener("click", close);
}

setupDelayedTopLayerControl({
	openBtnId: "openCompetingDialogBtn",
	delayedBtnId: "openCompetingDialogDelayedBtn",
	closeBtnId: "closeCompetingDialogBtn",
	delayInputId: "competingDialogDelay",
	statusElId: "competing-dialog-status",
	label: "Dialog",
	openMethodName: "showModal",
	openedMessage:
		"Dialog opened via showModal(). The rest of the page is now inert - try drag-selecting; " +
		"it should not respond at all while the dialog is open.",
	createElement(onCloseClick, onNativeClose) {
		const dialog = document.createElement("dialog");
		dialog.className = "competing-dialog";
		dialog.appendChild(createOverlayPanel("Competing modal <dialog> (shown via showModal())", onCloseClick));
		dialog.addEventListener("close", onNativeClose);
		return dialog;
	},
	openElement: (dialog) => dialog.showModal(),
	isOpen: (dialog) => dialog.open,
	closeElement: (dialog) => dialog.close()
});

setupDelayedTopLayerControl({
	openBtnId: "openCompetingPopoverBtn",
	delayedBtnId: "openCompetingPopoverDelayedBtn",
	closeBtnId: "closeCompetingPopoverBtn",
	delayInputId: "competingPopoverDelay",
	statusElId: "competing-popover-status",
	label: "Popover",
	openMethodName: "showPopover",
	openedMessage:
		"Popover opened via showPopover(). If this was shown after Linkclump Plus's own " +
		"selection box, it is expected to cover it (documented known limitation).",
	createElement(onCloseClick) {
		const el = document.createElement("div");
		el.className = "competing-popover";
		el.setAttribute("popover", "manual");
		el.appendChild(createOverlayPanel("Competing popover element (shown via showPopover())", onCloseClick));
		return el;
	},
	openElement: (el) => el.showPopover(),
	isOpen: (el) => el.matches(":popover-open"),
	closeElement: (el) => el.hidePopover()
});

// ---------------------------------------------------------------------------
// CSS & ::backdrop Interference (Shadow DOM & Host Isolation)
// ---------------------------------------------------------------------------

const cssInterferenceBorderCheckbox = document.getElementById("cssInterferenceBorder");
const cssInterferenceHostCheckbox = document.getElementById("cssInterferenceHost");
const cssInterferenceBackdropCheckbox = document.getElementById("cssInterferenceBackdrop");
const cssInterferenceStatusEl = document.getElementById("css-interference-status");

let cssInterferenceStyleEl = null;

function updateCssInterference() {
	const rules = [];
	const activeLabels = [];

	if (cssInterferenceBorderCheckbox.checked) {
		rules.push("* { border-color: #fff !important; }");
		activeLabels.push("border-color");
	}
	if (cssInterferenceHostCheckbox.checked) {
		rules.push(
			"linkclump-plus { " +
			"opacity: 0 !important; " +
			"contain: paint !important; " +
			"visibility: hidden !important; " +
			"pointer-events: auto !important; " +
			"position: static !important; " +
			"writing-mode: vertical-rl !important; " +
			"}"
		);
		activeLabels.push("host !important");
	}
	if (cssInterferenceBackdropCheckbox.checked) {
		rules.push(
			"*::backdrop { " +
			"background: rgba(255, 0, 0, 0.5) !important; " +
			"display: block !important; " +
			"pointer-events: auto !important; " +
			"}"
		);
		activeLabels.push("*::backdrop !important");
	}

	if (rules.length === 0) {
		cssInterferenceStyleEl?.remove();
		cssInterferenceStyleEl = null;
		cssInterferenceStatusEl.textContent = "No CSS interference rules active.";
		return;
	}

	if (!cssInterferenceStyleEl) {
		cssInterferenceStyleEl = document.createElement("style");
		document.head.appendChild(cssInterferenceStyleEl);
	}
	cssInterferenceStyleEl.textContent = rules.join("\n");
	cssInterferenceStatusEl.textContent = `Active CSS interference rule(s): ${activeLabels.join(", ")}. Drag-select the Target Link List below to verify isolation.`;
}

cssInterferenceBorderCheckbox.addEventListener("change", updateCssInterference);
cssInterferenceHostCheckbox.addEventListener("change", updateCssInterference);
cssInterferenceBackdropCheckbox.addEventListener("change", updateCssInterference);
