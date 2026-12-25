/** Fullscreen as a browser has it, which happy-dom does not have. Gives the function that takes it away again. */
export default function fakeFullscreen(): () => void {
    let element: Element | null = null;
    const change = (next: Element | null) => {
        element = next;
        document.dispatchEvent(new Event("fullscreenchange"));
    };
    const define = (target: object, name: string, descriptor: PropertyDescriptor) =>
        Object.defineProperty(target, name, { configurable: true, ...descriptor });
    define(document, "fullScreen", { get: () => element !== null });
    define(document, "fullscreenElement", { get: () => element });
    define(document, "exitFullscreen", { value: async () => change(null) });
    define(HTMLElement.prototype, "requestFullscreen", { value: async function (this: Element) { change(this); } });
    return () => {
        for (const name of ["fullScreen", "fullscreenElement", "exitFullscreen"]) {
            delete (document as unknown as Record<string, unknown>)[name];
        }
        delete (HTMLElement.prototype as unknown as Record<string, unknown>).requestFullscreen;
    };
}
