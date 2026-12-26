import { parseColumnFile } from "@/logic/parsers/ColumnFileParser";

self.onunhandledrejection = (event) => {
    // This will propagate to the main thread's `onerror` handler
    throw event.reason;
};

self.onmessage = async (event) => {
    self.postMessage(await parseColumnFile(event.data));
}
