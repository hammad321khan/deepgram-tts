# Setup & Run

A simple voice AI agent: takes a text prompt → OpenAI generates a reply → Deepgram converts it to speech → saves `voice.mp3`.

## Requirements

- Python 3.10+ (tested on 3.13)
- An OpenAI API key with available credits
- A Deepgram API key

## 1. Create a virtual environment

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
```

> If PowerShell blocks activation, run once:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

## 2. Install dependencies

```bash
pip install --upgrade pip
pip install openai requests
```

## 3. Set your API keys

The program reads keys from environment variables.

**Windows (PowerShell):**
```powershell
$env:OPENAI_API_KEY   = "your-openai-key"
$env:DEEPGRAM_API_KEY = "your-deepgram-key"
```

**macOS / Linux:**
```bash
export OPENAI_API_KEY="your-openai-key"
export DEEPGRAM_API_KEY="your-deepgram-key"
```

- OpenAI keys: https://platform.openai.com/api-keys
- Deepgram keys: https://console.deepgram.com/

## 4. Run

```bash
python main.py
```

You'll be prompted:
```
You: Tell me a fun fact about the ocean.
```

The program prints the AI reply and writes the spoken audio to **`voice.mp3`** in the project folder.

To run non-interactively (pipe the prompt in):

```powershell
"Tell me a fun fact about the ocean." | python main.py
```

## Notes

- Deactivate the venv anytime with `deactivate`.
- If OpenAI returns `429 insufficient_quota`, add credits at
  https://platform.openai.com/settings/organization/billing/.
- `voice.mp3` is overwritten on each run.
