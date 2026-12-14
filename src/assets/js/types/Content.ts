export type LinkElement = HTMLAnchorElement | HTMLAreaElement;

/**
 * Extended DOM element representing a link with Linkclump bounding coordinates and state.
 */
export type LinkItem = LinkElement & {
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	height: number;
	width: number;
	box: HTMLElement | null;
	important: boolean;
	/** One rectangle per line for a link wrapped over several lines, otherwise null or not set. */
	lines?: Pick<LinkItem, "x1" | "y1" | "x2" | "y2" | "width" | "height">[] | null;
};
