/** The server gave another answer than the one that was asked for. */
export class RequestError extends Error {
    constructor(private readonly status: number, message: string) {
        super(message);
    }

    /** Whether the same request can work later: the server is busy, or something went wrong there. */
    get isTemporary(): boolean {
        return this.status === 429 || this.status >= 500;
    }
}

export default class NetworkUtils {
    /**
     * Fetches a URL and returns the parsed (JSON) body. Throws if the response is not OK.
     *
     * @param url The url to fetch.
     * @param signal Can stop the request.
     * @return A promise containing the parsed response data.
     */
    public static async getJSON(url: string, signal?: AbortSignal): Promise<any> {
        const response = await fetch(url, { signal });
        NetworkUtils.checkResponse(response, url);
        return response.json();
    }

    /**
     * Fetches a URL and returns its body as plain text. Throws if the response is not OK.
     *
     * @param url The url to fetch.
     * @return A promise containing the response body as a string.
     */
    public static async getText(url: string): Promise<string> {
        const response = await fetch(url);
        NetworkUtils.checkResponse(response, url);
        return response.text();
    }

    /**
     * Posts data to a URL as JSON and returns a promise containing the parsed (JSON) response. Throws if the
     * response is not OK.
     *
     * @param url The url to which we want to send the request.
     * @param data The JSON string to post, if any.
     * @param signal Can stop the request.
     * @return A promise containing the parsed response data.
     */
    public static async postJSON(url: string, data?: string, signal?: AbortSignal): Promise<any> {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json",
            },
            body: data,
            signal
        });
        NetworkUtils.checkResponse(response, url);
        return response.json();
    }

    /**
     * Posts form fields to a URL and returns a promise containing the parsed (JSON) response. Throws if the response
     * is not OK.
     *
     * @param url The url to which we want to send the request.
     * @param data The form fields to post.
     * @return A promise containing the parsed response data.
     */
    public static async postForm(url: string, data: URLSearchParams): Promise<any> {
        const response = await fetch(url, {
            method: "POST",
            headers: { "Accept": "application/json" },
            body: data
        });
        NetworkUtils.checkResponse(response, url);
        return response.json();
    }

    /**
     * This method should be used when a specific URL should be opened in a new browser window or tab.
     *
     * @param url The full url to which navigation should take place.
     */
    public static openInBrowser(url: string): void {
        window.open(url);
    }

    private static checkResponse(response: Response, url: string): void {
        if (!response.ok) {
            throw new RequestError(response.status, `Request failed: ${response.status} ${response.statusText} (${url})`);
        }
    }
}
