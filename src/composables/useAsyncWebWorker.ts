export default function useAsyncWebWorker<In, Out>(workerFunction: () => Worker) {
    let stopLast: (() => void) | undefined;

    const post = async (data: In): Promise<Out> => {
        const worker = workerFunction();

        return await new Promise((resolve, reject) => {
            const end = () => {
                worker.terminate();
                // This function keeps the data in memory
                if (stopLast === stopThis) {
                    stopLast = undefined;
                }
            };
            const stopThis = () => {
                end();
                reject("The worker is stopped");
            };
            stopLast = stopThis;

            worker.onmessage = (event) => {
                end();
                resolve(event.data);
            };

            worker.onerror = (error) => {
                console.error(error);
                end();
                reject(error.message);
            };

            worker.postMessage(data);
        });
    };

    /** Stops the worker of the last post, which then rejects. Does nothing when that worker is ready. */
    const stop = () => stopLast?.();

    return {
        post,
        stop
    };
}
