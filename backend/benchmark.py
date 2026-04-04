import requests
import time
import os

def test_transcription():
    url = "http://localhost:8001/upload-audio"
    file_path = "test.webm"
    
    if not os.path.exists(file_path):
        print(f"Error: {file_path} not found.")
        return

    print(f"Sending {file_path} to {url}...")
    
    start_time = time.time()
    try:
        with open(file_path, "rb") as f:
            files = {"audio": (file_path, f, "audio/webm")}
            response = requests.post(url, files=files)
            
        end_time = time.time()
        
        if response.status_code == 200:
            print(f"Success! Response: {response.json()}")
            print(f"Latency: {end_time - start_time:.4f} seconds")
        else:
            print(f"Error: Server returned {response.status_code}")
            print(response.text)
            
    except Exception as e:
        print(f"Connection failed: {e}")

if __name__ == "__main__":
    test_transcription()
