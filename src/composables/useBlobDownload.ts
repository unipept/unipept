import {useFileSystemAccess} from "@vueuse/core";

export default function useBlobDownload() {
    const {
        isSupported,
        data: content,
        saveAs
    } = useFileSystemAccess();

    const saveBlobAs = async (blob: Blob, filename: string): Promise<boolean> => {
        if (isSupported.value) {
            content.value = blob;
            try {
                await saveAs({ suggestedName: filename });
                return true;
            } catch (error) {
                // A save dialog that the user cancels is no failure: nothing is saved.
                if (error instanceof DOMException && error.name === "AbortError") {
                    return false;
                }
                throw error;
            }
        } else {
            console.warn("Saving files is not supported by this browser. Falling back to direct download alternative...");

            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            return true;
        }
    };

    return {
        saveBlobAs
    }
}
