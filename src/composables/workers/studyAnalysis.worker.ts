import { analyseStudy } from "@/logic/processors/study/StudyAnalysis";

self.onunhandledrejection = (event) => {
    // This will propagate to the main thread's `onerror` handler
    throw event.reason;
};

self.onmessage = async (event) => {
    self.postMessage(await analyseStudy(event.data, progress => self.postMessage({ progress })));
};
