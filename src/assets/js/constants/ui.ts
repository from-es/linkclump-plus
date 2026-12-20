/**
 * UI display constants: element dimensions, font specifications, and threshold values.
 */
export const CUSTOM_TAG_LINKCLUMP = "linkclump-plus" as const;

/**
 * Shared default counter font size used by both `entrypoints/options/options.ts`
 * and `content/dom/shadowStyles.ts` (`--lc-counter-size`). Keep both in sync.
 */
export const COUNTER_FONT_SIZE_DEFAULT = 16 as const;
export const COUNTER_FONT_SIZE_MIN = 8 as const;
export const COUNTER_FONT_SIZE_MAX = 64 as const;

/**
 * Shared default counter font weight used by both `entrypoints/options/options.ts`
 * and `content/dom/shadowStyles.ts` (`--lc-counter-weight`). Keep both in sync.
 */
export const COUNTER_FONT_WEIGHT_DEFAULT = 400 as const;
export const COUNTER_FONT_WEIGHT_MIN = 1 as const;
export const COUNTER_FONT_WEIGHT_MAX = 1000 as const;

export const DRAG_THRESHOLD_MIN_PX = 8 as const;             // Minimum pixel delta to initiate box drag detection
export const OPTIONS_TOOLTIP_LEFT_OFFSET_PX = 500 as const;  // Horizontal tooltip offset on options page
