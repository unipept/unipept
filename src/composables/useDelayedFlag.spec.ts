import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import useDelayedFlag from "./useDelayedFlag";

describe("useDelayedFlag", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("becomes true when the source has been true for the delay", async () => {
        const source = ref(false);
        const flag = useDelayedFlag(source, 250);

        source.value = true;
        await nextTick();
        vi.advanceTimersByTime(249);
        expect(flag.value).toBe(false);
        vi.advanceTimersByTime(1);
        expect(flag.value).toBe(true);
    });

    it("stays false when the source is true for a shorter time", async () => {
        const source = ref(true);
        const flag = useDelayedFlag(source, 250);

        vi.advanceTimersByTime(200);
        source.value = false;
        await nextTick();
        vi.advanceTimersByTime(1000);
        expect(flag.value).toBe(false);
    });

    it("becomes false at once when the source does", async () => {
        const source = ref(true);
        const flag = useDelayedFlag(source, 250);
        vi.advanceTimersByTime(250);
        expect(flag.value).toBe(true);

        source.value = false;
        await nextTick();
        expect(flag.value).toBe(false);
    });

    it("starts the delay again for each true state of the source", async () => {
        const source = ref(true);
        const flag = useDelayedFlag(source, 250);
        vi.advanceTimersByTime(200);
        source.value = false;
        await nextTick();
        source.value = true;
        await nextTick();

        vi.advanceTimersByTime(200);
        expect(flag.value).toBe(false);
        vi.advanceTimersByTime(50);
        expect(flag.value).toBe(true);
    });

    it("stops its timer when its scope ends", () => {
        const scope = effectScope();
        const flag = scope.run(() => useDelayedFlag(ref(true), 250))!;

        scope.stop();
        vi.advanceTimersByTime(1000);
        expect(flag.value).toBe(false);
    });
});
