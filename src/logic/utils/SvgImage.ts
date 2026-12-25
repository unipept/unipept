/**
 * A data URL of an SVG document, as UTF-8, so that any character of the image, such as the "…" of a cut label or a
 * letter outside Latin-1, stays as it is.
 */
export function svgDataUrl(svg: string): string {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
