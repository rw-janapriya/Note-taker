import os
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import whisper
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

print("Loading Whisper 'base' model... This may take a moment.")
# Load the model once at startup to keep latency low for subsequent requests
model = whisper.load_model("base")
print("Whisper model loaded successfully!")

@app.post("/upload-audio")
async def upload_audio(audio: UploadFile = File(...)):
    # Save the chunk temporarily
    temp_file = f"temp_{audio.filename}"
    try:
        with open(temp_file, "wb") as buffer:
            shutil.copyfileobj(audio.file, buffer)
        
        # Transcribe using Whisper
        # The user specifically requested task="transcribe" and no translation
        result = model.transcribe(temp_file, task="transcribe")
        
        # Return just the raw text
        return {"text": result.get("text", "")}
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
