const COLORS = 16;

/** The colours of the categories of a visualisation, in order, from the tokens --ui-data-1 to --ui-data-16. */
export default function useDataColors(): string[] {
    const tokens = getComputedStyle(document.documentElement);
    return Array.from({ length: COLORS }, (_, index) => tokens.getPropertyValue(`--ui-data-${index + 1}`).trim());
}
