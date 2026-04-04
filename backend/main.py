import os
import tempfile
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from faster_whisper import WhisperModel
import shutil

app = FastAPI()

# Allow CORS for the frontend on port 8000
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://localhost:8001",
        "http://127.0.0.1:8001"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Use 'base' model with int8 quantization for speed on CPU
# This is significantly faster than the standard OpenAI implementation
print("Loading faster-whisper 'base' model (limited to 1 thread)... This may take a moment.")
model = WhisperModel("base", device="cpu", compute_type="int8", cpu_threads=1, num_workers=1)
print("faster-whisper model loaded successfully!")

@app.get("/")
async def health_check():
    return {"status": "ok", "model": "faster-whisper-base"}

# Global context to store the last transcription to improve accuracy across chunks
transcription_context = ""

@app.post("/upload-audio")
async def upload_audio(audio: UploadFile = File(...)):
    global transcription_context
    # Use a unique temp file per request to avoid race conditions on concurrent uploads
    tmp = tempfile.NamedTemporaryFile(suffix=".webm", delete=False)
    temp_file = tmp.name
    try:
        with open(temp_file, "wb") as buffer:
            shutil.copyfileobj(audio.file, buffer)
        
        # Transcribe using faster-whisper
        # initial_prompt helps maintain context across short audio chunks
        # Use only the last few hundred characters to avoid prompt bloat
        prompt = transcription_context[-300:] if transcription_context else None
        
        segments, info = model.transcribe(
            temp_file, 
            beam_size=5, 
            initial_prompt=prompt,
            vad_filter=True, # Add VAD filter to ignore silence in 1s chunks
            vad_parameters=dict(min_silence_duration_ms=500)
        )
        
        text = ""
        for segment in segments:
            text += segment.text
            
        clean_text = text.strip()
        
        # --- HALLUCINATION FILTER ---
        # Whisper (especially fast-whisper 'base') can get stuck in a loop of single characters 
        # like ' D D D D' or ' . . . .' when processing short noisy chunks.
        # We filter characters that are repeated too frequently.
        if clean_text:
            # Check for excessive single-character repetition
            char_count = {}
            for c in clean_text.replace(" ", "").upper():
                char_count[c] = char_count.get(c, 0) + 1
            
            # If a single character makes up more than 80% of a non-trivial chunk, it's likely a hallucination
            if len(clean_text) > 3:
                max_freq = max(char_count.values()) if char_count else 0
                if max_freq / (len(clean_text.replace(" ", "")) or 1) > 0.7:
                    print(f"Filtered repetition hallucination: '{clean_text}'")
                    return {"text": ""}

        # Update context (keep it within a reasonable size for the prompt)
        if clean_text:
            # Avoid repeating the exact same text if Whisper gets stuck
            if not transcription_context.endswith(clean_text):
                # Don't add if the context already contains this text recently (hallucination prevention)
                if clean_text.lower() not in transcription_context[-100:].lower():
                    transcription_context += " " + clean_text
                    if len(transcription_context) > 1000:
                        transcription_context = transcription_context[-1000:]
            
        return {"text": clean_text}
    except Exception as e:
        print(f"Transcription error: {e}")
        return {"text": f"[Error: {str(e)}]"}
    finally:
        # Clean up temp file
        if os.path.exists(temp_file):
            os.remove(temp_file)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
