FROM python:3.11-slim

WORKDIR /app

# System dependencies
RUN apt-get update && apt-get install -y \
    ffmpeg \
    libsndfile1 \
    git \
    && rm -rf /var/lib/apt/lists/*

# Install Coqui XTTS v2
RUN pip install --no-cache-dir \
    TTS==0.22.0 \
    fastapi==0.104.1 \
    uvicorn[standard]==0.24.0 \
    python-multipart \
    soundfile \
    numpy \
    torch \
    torchaudio

COPY server.py /app/server.py

RUN mkdir -p /app/voice_samples /app/outputs

EXPOSE 5002

CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "5002"]
