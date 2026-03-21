/**
 * Transcription Module - Manages live transcription using Whisper backend
 */

let chunkRecorder = null;
let chunkInterval = null;

export function startTranscription(stream, onTranscript) {
    let chunkOptions = {};
    if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        chunkOptions.mimeType = 'audio/webm;codecs=opus';
    } else if (MediaRecorder.isTypeSupported('audio/webm')) {
        chunkOptions.mimeType = 'audio/webm';
    } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        chunkOptions.mimeType = 'audio/mp4';
    }

    chunkRecorder = new MediaRecorder(stream, chunkOptions);
    chunkRecorder.ondataavailable = async (e) => {
        if (e.data.size > 0) {
            const formData = new FormData();
            formData.append('audio', new Blob([e.data], { type: chunkRecorder.mimeType }), 'chunk.webm');
            
            try {
                const res = await fetch('http://localhost:8001/upload-audio', {
                    method: 'POST',
                    body: formData
                });

                if (!res.ok) {
                    const errorMsg = `Server responded with ${res.status}: ${res.statusText}`;
                    console.error("Transcription fetch error:", errorMsg);
                    throw new Error(errorMsg);
                }

                const data = await res.json();
                if (data.text && data.text.trim().length > 0) {
                    onTranscript(data.text);
                }
            } catch (err) {
                if (err.name === 'TypeError' && err.message === 'Failed to fetch') {
                    console.error("Transcription fetch error: Connection refused. Is the backend running on http://localhost:8001?");
                } else {
                    console.error("Transcription fetch error:", err);
                }
            }
        }
    };
    
    chunkRecorder.start();
    chunkInterval = setInterval(() => {
        if (chunkRecorder && chunkRecorder.state !== 'inactive') {
            chunkRecorder.stop();
            chunkRecorder.start();
        }
    }, 3000);
}

export function stopTranscription() {
    if (chunkInterval) {
        clearInterval(chunkInterval);
        chunkInterval = null;
    }
    if (chunkRecorder && chunkRecorder.state !== 'inactive') {
        chunkRecorder.stop();
    }
}
