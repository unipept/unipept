import {ref} from "vue";

export default function useAsync<T>() {
    const isExecuting = ref<boolean>(false);
    const asyncCount = ref(0);

    const performIfLast = async (
        asyncResult: () => Promise<T>,
        mutation: (result: T) => void
    ): Promise<void> => {
        isExecuting.value = true;
        asyncCount.value++;
        const count = asyncCount.value;

        let result: T;
        try {
            result = await asyncResult();
        } catch (error) {
            if (count !== asyncCount.value) {
                return;
            }
            isExecuting.value = false;
            throw error;
        }

        if (count === asyncCount.value) {
            mutation(result);
            isExecuting.value = false;
        }
    }

    /** Forgets the work that is still under way: its result or error does not count anymore. */
    const forget = () => {
        asyncCount.value++;
        isExecuting.value = false;
    }

    return {
        isExecuting,
        performIfLast,
        forget,
    };
}
