# Setup & Run

A simple voice AI agent: takes a text prompt → OpenRouter generates a reply → Deepgram converts it to speech → saves `voice.mp3`.

## Requirements

- Node.js 18+ (tested on 25)
- An OpenRouter API key
- A Deepgram API key

## 1. Install dependencies

```bash
npm install
```

## 2. Set your API keys

Create a `.env` file in the project root:

```
OPENROUTER_API_KEY=your-openrouter-key
DEEPGRAM_API_KEY=your-deepgram-key
```

- OpenRouter keys: https://openrouter.ai/keys
- Deepgram keys: https://console.deepgram.com/

## 3. Run

### Web UI (ChatGPT-like interface)

```bash
npm run server
```

Then open **http://localhost:3000**. Pick an LLM model (searchable dropdown of all
OpenRouter models) and a Deepgram voice, type a prompt, and you'll get the text reply
plus an inline audio player.

### CLI

```bash
npm start
```

or

```bash
node index.js
```

You'll be prompted:

```
You: Tell me a fun fact about the ocean.
```

The program prints the AI reply and writes the spoken audio to **`voice.mp3`** in the project folder.

To run non-interactively (pipe the prompt in):

```bash
echo "Tell me a fun fact about the ocean." | node index.js
```

## Notes

- The LLM model is set via `LLM_MODEL` in `index.js` (default `openai/gpt-4o-mini`).
  Any OpenRouter model works, e.g. `openai/gpt-4o` or a `:free` variant.
- The TTS voice is set via `DEEPGRAM_TTS_MODEL` (default `aura-asteria-en`).
- `voice.mp3` is overwritten on each run.
