/*
 * Simple Voice AI Agent
 * ----------------------
 * 1. Takes a text prompt from the user
 * 2. Sends it to OpenRouter (the LLM) to generate a smart reply
 * 3. Sends that reply to Deepgram's Text-to-Speech API to generate audio
 * 4. Saves the audio as an mp3 file
 *
 * Setup:
 *     npm install
 *
 * Environment variables needed (put them in a .env file):
 *     OPENROUTER_API_KEY -> from https://openrouter.ai/keys
 *     DEEPGRAM_API_KEY   -> from https://console.deepgram.com/
 */

import fs from "node:fs/promises";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import OpenAI from "openai";
import "dotenv/config";

// ---------- 1. CONFIG ----------
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const DEEPGRAM_API_KEY = process.env.DEEPGRAM_API_KEY;

// OpenRouter is OpenAI-compatible; models are namespaced e.g. "openai/gpt-4o-mini"
const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const LLM_MODEL = "openai/gpt-4o-mini";

// Deepgram TTS voice model (aura-asteria-en is a natural-sounding female voice)
// Other options: aura-luna-en, aura-orion-en, aura-arcas-en, etc.
const DEEPGRAM_TTS_MODEL = "aura-asteria-en";

const OUTPUT_FILE = "voice.mp3";

// ---------- 2. GET LLM RESPONSE FROM OPENROUTER ----------
async function getLlmResponse(userPrompt) {
  const client = new OpenAI({
    apiKey: OPENROUTER_API_KEY,
    baseURL: OPENROUTER_BASE_URL,
  });

  const response = await client.chat.completions.create({
    model: LLM_MODEL, // any OpenRouter model, e.g. "openai/gpt-4o" for higher quality
    messages: [
      {
        role: "system",
        content:
          "You are a helpful, friendly voice assistant. Keep replies concise and conversational.",
      },
      { role: "user", content: userPrompt },
    ],
  });

  return response.choices[0].message.content;
}

// Deepgram rejects any single request over 2000 characters.
const MAX_TTS_CHARS = 2000;

// Split text into <=maxLen chunks, preferring sentence then word boundaries.
function splitTextForTts(text, maxLen = MAX_TTS_CHARS) {
  const chunks = [];
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
  let current = "";

  for (let sentence of sentences) {
    while (sentence.length > maxLen) {
      if (current) { chunks.push(current); current = ""; }
      chunks.push(sentence.slice(0, maxLen));
      sentence = sentence.slice(maxLen);
    }
    if ((current + sentence).length > maxLen) {
      if (current) chunks.push(current);
      current = sentence;
    } else {
      current += sentence;
    }
  }
  if (current.trim()) chunks.push(current);
  return chunks;
}

// ---------- 3. CONVERT TEXT TO SPEECH USING DEEPGRAM ----------
async function textToSpeechDeepgram(text, outputPath = OUTPUT_FILE) {
  const url = `https://api.deepgram.com/v1/speak?model=${DEEPGRAM_TTS_MODEL}`;
  const buffers = [];

  for (const chunk of splitTextForTts(text)) {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Token ${DEEPGRAM_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: chunk }),
    });

    if (!response.ok) {
      console.log(`Deepgram TTS failed (${response.status}): ${await response.text()}`);
      return;
    }
    buffers.push(Buffer.from(await response.arrayBuffer()));
  }

  await fs.writeFile(outputPath, Buffer.concat(buffers));
  console.log(`Audio file '${outputPath}' has been created successfully.`);
}

// ---------- 4. MAIN ----------
async function main() {
  const rl = readline.createInterface({ input, output });
  const userPrompt = await rl.question("You: ");
  rl.close();

  console.log("Thinking...");
  const llmReply = await getLlmResponse(userPrompt);
  console.log(`AI: ${llmReply}`);

  console.log("Generating voice...");
  await textToSpeechDeepgram(llmReply);
}

main();
