const COLORS = 16;

/** The colours of the categories of a visualisation, in order, from the tokens --docs-data-1 to --docs-data-16. */
export default function useDataColors(): string[] {
    const tokens = getComputedStyle(document.documentElement);
    return Array.from({ length: COLORS }, (_, index) => tokens.getPropertyValue(`--docs-data-${index + 1}`).trim());
}
