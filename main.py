"""
Simple Voice AI Agent
----------------------
1. Takes a text prompt from the user
2. Sends it to OpenAI (the LLM) to generate a smart reply
3. Sends that reply to Deepgram's Text-to-Speech API to generate audio
4. Saves the audio as an mp3 file

Setup:
    pip install openai requests

Environment variables needed (set these before running, or hardcode temporarily for testing):
    OPENAI_API_KEY   -> from https://platform.openai.com/api-keys
    DEEPGRAM_API_KEY -> from https://console.deepgram.com/
"""

import os
import requests
from openai import OpenAI

# ---------- 1. CONFIG ----------
OPENAI_API_KEY = os.environ["OPENAI_API_KEY"]
DEEPGRAM_API_KEY = os.environ["DEEPGRAM_API_KEY"]

# Deepgram TTS voice model (aura-asteria-en is a natural-sounding female voice)
# Other options: aura-luna-en, aura-orion-en, aura-arcas-en, etc.
DEEPGRAM_TTS_MODEL = "aura-asteria-en"

OUTPUT_FILE = "voice.mp3"


# ---------- 2. GET LLM RESPONSE FROM OPENAI ----------
def get_llm_response(user_prompt: str) -> str:
    client = OpenAI(api_key=OPENAI_API_KEY)

    response = client.chat.completions.create(
        model="gpt-4o-mini",  # fast + cheap, swap for "gpt-4o" if you want higher quality
        messages=[
            {"role": "system", "content": "You are a helpful, friendly voice assistant. Keep replies concise and conversational."},
            {"role": "user", "content": user_prompt},
        ],
    )

    reply_text = response.choices[0].message.content
    return reply_text


# ---------- 3. CONVERT TEXT TO SPEECH USING DEEPGRAM ----------
def text_to_speech_deepgram(text: str, output_path: str = OUTPUT_FILE):
    url = f"https://api.deepgram.com/v1/speak?model={DEEPGRAM_TTS_MODEL}"

    headers = {
        "Authorization": f"Token {DEEPGRAM_API_KEY}",
        "Content-Type": "application/json",
    }

    payload = {"text": text}

    response = requests.post(url, headers=headers, json=payload)

    if response.status_code == 200:
        with open(output_path, "wb") as f:
            f.write(response.content)
        print(f"Audio file '{output_path}' has been created successfully.")
    else:
        print(f"Deepgram TTS failed ({response.status_code}): {response.text}")


# ---------- 4. MAIN ----------
if __name__ == "__main__":
    user_prompt = input("You: ")

    print("Thinking...")
    llm_reply = get_llm_response(user_prompt)
    print(f"AI: {llm_reply}")

    print("Generating voice...")
    text_to_speech_deepgram(llm_reply)
