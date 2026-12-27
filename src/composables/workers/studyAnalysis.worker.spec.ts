import { afterEach, expect, it, vi } from "vitest";
import { analyseStudy } from "@/logic/processors/study/StudyAnalysis";

vi.mock("@/logic/processors/study/StudyAnalysis", () => ({ analyseStudy: vi.fn() }));

afterEach(() => vi.unstubAllGlobals());

it("posts how far the analysis is, and then the study", async () => {
    const scope: { onmessage?: (event: { data: unknown }) => Promise<void>, postMessage: ReturnType<typeof vi.fn> } =
        { postMessage: vi.fn() };
    vi.stubGlobal("self", scope);
    await import("./studyAnalysis.worker");
    vi.mocked(analyseStudy).mockImplementation(async (_, onProgress) => {
        onProgress!({ step: "calculation", number: 4, steps: 4 });
        return "study" as never;
    });

    await scope.onmessage!({ data: "input" });

    expect(vi.mocked(analyseStudy).mock.calls[0][0]).toBe("input");
    expect(scope.postMessage.mock.calls).toEqual([
        [{ progress: { step: "calculation", number: 4, steps: 4 } }], ["study"]
    ]);
});
