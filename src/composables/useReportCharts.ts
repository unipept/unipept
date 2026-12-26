/** The actions of a chart, which the buttons in the header of its card call. */
export interface ChartActions {
    reset(): void;
}

/** A visualisation that can fill the screen. */
export interface FullscreenActions {
    toggle(): void;
}

export const TREE_HINT = "Scroll to zoom and drag to move the tree. Click a node to open or close it. Right-click a node to "
    + "make it the root.";
