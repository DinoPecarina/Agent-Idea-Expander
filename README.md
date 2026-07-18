# Agent Idea Expander

Agent Idea Expander turns a rough software idea into a structured, reviewable specification for agent-driven development.

Instead of immediately asking a coding agent to build from an incomplete prompt, you refine the idea through conversation while the application maintains a live project brief. It then produces a specification, a Codex-ready prompt, an implementation plan, open questions, machine-readable JSON, and a requirement audit.

## Why it exists

Coding agents are effective when requirements are explicit. They are much less reliable when they must guess the intended users, workflows, constraints, edge cases, or definition of done.

This project helps surface those decisions before implementation begins. It distinguishes confirmed requirements from inferred behavior and proposed defaults so generated text does not silently become approved scope.

## Features

- Conversational project discovery backed by the OpenAI API.
- A live, editable brief covering users, workflows, architecture, security, testing, deployment, and other implementation concerns.
- Project-type-aware planning that shows relevant sections and priorities for web apps, APIs, CLIs, extensions, automation, libraries, mobile apps, and desktop apps.
- Field-focused refinement and soft locks for decisions that should remain stable.
- Inline explanations for suggested questions without changing or refreshing the suggestions.
- Collapsible Live Brief fields with persistent compact summaries for sections planned later.
- A readiness score that flags missing or vague requirements.
- Stable requirement IDs with provenance: `confirmed`, `inferred`, or `proposed`.
- Acceptance criteria and verification guidance for each functional requirement.
- A specification audit with traceability, quality warnings, risks, and unresolved questions.
- Copyable and downloadable Markdown and JSON artifacts.
- Local browser persistence for work in progress.
- A local fallback mode when an OpenAI key is not configured.

## Technology

| Layer | Technology |
| --- | --- |
| Frontend | React 19 and Vite |
| Backend | Node.js and Express |
| AI integration | OpenAI JavaScript SDK and Responses API |
| Persistence | Browser `localStorage` |
| Tests | Node.js test runner |

The browser communicates only with the local Express backend. OpenAI requests are made by the backend so the API key is never included in frontend JavaScript.

## Requirements

- Node.js `20.19.0` or newer. Node.js 22 LTS is recommended.
- npm, included with Node.js.
- An OpenAI API key for AI-backed refinement.

If you use `nvm`, the included `.nvmrc` selects Node.js 22:

```bash
nvm use
```

## Quick start

### 1. Clone and install

```bash
git clone <repository-url>
cd AgentIdeaExpander
npm ci
```

Use `npm install` instead of `npm ci` only when intentionally updating dependencies.

### 2. Create your local environment file

macOS or Linux:

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and replace the placeholder with your own key:

```dotenv
OPENAI_API_KEY=sk-your-key-here
OPENAI_MODEL=gpt-5.2
PORT=8787
```

Create an API key from the [OpenAI API keys page](https://platform.openai.com/api-keys). API usage is billed separately from a ChatGPT subscription.

The application can start without `OPENAI_API_KEY`, but it will use a simpler rule-based refinement fallback.

### 3. Start the application

```bash
npm run dev
```

The command starts both services:

- Frontend: [http://127.0.0.1:5179](http://127.0.0.1:5179)
- Backend API: [http://127.0.0.1:8787/api/health](http://127.0.0.1:8787/api/health)

The header displays the configured model when OpenAI refinement is available. If it displays **Local fallback**, see the troubleshooting section below.

## How to use it

1. Describe the software you want to build in rough terms in **Refine The Idea**.
2. Answer the suggested follow-up questions. The assistant updates the **Live Brief** as the conversation becomes more specific.
3. Edit any brief field directly when you already know the exact wording.
4. Select the target icon beside a field to make it the current refinement topic.
5. Use a soft lock to tell the assistant to preserve an agreed direction unless you explicitly change it.
6. Use the question-mark button beside a suggestion to understand why the decision matters without replacing the suggestion list.
7. Collapse unused brief fields to keep the active planning area compact; targeting a collapsed field reopens it automatically.
8. Review the readiness indicators and resolve missing or low-quality requirements.
9. Open **Audit** and check which requirements are confirmed, inferred, or merely proposed.
10. Review and export the artifact you need.

## Generated artifacts

| Output | Purpose |
| --- | --- |
| **Spec** | Human-readable project specification with scope, requirements, risks, acceptance criteria, and verification. |
| **Audit** | Requirement provenance, quality scores, traceability, warnings, and unresolved decisions. |
| **Codex** | A prompt bundle ready to give to a coding agent in the target repository. |
| **Tasks** | A suggested implementation sequence derived from the brief. |
| **Questions** | Remaining questions that should be resolved before autonomous implementation. |
| **JSON** | Structured project data for integrations or additional tooling. |

Proposed defaults and inferred requirements should be reviewed before being treated as binding implementation scope.

## Available commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the frontend and backend in watch mode. |
| `npm run dev:client` | Start only the Vite frontend. |
| `npm run dev:server` | Start only the Express backend. |
| `npm test` | Run specification-engine regression tests. |
| `npm run security:check` | Scan shareable project files for likely committed credentials. |
| `npm run check` | Run the secret scan, syntax checks, tests, and production build. |
| `npm run build` | Create the production frontend bundle in `dist/`. |
| `npm run preview` | Preview the production frontend bundle locally. |

Before opening a pull request, run:

```bash
npm run check
```

## Project structure

```text
AgentIdeaExpander/
├── server/
│   ├── index.js          # Express API and OpenAI refinement
│   └── specEngine.js     # Brief analysis and artifact generation
├── src/
│   ├── main.jsx          # React application
│   └── styles.css        # Application styles
├── scripts/
│   └── check-secrets.js  # Local credential leak check
├── test/
│   └── specEngine.test.js
├── .env.example
├── vite.config.js
└── package.json
```

## Environment variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `OPENAI_API_KEY` | Recommended | None | Enables OpenAI-backed project refinement. |
| `OPENAI_MODEL` | No | `gpt-5.2` | Model used by the backend refinement request. |
| `PORT` | No | `8787` | Local Express API port. Update the Vite proxy too if this changes. |

Restart `npm run dev` after changing `.env`.

## Security and privacy

- Never put a real credential in `.env.example`, source code, frontend variables, screenshots, or commits.
- `.env` is ignored by Git and is the intended location for a local development key.
- OpenAI calls remain on the Express backend; the frontend receives only the generated response.
- When OpenAI refinement is enabled, the current brief and recent conversation are sent to the OpenAI API. Do not enter information you are not authorized to send.
- If a key is accidentally committed or shared, revoke it and create a replacement. Removing it from the latest commit does not remove it from Git history.

See OpenAI's [API key safety recommendations](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety) for additional guidance.

## Troubleshooting

### The header says `Local fallback`

1. Confirm that `.env` exists in the project root.
2. Confirm that `OPENAI_API_KEY` contains your key and not the example placeholder.
3. Stop and restart `npm run dev`.
4. Open [the API health endpoint](http://127.0.0.1:8787/api/health) and confirm that `aiConfigured` is `true`.

Do not paste the key into the browser console or frontend code while troubleshooting.

### The project does not start after cloning

Check the Node.js version:

```bash
node --version
```

Use Node.js `20.19.0+`, remove any partial install, and run `npm ci` again.

### A port is already in use

The default frontend and backend ports are `5179` and `8787`. Stop the process using the conflicting port. If you change the backend port, update both `PORT` in `.env` and the proxy target in `vite.config.js`.

## Current scope

This is an actively developed local-first prototype. Drafts are stored in the current browser rather than in user accounts or a shared database. The generated audit improves specification discipline, but it does not replace engineering review or guarantee that every inferred requirement is correct.
