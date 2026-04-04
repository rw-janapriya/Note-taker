/**
 * Audio Module - Manages audio streams, mixing, and recording
 */

let sharedAudioContext = null;
let activeMicStream = null;
let activeSystemStream = null;
let visualizerAnimationId = null;

export function getSharedAudioContext() {
    if (!sharedAudioContext) {
        sharedAudioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (sharedAudioContext.state === 'suspended') {
        sharedAudioContext.resume();
    }
    return sharedAudioContext;
}

export async function connectMicrophone(deviceId) {
    if (activeMicStream) {
        activeMicStream.getTracks().forEach(t => t.stop());
        activeMicStream = null;
    }

    const constraints = { 
        audio: deviceId ? { deviceId: { ideal: deviceId } } : true 
    };
    
    activeMicStream = await navigator.mediaDevices.getUserMedia(constraints);
    return activeMicStream;
}

export async function connectSystemAudio() {
    if (activeSystemStream) {
        activeSystemStream.getTracks().forEach(t => t.stop());
        activeSystemStream = null;
    }

    try {
        activeSystemStream = await navigator.mediaDevices.getDisplayMedia({ 
            video: true, 
            audio: true 
        });
    } catch (err) {
        // User cancelled the picker dialog
        throw new Error("Screen share was cancelled. To capture system audio, select a Chrome Tab and check 'Share tab audio', or use the Virtual Mic option.");
    }

    // Stop video tracks immediately — we only need the audio
    activeSystemStream.getVideoTracks().forEach(t => t.stop());

    if (activeSystemStream.getAudioTracks().length === 0) {
        activeSystemStream.getTracks().forEach(t => t.stop());
        activeSystemStream = null;
        throw new Error("NO_AUDIO_TRACKS");
    }

    return activeSystemStream;
}

/**
 * Connect system audio via a Virtual Mic device (PulseAudio loopback).
 * This is the reliable path on Linux — it captures both mic + system audio
 * through a single getUserMedia call.
 */
export async function connectSystemViaVirtualMic(deviceId) {
    if (activeSystemStream) {
        activeSystemStream.getTracks().forEach(t => t.stop());
        activeSystemStream = null;
    }

    activeSystemStream = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: { exact: deviceId } }
    });

    return activeSystemStream;
}

export async function mixAudioStreams(micStream, systemStream) {
    const context = getSharedAudioContext();
    if (context.state === 'suspended') await context.resume();
    
    const destination = context.createMediaStreamDestination();
    let hasAudio = false;

    if (micStream && micStream.getAudioTracks().length > 0) {
        const micSource = context.createMediaStreamSource(micStream);
        micSource.connect(destination);
        hasAudio = true;
    }

    if (systemStream && systemStream.getAudioTracks().length > 0) {
        const systemSource = context.createMediaStreamSource(systemStream);
        systemSource.connect(destination);
        hasAudio = true;
    }

    if (!hasAudio) {
        return micStream || systemStream || new MediaStream();
    }

    return destination.stream;
}

export function stopAllStreams() {
    if (activeMicStream) {
        activeMicStream.getTracks().forEach(t => t.stop());
        activeMicStream = null;
    }
    if (activeSystemStream) {
        activeSystemStream.getTracks().forEach(t => t.stop());
        activeSystemStream = null;
    }
}

export function startVisualizer(stream, canvas, vadIndicator) {
    try {
        const context = getSharedAudioContext();
        const analyser = context.createAnalyser();
        const source = context.createMediaStreamSource(stream);

        analyser.smoothingTimeConstant = 0.8;
        analyser.fftSize = 1024;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        function updateVAD() {
            if (!visualizerAnimationId) return; // Stop if visualizer stopped
            
            analyser.getByteFrequencyData(dataArray);
            let values = 0;
            for (let i = 0; i < dataArray.length; i++) {
                values += dataArray[i];
            }
            const average = values / dataArray.length;
            
            if (vadIndicator) {
                if (average > 20) {
                    vadIndicator.style.background = '#2ecc71';
                    vadIndicator.style.boxShadow = '0 0 10px rgba(46, 204, 113, 0.5)';
                } else {
                    vadIndicator.style.background = '#ccc';
                    vadIndicator.style.boxShadow = 'none';
                }
            }
            // VAD is updated in the draw loop or separately
        }

        if (canvas) {
            const canvasCtx = canvas.getContext('2d');
            const bufferLength = analyser.frequencyBinCount;

            function draw() {
                if (!visualizerAnimationId) return;
                visualizerAnimationId = requestAnimationFrame(draw);
                
                updateVAD();
                
                analyser.getByteFrequencyData(dataArray);
                canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
                const barWidth = (canvas.width / bufferLength) * 2.5;
                let x = 0;
                for (let i = 0; i < bufferLength; i++) {
                    const barHeight = (dataArray[i] / 255) * canvas.height;
                    canvasCtx.fillStyle = `rgb(107, 76, ${Math.min(255, dataArray[i] + 100)})`;
                    canvasCtx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
                    x += barWidth + 1;
                }
            }
            visualizerAnimationId = requestAnimationFrame(draw);
        }
        
        return { analyser, source };
    } catch (e) {
        console.error("VAD initialization failed:", e);
        return null;
    }
}

export function stopVisualizer(vadIndicator) {
    if (visualizerAnimationId) {
        cancelAnimationFrame(visualizerAnimationId);
        visualizerAnimationId = null;
    }
    if (vadIndicator) {
        vadIndicator.style.background = '#ccc';
        vadIndicator.style.boxShadow = 'none';
    }
}

export function getActiveStreams() {
    return { activeMicStream, activeSystemStream };
}
