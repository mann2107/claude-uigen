# AGENTS.md

THis is Agents md

## Commands

```bash
# Install dependencies, generate Prisma client, and run migrations (first-time setup)
npm run setup

# Start development server (Next.js with Turbopack)
npm run dev

# Run all tests
npm test

# Run a single test file
npx vitest run src/components/chat/__tests__/ChatInterface.test.tsx

# Lint
npm run lint

# Build for production
npm run build

# Reset database (destructive)
npm run db:reset
```

> **Do not run `npm audit fix`** — dependencies are pinned to compatible versions; audit fix can break them.

## Environment

Copy `.env` and set `ANTHROPIC_API_KEY`. Without a real key (or if the placeholder `your-api-key-here` is left), the app falls back to `MockLanguageModel` in `src/lib/provider.ts`, which returns canned component responses without calling Claude.

## Architecture

### Virtual File System
The core abstraction is `VirtualFileSystem` (`src/lib/file-system.ts`) — an in-memory tree of `FileNode` objects. All AI-generated code lives here, never on disk. The VFS supports CRUD, rename (with recursive path updates), and serialization/deserialization to/from plain JSON for persistence and network transport.

### AI Generation Pipeline
1. The chat API route (`src/app/api/chat/route.ts`) receives messages plus the serialized VFS state from the client.
2. It reconstructs a `VirtualFileSystem`, then calls `streamText` (Vercel AI SDK) with two tools:
   - **`str_replace_editor`** (`src/lib/tools/str-replace.ts`) — create files, str_replace, insert, view
   - **`file_manager`** (`src/lib/tools/file-manager.ts`) — rename or delete files
3. The model is `claude-haiku-4-5` (set in `src/lib/provider.ts`). Tool calls mutate the VFS on the server; `onFinish` persists the updated VFS + messages to the database for authenticated users.
4. The system prompt (`src/lib/prompts/generation.tsx`) instructs the model to always create `/App.jsx` as the entry point and use `@/` aliases for local imports.

### Live Preview
`PreviewFrame` (`src/components/preview/PreviewFrame.tsx`) triggers on `refreshTrigger` from `FileSystemContext`. It calls `createImportMap` in `src/lib/transform/jsx-transformer.ts`, which:
1. Transforms every `.jsx/.tsx/.ts/.js` file with `@babel/standalone` (runtime: automatic).
2. Creates blob URLs for each transformed file.
3. Builds an ES module import map with both absolute paths, relative paths, `@/` aliases, and extension-less variants.
4. Routes third-party package imports (non-relative, non-`@/`) through `esm.sh`.
5. Creates placeholder stub modules for missing local imports to avoid breaking the preview.

The final HTML (`createPreviewHTML`) is injected into a sandboxed `<iframe srcdoc>` with `allow-scripts allow-same-origin allow-forms`. Tailwind CSS is loaded via CDN inside the preview.

### React Context Layers
- **`FileSystemContext`** (`src/lib/contexts/file-system-context.tsx`) — owns the `VirtualFileSystem` instance, `selectedFile`, and `refreshTrigger`. Exposes `handleToolCall` which applies `str_replace_editor` and `file_manager` tool calls to the VFS client-side (mirroring what the server does).
- **`ChatContext`** (`src/lib/contexts/chat-context.tsx`) — wraps Vercel AI SDK's `useChat`, wires `onToolCall` to `FileSystemContext.handleToolCall`, and tracks anonymous work in `sessionStorage` via `src/lib/anon-work-tracker.ts`.

### Routing & Auth
- `/` — anonymous users see `MainContent` directly; authenticated users are redirected to their most recent project (or a newly created one).
- `/[projectId]` — loads project messages and VFS data from the database, hydrates both contexts.
- Auth uses JWT in an HttpOnly cookie (`src/lib/auth.ts`, signed with `jose`). No OAuth — email/password only with `bcrypt`.
- `src/middleware.ts` guards routes if needed.

### Persistence
Prisma with SQLite (`prisma/dev.db`). The `Project` model stores `messages` and `data` as JSON strings — `data` is the serialized `VirtualFileSystem` (output of `fileSystem.serialize()`). Only authenticated users' projects are persisted; anonymous work is held in `sessionStorage` and can be saved when the user signs up or logs in.

### Testing
Vitest + jsdom + React Testing Library. Tests live in `__tests__` directories co-located with the code they test. The Vitest config uses `vite-tsconfig-paths` so `@/` path aliases resolve.













   