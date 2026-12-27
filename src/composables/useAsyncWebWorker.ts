export default function useAsyncWebWorker<In, Out>(workerFunction: () => Worker) {
    let stopLast: () => void = () => undefined;

    const post = async (data: In): Promise<Out> => {
        const worker = workerFunction();

        return await new Promise((resolve, reject) => {
            worker.onmessage = (event) => {
                worker.terminate();
                resolve(event.data);
            };

            worker.onerror = (error) => {
                console.error(error);
                worker.terminate();
                reject(error.message);
            };

            stopLast = () => {
                worker.terminate();
                reject("The worker is stopped");
            };

            worker.postMessage(data);
        });
    };

    /** Stops the worker of the last post, which then rejects. Does nothing when that worker is ready. */
    const stop = () => stopLast();

    return {
        post,
        stop
    };
}
