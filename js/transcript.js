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
                const data = await res.json();
                if (data.text && data.text.trim().length > 0) {
                    onTranscript(data.text);
                }
            } catch (err) {
                console.error("Transcription fetch error:", err);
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
