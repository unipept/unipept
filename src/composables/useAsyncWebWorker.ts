/**
 * Runs web workers that give one answer. Before it, a worker can tell how far it is with messages of the form
 * { progress }. The posts to such a worker need onProgress, or the first of these messages counts as the answer.
 */
export default function useAsyncWebWorker<In, Out, Progress = never>(workerFunction: () => Worker) {
    let stopLast: (() => void) | undefined;

    const post = async (data: In, onProgress?: (progress: Progress) => void): Promise<Out> => {
        const worker = workerFunction();

        return await new Promise((resolve, reject) => {
            const end = () => {
                worker.terminate();
                // A message that is already under way does not count
                worker.onmessage = null;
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
                if (onProgress && "progress" in event.data) {
                    onProgress(event.data.progress);
                    return;
                }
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
