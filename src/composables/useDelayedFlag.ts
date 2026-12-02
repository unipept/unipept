import { onScopeDispose, ref, type Ref, watch, type WatchSource } from "vue";

/**
 * A flag that follows the source, but becomes true only when the source has been true for the delay. It becomes false
 * at once when the source does. A short true state of the source does not show.
 *
 * @param delay The time in milliseconds.
 */
export default function useDelayedFlag(source: WatchSource<boolean>, delay: number): Readonly<Ref<boolean>> {
    const flag = ref(false);
    let timer: ReturnType<typeof setTimeout> | undefined;

    const stop = () => {
        clearTimeout(timer);
        timer = undefined;
    };

    watch(source, value => {
        stop();
        if (!value) {
            flag.value = false;
        } else if (!flag.value) {
            timer = setTimeout(() => flag.value = true, delay);
        }
    }, { immediate: true });

    onScopeDispose(stop);

    return flag;
}
