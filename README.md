# CreditWise AI

CreditWise AI is a beginner-friendly credit education and tracking app. It helps people understand their entered credit information, plan bill payments, explore repayment scenarios, and build useful financial habits. Scores and calculations are educational; the app does not connect to credit bureaus or lenders.

## Features

- **Overview** — See your entered score, credit usage, payment history, accounts, and plan progress.
- **Credit Health** — Enter cards, balances, loans, payment history, and other profile details.
- **What-If Simulator** — Explore how repayment scenarios affect balances and utilization.
- **Payment Tracker** — Add, edit, delete, and mark bills paid; see monthly dues, overdue totals, upcoming payments, and the next reminder.
- **Improvement Plan** — Review practical tasks generated from your saved profile.
- **Credit Habits** — Track recurring habits and progress.
- **Learn** — Read short lessons and complete quizzes.
- **AI Coach** — Ask questions using a locally hosted Ollama model.

The sidebar also has a separate Settings area and a **Take a Tour** option. New workspaces see a welcome introduction and an eight-step tour; completion is saved with the workspace so it does not appear on every login.

## Technology

- React 19 and Vite
- Node.js and Express
- Local JSON workspace storage
- Ollama for optional local AI responses

```mermaid
flowchart LR
  Browser[React + Vite browser app] -->|REST API| Server[Node.js + Express]
  Server -->|workspace data| Store[(Local JSON store)]
  Server -->|chat context| Ollama[Local Ollama model]
```

The AI Coach conversation is held in React memory and is sent to the server only as context for a chat request. It is not written to the workspace store and clears when the page is refreshed or the user signs out.

## Requirements

- Node.js 20.19 or newer
- Ollama installed and running to use AI Coach
- The `qwen2.5:3b` model pulled locally to receive AI responses

The rest of the application, including saved payment tracking, can run without Ollama.

## Run locally

### 1. Start the backend

```powershell
cd server
npm install
Copy-Item .env.example .env
npm run dev
```

By default, the API listens on `http://127.0.0.1:5000`.

### 2. Start the frontend

In another terminal:

```powershell
cd client
npm install
Copy-Item .env.example .env
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

### 3. Enable AI Coach (optional)

Start Ollama, then pull the configured model:

```powershell
ollama pull qwen2.5:3b
```

Do not start a second Ollama service if the desktop application is already running it.

## Configuration

**`server/.env.example`**

- `PORT` — API port; defaults to `5000`.
- `OLLAMA_URL` — Ollama API URL; defaults to `http://127.0.0.1:11434`.
- `OLLAMA_MODEL` — Model name; defaults to `qwen2.5:3b`.
- `CLIENT_ORIGIN` — Comma-separated allowed browser origins.
- `DATA_FILE` — Optional path to the local JSON workspace store.

**`client/.env.example`**

- `VITE_API_URL` — Backend base URL; defaults to `http://localhost:5000`.

Workspace data is stored locally in `server/data/creditwise-store.json` by default. Local environment files and workspace JSON files are excluded by `.gitignore`; the `.env.example` templates are safe configuration examples.

## Development checks

From `client/`:

```powershell
npm run lint
npm run build
node --test src/utils/paymentSummary.test.js
```

From `server/`, run `npm start` for a non-watch backend process.

## Limitations

- CreditWise is an educational tool, not a credit bureau, lender, or financial adviser.
- Credit scores and scenario estimates are not official bureau scores and do not guarantee a lending decision or score change.
- No live bank, lender, or credit-bureau integration is included.
- Payment reminders are shown in the app; no SMS, email, or push notifications are sent.
- Local JSON storage is intended for development and single-machine use, not production-scale deployment.
