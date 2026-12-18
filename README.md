# Notule-Hulp

Kerkkantoor-hulp vir die NHKA-gemeente El-Flora: notules uit opnames (in die El-Flora uitleg), die weeklikse kerkblad, WhatsApp-plakkate en die lidmaatregister.

Turns an Afrikaans meeting recording (any size, including phone recordings over 1 GB) into an editable transcript and draft **notule** based on editable NHKA-style templates. Exports to Word, PDF and TXT. Runs on free services only.

## How it works

1. **In the browser:** the recording is read from disk gradually with ffmpeg.wasm (WORKERFS mount, so 1 GB+ files never need to fit in memory). The audio is converted to 16 kHz mono MP3 at 32 kbps and cut into 10-minute pieces of about 2.4 MB each. The original file never leaves the computer. In testing, a 1.6 GB, 2h20 WAV compressed in about 75 seconds.
2. **`/api/transcribe`** sends each piece to Groq's free `whisper-large-v3` with `language=af`. The prompt includes the vocabulary list from Settings and the end of the previous piece.
3. **`/api/chat`** sends the transcript to Groq's free `openai/gpt-oss-120b` in parts. It writes short notes per part, then one final pass produces the notule in the chosen template's structure. The free limit is about 8K tokens/minute, so parts are sized to fit, and on a 429 the app waits and continues by itself.
4. **Storage:** everything (meetings, transcripts, notules, compressed audio for playback, templates) is kept in the browser's IndexedDB on that computer. There's no database and no server-side storage. Settings has a backup/restore option.

## Setup (all free)

1. **Groq key:** sign up at https://console.groq.com (no credit card) → *API Keys* → *Create*.
2. **GitHub:** create a new repository (private is fine), e.g. `notule-hulp`, and upload these files.
3. **Vercel:** *Add New → Project* → import the repo → under *Environment Variables* add:
   - `GROQ_API_KEY` – the key from step 1
   - Optional: `APP_PASSWORD` – only if you ever want a login. Without it the app opens straight away.
4. Deploy. During `npm install`, the `postinstall` script copies the ffmpeg engine (about 32 MB) into `public/ffmpeg`, so it isn't in the repo.

Optional variables: `GROQ_WHISPER_MODEL` (default `whisper-large-v3`) and `GROQ_CHAT_MODEL` (default `openai/gpt-oss-120b`). Change these only if Groq renames or retires a model.

## Templates

The built-in templates (kerkraad, kommissie, general) are placeholders based on usual NHKA minute structure. To replace them, open **Instellings → Notule-sjablone** and edit the heading, the numbered sections (title + what belongs there), the writing rules and the signature block. You can also save the templates as a JSON file and load them again on another computer.

To make the real NHKA templates the defaults for everyone, edit `lib/templates.ts`.

## Free-tier notes

- Groq free limits (Dec 2026): Whisper 7,200 audio-seconds per hour and 28,800 per day; gpt-oss-120b 8K tokens per minute and 200K per day. An hour-long meeting fits easily. For a meeting longer than 2 hours the app pauses for the hourly limit and then carries on.
- If the daily limit is reached, the app says so. She clicks **Gaan voort** the next day, and finished pieces are kept.
- Whisper doesn't identify speakers, so the notule marks unclear proposers/seconders with `[naam?]`.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

## Optional extras (all free)

- `YOUTUBE_API_KEY` – a Google Cloud API key with "YouTube Data API v3" enabled. The kerkblad then fetches the total views and subscribers of @NHKEl-FloraMedia automatically.
- `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` (Workers AI) – better AI backgrounds for WhatsApp posts. Without them the app uses Pollinations (free, no account), and it always has 8 built-in backgrounds.

## Member data

Birthdays and anniversaries are imported in the app from the church's Excel lists and stored only in that browser (IndexedDB). They are never part of the code or the deployment.
