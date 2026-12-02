/**
 * The colours of the categories of a visualisation, as in the tokens --docs-data-1 to --docs-data-16 of
 * docs-tokens.css.
 */
export const DATA_COLORS = [
    "#1f77b4",
    "#ff7f0e",
    "#2ca02c",
    "#d62728",
    "#9467bd",
    "#8c564b",
    "#e377c2",
    "#bcbd22",
    "#17becf",
    "#393b79",
    "#6b6ecf",
    "#637939",
    "#b5cf6b",
    "#8c6d31",
    "#e7ba52",
    "#843c39"
];

/** The value of a custom property of the document, or an empty text without a document. */
const readRoot = (name: string) =>
    typeof document === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue(name);

/**
 * The colours of the categories of a visualisation, in order, from the tokens of the page. A token that is not set
 * gives the colour of DATA_COLORS.
 *
 * @param read Reads a custom property, such as "--docs-data-1".
 */
export default function useDataColors(read: (name: string) => string = readRoot): string[] {
    return DATA_COLORS.map((fallback, index) => read(`--docs-data-${index + 1}`).trim() || fallback);
}
