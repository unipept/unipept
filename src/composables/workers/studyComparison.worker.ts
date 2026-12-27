import { compareStudy } from "@/logic/processors/study/StudyComparison";

self.onunhandledrejection = (event) => {
    // This will propagate to the main thread's `onerror` handler
    throw event.reason;
};

self.onmessage = (event) => {
    self.postMessage(compareStudy(event.data));
};
