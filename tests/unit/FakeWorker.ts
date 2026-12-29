/** A web worker that does nothing until the test gives an answer. */
export default class FakeWorker {
    /** All workers since the last reset. */
    static readonly started: FakeWorker[] = [];

    onmessage: ((event: { data: unknown }) => void) | null = null;
    onerror?: (error: { message: string }) => void;
    /** What the worker received. */
    received: unknown;
    isStopped = false;

    constructor() {
        FakeWorker.started.push(this);
    }

    postMessage(data: unknown) {
        this.received = structuredClone(data);
    }

    terminate() {
        this.isStopped = true;
    }

    answer(data: unknown) {
        this.onmessage!({ data });
    }

    fail(message: string) {
        this.onerror!({ message });
    }
}
