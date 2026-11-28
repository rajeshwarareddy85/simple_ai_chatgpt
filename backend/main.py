import os
import json
import requests
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

load_dotenv()

INVOKE_URL = "https://integrate.api.nvidia.com/v1/chat/completions"
MODEL = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # React (Vite) dev server
    allow_methods=["*"],
    allow_headers=["*"],
)


class Message(BaseModel):
    role: str       # "user" or "assistant"
    content: str


class ChatRequest(BaseModel):
    messages: list[Message]


def stream_nvidia(messages: list[dict]):
    """Calls NVIDIA API and yields only the answer text, chunk by chunk."""
    headers = {
        "Authorization": f"Bearer {os.environ['NVIDIA_API_KEY']}",
        "Accept": "text/event-stream",
    }
    payload = {
        "messages": messages,
        "model": MODEL,
        "max_tokens": 16384,
        "reasoning_budget": 4096,
        "stream": True,
        "temperature": 0.6,
        "top_p": 0.95,
    }

    response = requests.post(INVOKE_URL, headers=headers, json=payload, stream=True)

    if response.status_code != 200:
        yield f"[Error {response.status_code}] {response.text}"
        return

    for line in response.iter_lines():
        if not line:
            continue
        line = line.decode("utf-8")
        if not line.startswith("data: "):
            continue
        data = line[6:]
        if data == "[DONE]":
            break
        delta = json.loads(data)["choices"][0]["delta"]
        content = delta.get("content")   # same as your original code
        if content:
            yield content


@app.post("/api/chat")
def chat(req: ChatRequest):
    messages = [m.model_dump() for m in req.messages]
    return StreamingResponse(stream_nvidia(messages), media_type="text/plain")
