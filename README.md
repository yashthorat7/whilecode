# 🚀 WhileCode: Competitive Programming IDE

![WhileCode Dashboard](./README-img.png)

**WhileCode** is an AI-powered competitive programming workspace built for fast C/C++ problem solving, test-case iteration, and distraction-free algorithm practice.

[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org/) [![React](https://img.shields.io/badge/React-19-blue?logo=react)](https://reactjs.org/) [![TailwindCSS](https://img.shields.io/badge/TailwindCSS-4.0-38B2AC?logo=tailwind-css)](https://tailwindcss.com/) [![Editor](https://img.shields.io/badge/Editor-Monaco-blue)](https://github.com/suren-atoyan/monaco-react) [![AI](https://img.shields.io/badge/AI-Groq_LPU-f55036?logo=groq)](https://groq.com/)

---

## ✨ Features & Highlights

### ⚡ C/C++ Competitive Runtime

- **Automatic Wrapper Injection**: Wraps your solution with `CPP_INPUT_HELPERS`, `ListNode`, and `TreeNode` definitions so you can focus on algorithm logic without `#include` or `int main()` boilerplate.
- **Flexible Input Parsing**: Parses arrays, matrices, and delimiter-separated inputs directly from the test-case rows.
- **Function & Class Harnesses**: Supports both standalone function solutions and stateful class-based problems.
- **Compact Constant-Height I/O Rows**: Fixed-height (`2.5em`) single-line monospace Input and Output rows stay aligned 1:1 with horizontal scrolling for long outputs.

### 🤖 Algorithm Mentor (Powered by Groq LPUs)

- **2-Layer Routing**: Deterministic Layer 1 routing (`classifyLocally`) handles problem loads (e.g., `"LeetCode 7"`), test-case additions, quick Q&A/hints, code edits, and notes edits in **0ms with zero extra API calls**. A lightweight Layer 2 LLM router runs only for ambiguous prompts.
- **Clarifying Questions**: When a prompt is ambiguous or missing details, the mentor asks one concise clarifying question and leaves your code, notes, and test cases untouched instead of guessing.
- **Model Tiering & Resilience**: Uses `openai/gpt-oss-20b` for fast queries, `openai/gpt-oss-120b` for problem setup, debugging, and code generation, and `qwen/qwen3.8-27b` as fallback—with `Retry-After` handling, `401`/`403` short-circuiting, and strict timeout/`max_tokens` guards.
- **One-Prompt Problem Setup**: Asking for `"LeetCode 7"` or `"Codeforces 4A"` populates structured **Notes** (goal, I/O format, constraints, assumptions, hints—no spoilers), a **starter code template**, and **4 test cases (max 5)** mixing standard examples with tricky edge cases.
- **Per-Tab Context Memory**: Each tab stores its own isolated chat history and rolling summary in `localStorage`, with stale tab-switch guards so in-flight responses never overwrite another tab.
- **Complexity Breakdown**: Reports explicit Big-O metrics (`T: O(...) | S: O(...)`) when analyzing or writing code.

### 📝 Live Markdown Notes & Productivity

- **Live Markdown + Safe Inline SVG**: Switch between rendered Markdown (`md`) and raw editing (`raw`), with sanitized inline monochrome `<svg>` diagram support that adapts to dark and light themes.
- **Ctrl+Scroll Per-Panel Font Sizing**: Hold `Ctrl`/`Cmd` and scroll over `Editor`, `Input/Output`, `Notes`, or `AI Chat` to resize that panel independently (`10–24px`), persisted in `localStorage`.
- **Built-in Timer & Shortcuts**: Integrated session timer (`start` / `pause` / `reset`) and keyboard shortcut overlay, controllable manually or via AI chat commands.

### 💻 Multi-Tab Editor & Responsive Layout

- **Full Monaco Support**: VS Code's editor engine with syntax highlighting, formatting, autocomplete, and native `Ctrl+Z`/`Ctrl+Y` commands.
- **Drag-and-Drop Tabs**: Manage multiple solutions with `@dnd-kit` reordering, `.zip` export (`jszip`), and full `localStorage` persistence.
- **Desktop & Mobile Views**: Dedicated responsive layouts with touch-friendly `ResizeHandle` panes for switching cleanly between code, I/O, notes, and AI chat.

---

## ⌨️ Keyboard Shortcuts

| Shortcut (Windows/Linux) | Shortcut (macOS) | Action |
| --- | --- | --- |
| `Ctrl + /` | `Cmd + /` | Toggle keyboard shortcuts overlay |
| `Ctrl + ]` | `Cmd + ]` | Toggle right sidebar (Notes & AI) |
| `Ctrl + J` | `Cmd + J` | Toggle bottom Input / Output dock |
| `Ctrl + Enter` | `Cmd + Enter` | Run code against test cases |
| `Ctrl + S` | `Cmd + S` | Toggle export / save modal |
| `Ctrl + K` | `Cmd + K` | Focus AI chat composer |
| `Ctrl + Shift + L` | `Cmd + Shift + L` | Toggle dark / light theme |
| `Ctrl + Shift + M` | `Cmd + Shift + M` | Toggle Notes MD / Raw mode |
| `Ctrl + Shift + E` | `Cmd + Shift + E` | Collapse / expand Notes panel |
| `Ctrl + Shift + A` | `Cmd + Shift + A` | Collapse / expand AI panel |
| `Esc` | `Esc` | Close overlay or exit active edit block |

---

## 🛠 Tech Stack

### Frontend

- **Framework**: React 19
- **Styling**: Tailwind CSS v4 (dark/light themes)
- **Editor**: Monaco Editor (`@monaco-editor/react`)
- **Interactions & Export**: `@dnd-kit` (sortable tabs), `jszip` (export)
- **Icons**: Lucide React

### Backend

- **Framework**: Next.js 15 (App Router & API Routes)
- **AI Inference**: Groq Cloud API (`openai/gpt-oss-20b` fast / `openai/gpt-oss-120b` heavy / `qwen/qwen3.8-27b` fallback)
- **Execution Pipeline**: Godbolt (primary) → Wandbox (fallback) → local `g++`/`gcc` fallback in dev (or when `ENABLE_LOCAL_COMPILER=true`)

---

## 📂 Project Structure

```text
whilecode/
├── app/
│   ├── api/
│   │   ├── ai/route.js            # 2-layer routed Groq AI mentor endpoint
│   │   └── compile/route.js       # Godbolt + Wandbox + local g++/gcc executor
│   ├── components/
│   │   ├── ide/
│   │   │   ├── CodeEditor.js      # Monaco wrapper
│   │   │   ├── desktop/           # Desktop workspace (AiChatPanel, EditorPanel, NotesPanel, SaveModal, ShortcutsModal, SidePanels, TabBar, Toolbar)
│   │   │   ├── mobile/            # Mobile workspace (EditorPanel, InputPanel, OutputPanel, SidePanels, TabBar)
│   │   │   └── shared/            # InputList, LiveMarkdownEditor, OutputList
│   │   └── ui/                    # Button, Panel, ResizeHandle, SegmentedButton, Tab
│   ├── hooks/
│   │   ├── useAiAssistant.js      # Timeout-safe AI client & action dispatcher
│   │   ├── useCodeExecution.js    # Compile/run pipeline hook
│   │   ├── usePanelFontSizes.js   # Ctrl+scroll per-panel font sizing
│   │   ├── useTabs.js             # Tab & per-tab chat memory persistence
│   │   ├── useTheme.js            # Dark/light theme toggle
│   │   └── useTimer.js            # Built-in session timer state
│   ├── utils/
│   │   ├── aiPrompts.js           # Structured system, router & summarizer prompts
│   │   ├── codeTemplate.js        # C++ I/O & data-structure wrapper
│   │   ├── constants.js           # Defaults, language options & storage keys
│   │   ├── errorFormatter.js      # Compiler/runtime error cleanup
│   │   ├── safeMarkup.js          # Safe inline SVG/HTML sanitization
│   │   └── shortcuts.js           # Keyboard shortcut registry
│   ├── globals.css                # Tailwind v4 styles & theme tokens
│   ├── layout.js                  # Root layout
│   └── page.js                    # Main IDE entry
├── public/
│   ├── favicon.png                # App icon
│   └── fonts/
│       └── FiraCode-VariableFont_wght.ttf
├── .env.example                   # Environment template (GROQ_API_KEY)
└── package.json                   # Scripts & dependencies
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: v18.0 or higher
- **Git**
- **Groq API Key**: Required for the AI mentor (free key at [Groq Console](https://console.groq.com/keys))

### Installation

1. **Clone the repository**:

   ```bash
   git clone https://github.com/yashthorat7/whilecode.git
   cd whilecode
   ```

2. **Install dependencies**:

   ```bash
   npm install
   ```

3. **Configure environment variables**: Copy `.env.example` to `.env.local` and add your key:

   ```env
   GROQ_API_KEY=your_groq_api_key_here
   ```

   Optional overrides:
   - `GROQ_MODEL` — prepend a custom Groq model to both fast and heavy fallback chains.
   - `ENABLE_LOCAL_COMPILER=true` — allow local `g++`/`gcc` fallback in production (enabled automatically in dev).

### Running Locally

```bash
npm run dev
```

Open `http://localhost:3000`.

---

## 📡 API Reference

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/ai` | 2-layer routed AI mentor (`openai/gpt-oss-20b` / `openai/gpt-oss-120b` / `qwen/qwen3.8-27b`) supporting problem setup, clarifying questions, code/notes edits, hints, and UI commands. |
| `POST` | `/api/compile` | Executes C/C++ code via Godbolt (primary), Wandbox (fallback), or local `g++`/`gcc` fallback in dev. |

---

## 🔒 License & Usage

This project is **Proprietary and Confidential**. All rights reserved. Unauthorized copying, distribution, or use of this codebase is strictly prohibited. For access or inquiries, please contact the repository owner.

---

### ❤️ Developed By

### 👨‍💻 **Yash Thorat**

Feel free to suggest improvements or report issues!

⭐ **Don't forget to star this repository if you find it useful!**
