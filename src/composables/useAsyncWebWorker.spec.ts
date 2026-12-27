import { beforeEach, describe, expect, it, vi } from "vitest";
import FakeWorker from "../../tests/unit/FakeWorker";
import useAsyncWebWorker from "./useAsyncWebWorker";

const useFakeWorker = () => useAsyncWebWorker<number, number>(() => new FakeWorker() as unknown as Worker);

describe("useAsyncWebWorker", () => {
    beforeEach(() => {
        FakeWorker.started.length = 0;
    });

    it("gives the answer of the worker, and stops the worker", async () => {
        const answer = useFakeWorker().post(2);
        const [worker] = FakeWorker.started;
        expect(worker.received).toBe(2);

        worker.answer(4);

        await expect(answer).resolves.toBe(4);
        expect(worker.isStopped).toBe(true);
    });

    it("rejects when the worker fails", async () => {
        vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
        const answer = useFakeWorker().post(2);

        FakeWorker.started[0].fail("Request failed: 500");

        await expect(answer).rejects.toBe("Request failed: 500");
        expect(FakeWorker.started[0].isStopped).toBe(true);
    });

    it("stops the worker of the last post", async () => {
        const { post, stop } = useFakeWorker();
        const answers = [post(1), post(2)];
        const [first, second] = FakeWorker.started;

        stop();

        expect([first.isStopped, second.isStopped]).toEqual([false, true]);
        await expect(answers[1]).rejects.toBe("The worker is stopped");
        first.answer(3);
        await expect(answers[0]).resolves.toBe(3);
    });

    it("has nothing to stop before the first post", () => {
        expect(useFakeWorker().stop).not.toThrow();
    });
});
