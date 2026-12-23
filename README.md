# 🚀 WhileCode: The Ultimate Competitive Programming IDE

![WhileCode Dashboard](./README-img.png)

**WhileCode** is an elite, AI-powered competitive programming workspace engineered specifically for high-performance algorithm solving and logic mastery. Designed around instant execution, strict memory limits, and seamless test-case management, it transforms standard algorithmic grinding into a lightning-fast premium experience with deep C++ runtime support.

[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org/) [![React](https://img.shields.io/badge/React-19-blue?logo=react)](https://reactjs.org/) [![TailwindCSS](https://img.shields.io/badge/TailwindCSS-4.0-38B2AC?logo=tailwind-css)](https://tailwindcss.com/) [![Editor](https://img.shields.io/badge/Editor-Monaco-blue)](https://github.com/suren-atoyan/monaco-react) [![AI](https://img.shields.io/badge/AI-Groq_LPU-f55036?logo=groq)](https://groq.com/)

---

## ✨ Features & Highlights

### ⚡ Professional CP Runtime

- **LeetCode Template Injection**: An industrial-strength C++ wrapper that transparently parses and processes notoriously tricky structs like `ListNode` and `TreeNode` out of the box.
- **Contest-Ready I/O**: Custom `read<T>` helpers inherently resolve arrays, matrices, and tightly-packed complex delimiters automatically.
- **Object-Oriented Harness**: Smartly detects standalone function questions versus stateful class queries (e.g., LRU Cache) and dynamically mocks the respective sequence of commands.

### 🤖 Ultra-Fast Algorithm Mentor (Powered by Groq LPUs)

- **Smart 2-Layer Routing**: Instant deterministic Layer 1 routing (`classifyLocally`) handles problem loads (e.g. `"LeetCode 7"`), test-case additions, quick Q&A/hints, code edits, and notes edits in **0ms with zero extra API calls**. A lightweight Layer 2 LLM router runs only for genuinely ambiguous prompts.
- **Model Tiering & Rate-Limit Resilience**: Automatically picks fast Groq models (`openai/gpt-oss-20b`) for quick queries and heavy models (`openai/gpt-oss-120b`) for problem setup, debugging, and code generation, with `Retry-After` handling, `401`/`403` short-circuiting, and strict `max_tokens` / timeout guards.
- **One-Prompt Problem Setup**: Typing `"LeetCode 7"` or `"Codeforces 4A"` directly fills structured **Notes** (goal, I/O format, constraints, assumptions, hints — no spoilers), a **starter code template**, and **4 test cases (max 5)** combining standard examples with tricky Submit-failing edge cases.
- **Per-Tab Context Memory**: Each tab keeps its own isolated chat history and rolling summary in `localStorage`, with stale tab-switch guards so in-flight AI responses never overwrite the wrong editor.
- **Complexity Focus**: Breaks down your algorithmic code into explicit Big-O metrics ($T: O(N)$, $S: O(1)$).

### 📝 Live Markdown Notes & Productivity

- **Live Markdown Editor**: Switch seamlessly between rendered Markdown (`md`) and raw editing (`raw`), with support for safe inline monochrome `<svg>` diagrams that adapt to dark and light themes.
- **Ctrl+Scroll Per-Panel Font Sizing**: Hold `Ctrl`/`Cmd` and scroll over any panel (`Editor`, `Input/Output`, `Notes`, `AI Chat`) to resize that panel independently (`10–24px`), persisted automatically.
- **Built-in Timer & Shortcuts**: Integrated session timer (`start`/`pause`/`reset`) and keyboard shortcut overlay, all controllable manually or via AI chat commands.

### 💻 Rapid Algorithm Implementation

- **Full Monaco Support**: VS Code's core editor with fast autocomplete, snippet injection, formatting, and real `Ctrl+Z`/`Ctrl+Y` editor commands.
- **Contest Tab Management**: Handle up to 12 simultaneous solutions with drag-and-drop reordering (`@dnd-kit`), intelligent naming, and full `localStorage` persistence.

### 📱 Adaptive Mobile Execution

- **Responsive Split-Screen**: Custom-built touch-native `ResizeHandle` allows real-time execution outputs alongside your solution buffers.
- **Tabbed Analytics**: Instantly pivot between algorithmic hints, constraints, and test outputs without wasting pixel space on mobile.

---

## 🛠 Tech Stack

### Frontend

- **Framework**: React 19
- **Styling**: Tailwind CSS v4 (Premium Dark/Light competitive themes)
- **Editor Core**: Monaco Editor (@monaco-editor/react)
- **State Management**: Custom React Hooks optimized for zero-latency DOM updates
- **Interactions**: @dnd-kit for seamless drag-and-drop tab manipulation
- **Icons**: Lucide React

### Backend

- **Framework**: Next.js 15 (App Router & API Routes)
- **AI Inference Engine**: Groq Cloud LPU API (`openai/gpt-oss-20b` fast / `openai/gpt-oss-120b` heavy, fallback `qwen/qwen3.8-27b`)
- **Execution Pipeline**: Godbolt (primary) + Wandbox (fallback) free remote C/C++ executors, with local `g++`/`gcc` fallback in dev
- **Data Parsing**: Advanced internal abstractions and regex logic for standard output streams

---

## 📂 Project Structure

```text
whilecode/
├── app/                  # Next.js App Router
│   ├── api/              # API Routes
│   │   ├── ai/           # Groq Algorithm Mentor proxy routes
│   │   └── compile/      # Remote execution environments
│   ├── components/       # UI Directory
│   │   ├── ide/          # Workspace structure (EditorPanel, Output, etc.)
│   │   └── ui/           # Drag blocks and boundary elements
│   ├── hooks/            # Core Memory & Event Logic
│   │   ├── useAiAssistant.js    # Timeout-safe AI client
│   │   ├── usePanelFontSizes.js # Ctrl+scroll per-panel font sizing
│   │   ├── useTabs.js           # Tab & per-tab chat memory persistence
│   │   ├── useTheme.js          # Dark/light theme toggle
│   │   ├── useTimer.js          # Session timer state
│   │   └── useCodeExecution.js  # Standard Execution Pipeline
│   ├── utils/            # Configurations & CP Wrappers
│   │   ├── aiPrompts.js         # Compact structured AI prompts
│   │   ├── codeTemplate.js      # The transparent C++ I/O wrapper
│   │   ├── constants.js         # Global constants & storage keys
│   │   ├── safeMarkup.js        # Safe inline SVG/HTML sanitization
│   │   └── shortcuts.js         # Keyboard shortcuts registry
│   ├── globals.css       # Raw Tailwind styling
│   └── page.js           # Launch environment
├── public/               # Essential SVGs and Typographies
└── package.json          # Dependency Manifest
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: v18.0 or higher.
- **Git**: For version tracking.
- **Groq API Key**: Essential for the Algorithmic Mentor (obtain a free key from [Groq Console](https://console.groq.com/keys)).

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

3. **Setup Environment Variables**: Create a `.env.local` file in the root directory:
   ```env
   GROQ_API_KEY=your_groq_api_key_here
   ```

### Running the Environment

1. **Start the local host**:

   ```bash
   npm run dev
   ```

2. Access the workspace at `http://localhost:3000`.

---

## 🧩 Detailed System Overview

### 💡 Competitive Analysis Layer

To ensure the AI operates as an advanced CP mentor rather than an answer-spitting bot, the system prompt aggressively structures output. It mandates:

- **Notes & Problem Setup**: Clean Markdown notes conveying the goal, I/O format, constraints, assumptions, examples, and brief hints (with inline monochrome `<svg>` diagrams when helpful) — no solution spoilers.
- **Test Cases**: Curated sets of **4 test cases (max 5)** combining standard examples with tricky edge cases that commonly fail on Submit.
- **Complexity Analysis**: Explicit Big-O metrics ($T: O(N)$, $S: O(1)$) whenever code is analyzed or written.

### ⚡ Zero-Latency Workflow

To mirror local execution environments, WhileCode relies entirely on client-side memory handling combined with browser `localStorage`. This eradicates database latency when injecting custom test cases, copying snippets, or navigating deep file structures mid-submission.

### 📐 How the Code Wrapper Excels

WhileCode doesn't just evaluate raw text; it builds a full compilation envelope around your C++ logic.

- **Automatic Helper Injection**: Overrides native formatting via `CPP_INPUT_HELPERS` allowing you to drop `[[1,2],[3,4]]` straight into a vector without custom parsing.
- **Data Structure Mocking**: Essential for graph navigation, ships pre-loaded with native implementations of `ListNode` and `TreeNode`.
- **Intelligent I/O Binding**: Visual blocks in the UI are transparently serialized into standard inputs, allowing seamless parsing without `#include` bloat or `int main()` overhead.

---

## 🏗 Component Breakdown

### Core Subsystems

- **TabBar & Tabs**: Powered by `@dnd-kit`. Manages aggressive context switching and intelligent naming extraction to keep workspaces clean.
- **EditorPanel**: Suspends the Monaco dependency in an optimized `<Panel>` tag, guaranteeing 60FPS scrolling and deep syntactic intellisense.
- **ResizeHandle**: Provides native split-screen manipulation for touch displays by executing `pointer-events: none` optimizations to stop accidental DOM highlights during intense refactors.
- **SidePanels**: Groups Notes, Test Cases, and the AI Mentor interface together for rapid comparison and testing feedback loops.

---

## 📡 API Reference

### 🤖 Mentor Endpoint

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/ai` | 2-layer routed AI mentor (fast/heavy Groq models, problem setup, code review, hints, UI commands). |

### 🔨 Compilation Endpoint

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/compile` | Executes C/C++ code via Godbolt (primary), Wandbox (fallback), or local `g++`/`gcc` in dev. |

---

## 🔒 License & Usage

This project is **Proprietary and Confidential**. All rights reserved. Unauthorized copying, distribution, or use of this codebase is strictly prohibited. For access or inquiries, please contact the repository owner.

---

### ❤️ Developed By

### 👨‍💻 **Yash Thorat**

Feel free to suggest improvements, or report issues!

⭐ **Don't forget to star this repository if you find it useful!**
