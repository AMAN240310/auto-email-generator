# AI Email Triage

A self-hosted inbox tool that pulls your emails over IMAP, uses Gemini to
categorise each one, writes an AI summary and urgency score, and drafts replies
for you to review before sending.

## Quick start

### 1. Gmail setup
- Enable 2-Step Verification on your Google account
- Create an App Password at https://myaccount.google.com/apppasswords
- Enable IMAP: Gmail Settings → Forwarding and POP/IMAP → Enable IMAP

### 2. Backend
```bash
cd backend
cp .env.example .env       # fill in GEMINI_API_KEY + EMAIL_USER/PASS
npm install
npm run dev
```
Backend starts on http://localhost:5000

### 3. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open http://localhost:5173

### 4. First run
1. Click **Sync inbox** — fetches your 25 most recent emails
2. Triage runs automatically in the background (watch the backend logs)
3. Click any email to read it, see the AI summary, generate/edit a reply
4. With DRY_RUN=true (default), "Send" only logs — safe for testing

Set DRY_RUN=false in backend/.env when you're ready to send real replies.

### Docker (optional)
```bash
cp backend/.env.example backend/.env   # fill in your values
docker compose up -d --build
```

## Key settings (backend/.env)
| Variable | Default | Notes |
|---|---|---|
| GEMINI_MODEL | gemini-1.5-flash | Use flash — pro models have near-zero free quota |
| TRIAGE_BATCH_SIZE | 10 | Emails per Gemini call |
| SYNC_INTERVAL_MINUTES | 5 | Background polling interval |
| DRY_RUN | true | Keep true until you've tested everything |

## Troubleshooting
- **Gmail auth errors** — use an App Password, not your regular password
- **429 from Gemini** — the code auto-retries with backoff; if persistent, lower TRIAGE_BATCH_SIZE
- **Nothing shows after sync** — check the backend console for IMAP errors
- **Outlook** — use IMAP host `outlook.office365.com`, port 993
