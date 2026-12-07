import {
	COUNTER_FONT_SIZE_DEFAULT,
	COUNTER_FONT_WEIGHT_DEFAULT
} from "@/assets/js/constants/ui";

/**
 * CSS styles injected into the closed Shadow DOM of the `<linkclump-plus>` container.
 * Provides host element protection (`:host { all: initial !important; ... }`), CSS custom
 * property definitions, and class-based styling for `.selection-stage`, `.selection-box`,
 * `.count-label`, and `.link-highlight`.
 *
 * The default values of `--lc-counter-size` and `--lc-counter-weight` are sourced directly
 * from `COUNTER_FONT_SIZE_DEFAULT` / `COUNTER_FONT_WEIGHT_DEFAULT` (the same constants the
 * options page uses) so the two never drift apart.
 */
export const SHADOW_STYLES = `
/* ═══════════════════════════════════════════════════
   CSS Custom Properties
   (all: initial does not reset custom properties --*)
   ═══════════════════════════════════════════════════ */
:host {
	--lc-box-color: red;
	--lc-link-highlight-color: red;
	--lc-counter-size: ${COUNTER_FONT_SIZE_DEFAULT}px;
	--lc-counter-weight: ${COUNTER_FONT_WEIGHT_DEFAULT};
	--lc-counter-color: black;
	--lc-counter-border-color: transparent;
	--lc-counter-bg-color: transparent;

	/* z-index scale (relative order inside Shadow DOM only) */
	--z-index-max: 4;
	--z-index-top: 3;
	--z-index-middle: 2;
	--z-index-base: 1;
}

/* ═══════════════════════════════════════════════════
   Host Element Protection
   inner context !important beats any outer page !important
   ═══════════════════════════════════════════════════ */
:host {
	all: initial !important;
	position: fixed !important;
	inset: 0 auto auto 0 !important;
	display: block !important;
	width: 0 !important;
	height: 0 !important;
	overflow: visible !important;
	pointer-events: none !important;
	touch-action: none !important;
	visibility: visible !important;
}

/* ═══════════════════════════════════════════════════
   Selection Stage (Top Layer Popover & Scroll Offset Container)
   Isolated inside Shadow DOM from external selectors (e.g. *::backdrop)
   ═══════════════════════════════════════════════════ */
.selection-stage {
	position: fixed;
	inset: 0 auto auto 0;
	display: block;
	margin: 0;
	padding: 0;
	border: none;
	background: transparent;
	width: 0;
	height: 0;
	overflow: visible;
	pointer-events: none;
	touch-action: none;
	visibility: visible;
}

.selection-stage::backdrop {
	display: none;
}

/* ═══════════════════════════════════════════════════
   Selection Box
   ═══════════════════════════════════════════════════ */
.selection-box {
	position: absolute;
	z-index: var(--z-index-base);
	margin: 0 auto;
	border: 0 dotted var(--lc-box-color);
	visibility: hidden;
	pointer-events: none;
	touch-action: none;
}

/* ═══════════════════════════════════════════════════
   Count Label
   ═══════════════════════════════════════════════════ */
.count-label {
	position: absolute;
	z-index: var(--z-index-top);
	display: inline-block;
	visibility: hidden;
	pointer-events: none;
	touch-action: none;
	user-select: none;
	top: 0;
	left: 0;

	font-size: var(--lc-counter-size);
	font-weight: var(--lc-counter-weight);
	font-family: Arial, sans-serif;
	line-height: var(--lc-counter-size);

	color: var(--lc-counter-color, black);
	background-color: var(--lc-counter-bg-color, transparent);

	padding: calc(var(--lc-counter-size) * 0.5);
	border-radius: calc(var(--lc-counter-size) * 0.5);
	border-width: calc(var(--lc-counter-size) * 0.25);
	border-style: double;
	border-color: var(--lc-counter-border-color, transparent);
}

/* Link Highlight */
.link-highlight {
	position: absolute;
	z-index: var(--z-index-base);
	margin: 0 auto;
	border: 1px solid var(--lc-link-highlight-color);
	pointer-events: none;
	touch-action: none;
}
`;
