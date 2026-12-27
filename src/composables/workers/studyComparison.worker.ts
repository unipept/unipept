import { compareStudy } from "@/logic/processors/study/StudyComparison";

self.onunhandledrejection = (event) => {
    // This will propagate to the main thread's `onerror` handler
    throw event.reason;
};

self.onmessage = async (event) => {
    self.postMessage(compareStudy(event.data));
};
