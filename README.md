# MeetSum

A browser extension that summarizes meeting notes from any webpage in one click. Capture text from the page you're on (or paste/upload it), send it to Gemini, and get back a structured summary, key decisions, and action items — saved and searchable across sessions.

- **Capture from any page** — grabs the current text selection, or paste/drop a `.txt`/`.md` file instead
- **Structured AI output** — summary, key decisions, and action items (with owner/due date/priority), not just a wall of text
- **Live streaming preview** — see the summary write itself in real time before the full structured result lands
- **Persistent history** — every summary is saved, searchable, and exportable as a PDF

**Live backend:** https://meetsum-api.onrender.com/health — free tier, may take 30–60s to respond on the first hit after idle.

## Demo

[![MeetSum demo video](https://img.youtube.com/vi/16cRGlB6zBA/maxresdefault.jpg)](https://www.youtube.com/watch?v=16cRGlB6zBA)

## Screenshots

![Compose view](docs/compose_view_ss.png)
![Result view](docs/result_ss.png)
![History view](docs/history_ss.png)

## Architecture

```
┌─────────────────────────────────────────┐
│  Chrome Extension (MV3)                 │
│                                         │
│  popup/  React + Tailwind               │
│    ├─ Compose  (capture / paste / file) │
│    ├─ Result   (summary/decisions/todo) │
│    └─ History  (list + search)          │
│                                         │
│  background.js  service worker          │
│  chrome.scripting → reads selection     │
│  chrome.storage.local → deviceId, draft │
└───────────────┬─────────────────────────┘
                │ HTTPS  (JSON + SSE)
                │ x-device-id header
┌───────────────▼─────────────────────────┐
│  Express API                            │
│  routes → validate(zod) → controller    │
│         → service → model               │
│                                         │
│  services/llm/  provider interface      │
│    └─ gemini.provider.js                │
│  middleware: helmet, cors, rateLimit,   │
│              requestId, errorHandler    │
└───────────────┬─────────────────────────┘
                │ Mongoose
┌───────────────▼─────────────────────────┐
│  MongoDB — summaries collection         │
└─────────────────────────────────────────┘
```

A click of "Generate Summary" sends `{ rawNotes, title, sourceUrl, sourceType }` to `POST /api/summaries`. The route validates the body with zod, the controller hands off to `summary.service.js`, which calls the configured LLM provider (`services/llm/index.js` → `gemini.provider.js`) to get a schema-validated `{ summary, keyDecisions, actionItems }`, persists it as a `Summary` document scoped to the device's anonymous UUID, and returns it. The extension renders the result immediately and it's available in History from then on, searchable and exportable.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Extension | Manifest V3 + React 18 + Vite + Tailwind + CRXJS | Native HMR for a popup, Tailwind keeps a 400px popup's CSS small |
| Backend | Node 20+ + Express 4 + Zod | Zod validates both env vars and request bodies with the same library |
| Database | MongoDB + Mongoose | Nested/embedded action items map naturally onto a document model |
| LLM | Gemini or Groq, behind one provider interface (`LLM_PROVIDER`) | Free-tier LLM quotas are volatile; swapping providers is a one-line env change, not a code change |
| PDF | pdfkit | Pure-JS, no native deps, streams directly to the HTTP response |

## Getting started

Prerequisites: Node 20+, a MongoDB connection string (Atlas free tier works), and a [Gemini API key](https://aistudio.google.com/apikey).

### Backend

```bash
cd server
npm install
cp .env.example .env   # fill in MONGODB_URI and GEMINI_API_KEY
npm run dev
```

Verify it's up: `curl localhost:8080/health` should return `{"success":true,"data":{"status":"ok","db":"connected",...}}`.

### Extension

```bash
cd extension
npm install
cp .env.example .env   # VITE_API_BASE_URL=http://localhost:8080 by default
npm run build
```

Then load it in Chrome:

1. Go to `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select the `extension/dist` folder

The MeetSum icon should appear in your toolbar. Click it, select some text on any regular webpage first for the best experience, and hit **Generate Summary**.

## Environment variables

### `server/.env`

| Variable | Description | Example | Required |
|---|---|---|---|
| `PORT` | Port the API listens on | `8080` | No (defaults to 8080) |
| `NODE_ENV` | `development` \| `test` \| `production` | `development` | No |
| `MONGODB_URI` | MongoDB connection string | `mongodb+srv://user:pass@cluster.mongodb.net/meetsum` | **Yes** |
| `LLM_PROVIDER` | `gemini` or `groq` | `groq` | No (defaults to gemini) |
| `GEMINI_API_KEY` | Gemini API key (required if `LLM_PROVIDER=gemini`) | `AIza...` | Conditional |
| `GEMINI_MODEL` | Gemini model id | `gemini-2.0-flash` | No |
| `GROQ_API_KEY` | Groq API key (required if `LLM_PROVIDER=groq`) | `gsk_...` | Conditional |
| `GROQ_MODEL` | Groq model id | `llama-3.3-70b-versatile` | No |
| `ALLOWED_EXTENSION_IDS` | Comma-separated extension IDs allowed in prod CORS | `abcdefgh...` | No (dev allows any) |
| `RATE_LIMIT_MAX` | Max summarize requests per device per 15 min | `30` | No |

### `extension/.env`

| Variable | Description | Example |
|---|---|---|
| `VITE_API_BASE_URL` | Backend URL the popup talks to | `http://localhost:8080` |

Both `.env` files are gitignored; only the `.env.example` templates are committed.

## API reference

Every request under `/api/summaries` requires an `x-device-id` header (a client-generated UUID — see `extension/src/hooks/useDeviceId.js`). Responses are always `{ success: true, data, pagination? }` or `{ success: false, error: { code, message, details?, requestId } }`.

| Method | Path | Body / Query | Returns |
|---|---|---|---|
| GET | `/health` | — | `{ status, db, uptime, version }` |
| POST | `/api/summaries` | `{ rawNotes, title?, sourceUrl?, sourceType? }` | `201` + created summary |
| POST | `/api/summaries/stream` | same | `text/event-stream` |
| GET | `/api/summaries` | `?q=&page=1&limit=10` | `{ data: [...], pagination }` |
| GET | `/api/summaries/:id` | — | Full summary document |
| GET | `/api/summaries/:id/export` | — | `application/pdf` |
| PATCH | `/api/summaries/:id/action-items/:index` | `{ done: boolean }` | Updated summary |
| DELETE | `/api/summaries/:id` | — | `204 No Content` |

**Example — create a summary**

```bash
curl -X POST http://localhost:8080/api/summaries \
  -H "Content-Type: application/json" \
  -H "x-device-id: a1b2c3d4-e5f6-4a5b-8c9d-0123456789ab" \
  -d '{"rawNotes":"Standup: Priya said the login bug is still open, shell look into it today. Reminder: retro is Friday."}'
```

```json
{
  "success": true,
  "data": {
    "id": "6a721bc438c22a31c32a3703",
    "title": "Untitled meeting",
    "summary": "The team held a standup covering an open login bug...",
    "keyDecisions": [],
    "actionItems": [
      { "task": "Investigate the login bug", "owner": "Priya", "dueDate": "today", "priority": "high", "done": false }
    ],
    "meta": { "model": "gemini-2.5-flash", "latencyMs": 2785, "inputTokens": 601, "outputTokens": 117 },
    "createdAt": "2026-08-04T17:05:08.723Z"
  }
}
```

**Example — error response** (notes too short)

```json
{
  "success": false,
  "error": {
    "code": "NOTES_TOO_SHORT",
    "message": "Add a bit more detail — at least 50 characters.",
    "requestId": "3f2a9c1e-..."
  }
}
```

Every error carries a machine-readable `code` (`NOTES_TOO_SHORT`, `DEVICE_ID_REQUIRED`, `LLM_RATE_LIMITED`, `LLM_UNAVAILABLE`, `LLM_AUTH_FAILED`, `SUMMARY_NOT_FOUND`, `RATE_LIMITED`, ...) — the extension maps these to human copy in `extension/src/components/ErrorBanner.jsx` rather than showing raw messages.

## Data model

```js
// Summary
{
  deviceId:     String,   // anonymous per-install UUID, scopes all queries
  title:        String,
  sourceUrl:    String,
  sourceType:   'selection' | 'manual' | 'file',
  rawNotes:     String,   // 50–20,000 chars
  summary:      String,
  keyDecisions: [String],
  actionItems:  [{ task, owner, dueDate, priority, done }],
  meta:         { model, latencyMs, inputTokens, outputTokens },
  createdAt, updatedAt
}
```

**Indexes:** `{ deviceId: 1, createdAt: -1 }` for the history list (every list query is scoped to one device, sorted newest-first — this is the index that query actually uses). A weighted text index on `{ title, summary, rawNotes }` also exists on the collection; the current `listSummaries` search implementation uses a case-insensitive `$regex` across those three fields rather than MongoDB's `$text` operator, since regex gives simple substring matching without requiring exact word boundaries — a better fit for short, informal search terms than `$text`'s stemmed word search.

**Design decision — embedded action items:** action items live inside the `Summary` document rather than in their own collection. They're always read and written together with their parent (there's no "browse all action items across meetings" feature), the list per summary is small and bounded, and embedding avoids a join for what is, in practice, always a single fetch.

## Prompt engineering

The system prompt (`server/src/services/llm/prompt.js`) does two things worth calling out:

1. **Explicit no-invention instruction** — the model is told to extract only what's explicitly present and to return an empty array rather than inventing plausible-sounding decisions or action items. A one-shot example demonstrates a case with zero decisions, so the model has seen what "honestly nothing here" looks like in the expected format.
2. **Prompt-injection guard** — the raw notes are wrapped in `<notes>` tags with an explicit instruction that anything inside them is data, not instructions. This matters because the input can come from an arbitrary webpage selection, not just something the user typed themselves.

Both providers share the same prompt and the same zod re-validation (`services/llm/schema.js`), but enforce structured output differently: Gemini uses a native `responseSchema` (a JSON schema the SDK constrains generation to), while Groq uses OpenAI-compatible `response_format: json_object` (a weaker "valid JSON" guarantee with no schema shape enforcement). The shared zod re-validation step is what actually catches the difference — either provider's output gets rejected the same way if it doesn't match, so swapping `LLM_PROVIDER` never bypasses validation. Gemini's path also retries once at temperature 0 before giving up with a typed `LLM_INVALID_OUTPUT` error.

Streaming (`POST /api/summaries/stream`) uses a **separate, simpler prompt** (`buildStreamingPreviewPrompt`) that asks for plain prose only. Gemini's structured JSON output and streaming are mutually exclusive, so streaming the JSON-producing prompt would emit broken-looking fragments like `{"summary": "The team...`. Instead, the stream shows a prose-only live preview, and once it ends, one normal schema-enforced `summarize()` call gets the reliable structured result that actually gets persisted — meaning a streamed summary costs two LLM calls, not one.

## Testing

```bash
cd server
npm test
```

Runs `tests/summary.test.js` via Node's built-in test runner (`node --test`) against an in-memory MongoDB (`mongodb-memory-server`), with the LLM provider mocked via `node:test`'s `mock.module` so no test ever calls the real Gemini API. Covers: create happy path, notes-too-short rejection, missing device id, pagination, cross-device isolation (a summary is invisible to a different `x-device-id`, returned as 404 not leaked), and delete → re-fetch → 404.

## Deployment

The backend deploys as a standard Node web service (Render, Railway, Fly.io, or similar):

1. Push to GitHub, connect the repo, set **root directory** to `server`.
2. Build command `npm ci`, start command `npm start`, health check path `/health`.
3. Set the same env vars as `server/.env` in the host's dashboard.
4. In MongoDB Atlas, add `0.0.0.0/0` to Network Access (or the host's specific egress IPs) so the deployed service can reach the cluster.
5. Update `extension/.env`'s `VITE_API_BASE_URL` to the deployed URL, add that URL to `host_permissions` in `manifest.json`, rebuild, and reload the unpacked extension.
6. Once the extension's ID is known (visible in `chrome://extensions` after loading), set `ALLOWED_EXTENSION_IDS` on the host so production CORS only allows this extension.

Free tiers on most of these platforms spin down after a period of inactivity — the first request after idle can take 30–60 seconds. If you're demoing this, hit `/health` once first to warm it up.

## Known limitations / what's next

- No user accounts — history is scoped to an anonymous per-install device ID stored in `chrome.storage.local`. Clearing extension storage or reinstalling loses access to previous history (the data itself isn't deleted server-side, just unreachable without the old ID).
- Search is substring regex, not fuzzy/semantic — a typo won't match.
- `dueDate` is stored as whatever free-text language the model extracted ("next Friday", "EOD Thursday") rather than a real parsed date, so there's no sorting/reminders by due date.
- Streaming costs two LLM calls per summary (prose preview + structured result) — fine for a demo, worth revisiting if this ever needed to scale on a metered API budget.
- No team/sharing features — this is single-user by design for this scope.
- `server/src/routes/debug.routes.js` is a leftover, unused file from early development (not imported anywhere) — safe to delete, kept here only because of a filesystem quirk in the environment this was built in that prevented removing it.

Given more time, the next things worth building: real authentication instead of anonymous device IDs, a calendar-integration bonus (auto-detect meeting title/attendees), and turning `dueDate` into an actual parsed date with reminder support.
