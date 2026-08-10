/*
 * Web server for the Voice AI Agent.
 * Exposes:
 *   GET  /            -> the chat UI (public/index.html)
 *   GET  /api/models  -> available LLM + voice models for the dropdowns
 *   POST /api/chat    -> { prompt, llmModel, voiceModel } -> { reply, audio (base64 mp3) }
 */

import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import OpenAI from "openai";
import "dotenv/config";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const DEEPGRAM_API_KEY = process.env.DEEPGRAM_API_KEY;
const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const PORT = process.env.PORT || 3000;

// Fallback LLM list, used only if the live OpenRouter fetch fails
const FALLBACK_LLM_MODELS = [
  "openai/gpt-4o-mini",
  "openai/gpt-4o",
  "anthropic/claude-3.5-sonnet",
  "google/gemini-flash-1.5",
  "meta-llama/llama-3.3-70b-instruct:free",
  "inclusionai/ling-3.0-tiny:free",
];

// Cache the live model list so we don't refetch on every request
let llmModelsCache = null;

async function getLlmModels() {
  if (llmModelsCache) return llmModelsCache;
  try {
    const res = await fetch(`${OPENROUTER_BASE_URL}/models`);
    if (!res.ok) throw new Error(`status ${res.status}`);
    const { data } = await res.json();
    llmModelsCache = data.map((m) => m.id).sort((a, b) => a.localeCompare(b));
    return llmModelsCache;
  } catch (err) {
    console.warn("Could not fetch live OpenRouter models, using fallback:", err.message);
    return FALLBACK_LLM_MODELS;
  }
}

const VOICE_MODELS = [
  "aura-asteria-en",
  "aura-luna-en",
  "aura-stella-en",
  "aura-athena-en",
  "aura-hera-en",
  "aura-orion-en",
  "aura-arcas-en",
  "aura-perseus-en",
  "aura-angus-en",
  "aura-orpheus-en",
  "aura-helios-en",
  "aura-zeus-en",
];

const client = new OpenAI({
  apiKey: OPENROUTER_API_KEY,
  baseURL: OPENROUTER_BASE_URL,
});

async function getLlmResponse(userPrompt, model) {
  const response = await client.chat.completions.create({
    model,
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
    // A single sentence longer than the limit: hard-split it.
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

async function synthesizeChunk(text, voiceModel) {
  const url = `https://api.deepgram.com/v1/speak?model=${voiceModel}`;

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Token ${DEEPGRAM_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    });
  } catch (netErr) {
    // Network-level failure (DNS, connection refused, timeout, etc.)
    console.error(`[Deepgram] Network error calling ${url}:`, netErr);
    throw new Error(`Deepgram network error: ${netErr.message}`);
  }

  if (!response.ok) {
    const detail = await response.text();
    console.error(
      `[Deepgram] TTS request failed\n` +
        `  status : ${response.status} ${response.statusText}\n` +
        `  model  : ${voiceModel}\n` +
        `  chars  : ${text.length}\n` +
        `  body   : ${detail}`
    );
    if (response.status === 401 || response.status === 403) {
      console.error(
        "[Deepgram] Hint: 401/403 usually means an invalid or missing DEEPGRAM_API_KEY."
      );
    }
    throw new Error(`Deepgram TTS failed (${response.status}): ${detail}`);
  }

  console.log(`[Deepgram] OK — ${voiceModel}, ${text.length} chars synthesized.`);
  return Buffer.from(await response.arrayBuffer());
}

async function textToSpeechDeepgram(text, voiceModel) {
  const chunks = splitTextForTts(text);
  const buffers = [];
  for (const chunk of chunks) {
    buffers.push(await synthesizeChunk(chunk, voiceModel));
  }
  // Concatenating MP3 byte streams plays back as one continuous clip.
  return Buffer.concat(buffers).toString("base64");
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/models", async (_req, res) => {
  const llmModels = await getLlmModels();
  res.json({ llmModels, voiceModels: VOICE_MODELS });
});

app.post("/api/chat", async (req, res) => {
  const { prompt, llmModel, voiceModel } = req.body ?? {};

  if (!prompt || !llmModel || !voiceModel) {
    return res
      .status(400)
      .json({ error: "prompt, llmModel and voiceModel are all required." });
  }

  try {
    const reply = await getLlmResponse(prompt, llmModel);

    let audio = null;
    let audioError = null;
    try {
      audio = await textToSpeechDeepgram(reply, voiceModel);
    } catch (ttsErr) {
      // Text still succeeded; surface the voice failure without losing the reply.
      audioError = ttsErr.message;
      console.error("[/api/chat] Voice generation failed:", ttsErr.message);
    }

    res.json({ reply, audio, audioError });
  } catch (err) {
    // LLM (OpenRouter) or other failure
    console.error(
      `[/api/chat] LLM request failed (model=${llmModel}, status=${err?.status ?? "n/a"}):`,
      err?.message ?? err
    );
    const status = err?.status ?? 500;
    res.status(status).json({ error: err?.message ?? "Unknown error" });
  }
});

// On Vercel the app is imported by api/index.js and invoked per-request,
// so we only start a long-lived listener when running locally.
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Voice AI Agent running at http://localhost:${PORT}`);
  });
}

export default app;
