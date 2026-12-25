# AssignCraft

**AssignCraft** is a local-first, offline-capable web application that turns pasted or uploaded raw assignments into print-ready A4 **DOCX** and **PDF** worksheets and guideline sheets.

- **Zero backend, zero accounts, zero tracking:** Parsing, IndexedDB storage, DOCX export (`docx` 9.x), PDF export (`pdfmake` + `pdfjs-dist` live preview), and diagrams (`mermaid` + labelled figures) all run 100% in the browser.
- **Optional Gemini AI:** Bring your own Google AI Studio Authorization key in **Settings** (kept in memory by default or encrypted locally with Web Crypto AES-GCM + PBKDF2).
- **Installable Offline PWA:** Includes `manifest.webmanifest` and an offline-first Service Worker (`/sw.js`).
- **Vercel-Ready Static Export:** Configured with `output: 'export'` in `next.config.ts` and strict CSP / PWA headers in `vercel.json`.

---

## Project Structure

```text
assigncraft/
├── app/                     # Next.js App Router pages (Home, Editor, Settings, Help)
├── components/
│   ├── ui/                  # Soft Neumorphism design system primitives
│   ├── editor/              # Block editor, live PDF preview, Design drawer, Diagram studio, AI & Export
│   └── pwa/                 # Service worker registration, offline banner, install prompt
├── lib/
│   ├── model/               # Strict TypeScript types, Zod schemas, migrations, Classic Academic theme
│   ├── parse/               # Rule-based parser, HTML/DOCX/PDF importers, smart warnings, text-integrity
│   ├── render/              # Shared themeResolver, DOCX builder, PDF builder, PNG watermark canvas
│   ├── storage/             # Dexie IndexedDB, 20-snapshot autosave, AES-GCM crypto, backup/restore
│   ├── diagrams/            # Mermaid strict renderer (300 dpi PNG) & Labelled Figure Practice Mode
│   └── ai/                  # Optional @google/genai Interactions API client, prompts & Zod guards
├── public/                  # PWA manifest, Service Worker, vector icons
├── tests/                   # Vitest unit tests, Playwright E2E test, real assignment fixtures (7–11)
├── next.config.ts           # Static export config
├── vercel.json              # Vercel build, outputDirectory ("out"), CSP & PWA headers
└── package.json             # Pinned dependencies & scripts
```

---

## Run Locally (Antigravity IDE / VS Code / Cursor)

**Prerequisites:** Node.js `>= 20.9.0` and `npm`.

```bash
# 1. Unzip and open the assigncraft folder in your IDE
cd assigncraft

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open `http://localhost:3000`.

---

## Scripts & Verification

```bash
npm run typecheck   # Strict TypeScript check (tsc --noEmit)
npm run lint        # ESLint check
npm test            # Run Vitest unit tests (parser, text-integrity, warnings, migrations, render)
npm run build       # Build static export into ./out
npm run test:e2e    # Run Playwright E2E tests (360px, 900px, 1440px)
```

---

## Deploy to Vercel

1. Push the `assigncraft` folder to a GitHub/GitLab/Bitbucket repository (or drag/import into Vercel).
2. Vercel automatically reads `vercel.json` (`framework: "nextjs"`, `buildCommand: "npm run build"`, `outputDirectory: "out"`).
3. No environment variables or API keys are required on Vercel. Click **Deploy**.
