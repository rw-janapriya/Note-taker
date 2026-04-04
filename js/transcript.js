/**
 * Transcription Module - Manages live transcription using Whisper backend
 */

let chunkRecorder = null;
let headerBlob = null;
let consecutiveErrors = 0;
const MAX_ERRORS_BEFORE_NOTIFY = 3;

/**
 * @param {MediaStream} stream - The audio stream to transcribe
 * @param {function(string)} onTranscript - Called with each new transcript text
 * @param {function(string)} [onError] - Called when the backend is repeatedly unreachable
 */
export function startTranscription(stream, onTranscript, onError) {
    let chunkOptions = {};
    if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        chunkOptions.mimeType = 'audio/webm;codecs=opus';
    } else if (MediaRecorder.isTypeSupported('audio/webm')) {
        chunkOptions.mimeType = 'audio/webm';
    }

    headerBlob = null;
    consecutiveErrors = 0;
    chunkRecorder = new MediaRecorder(stream, chunkOptions);
    
    chunkRecorder.ondataavailable = async (e) => {
        if (e.data.size > 0) {
            // The first chunk contains the WebM header — it has no speech data, skip sending
            if (!headerBlob) {
                headerBlob = e.data;
                return; // Nothing to transcribe in the header-only chunk
            }

            // Prepend header to make each chunk a valid standalone WebM file
            const blobToSend = new Blob([headerBlob, e.data], { type: chunkRecorder.mimeType });

            const formData = new FormData();
            formData.append('audio', blobToSend, 'chunk.webm');
            
            try {
                const res = await fetch('http://127.0.0.1:8001/upload-audio', {
                    method: 'POST',
                    body: formData
                });

                if (res.ok) {
                    consecutiveErrors = 0; // Reset error count on success
                    const data = await res.json();
                    if (data.text && data.text.trim().length > 0) {
                        onTranscript(data.text);
                    }
                } else {
                    console.warn(`Transcription backend returned ${res.status}`);
                }
            } catch (err) {
                consecutiveErrors++;
                console.error("Transcription fetch error:", err);
                // Notify the caller after repeated failures so the UI can show an error
                if (consecutiveErrors === MAX_ERRORS_BEFORE_NOTIFY && typeof onError === 'function') {
                    onError('⚠️ Cannot reach the Whisper backend at localhost:8001. Make sure the Python server is running.');
                }
            }
        }
    };
    
    // Start with a 1000ms timeslice for near real-time updates
    chunkRecorder.start(1000);
}

export function stopTranscription() {
    if (chunkRecorder && chunkRecorder.state !== 'inactive') {
        chunkRecorder.stop();
    }
    headerBlob = null;
    consecutiveErrors = 0;
}
