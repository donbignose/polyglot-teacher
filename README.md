# Polyglot Teacher

A repertoire-aware language tutor built around an evolving Learning Map.

## Local setup

Requirements: Node.js, pnpm, Docker Desktop.

```bash
cp .env.example .env.local
pnpm install
pnpm db:start
pnpm dev
```

Open `http://localhost:3000`. The default `POLYGLOT_MODEL_MODE=fake` uses a deterministic adapter that intentionally makes no linguistic claims. To exercise live generation, set `POLYGLOT_MODEL_MODE=openai` and provide `OPENAI_API_KEY`.

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

The Learning Map domain model is documented in `CONTEXT.md` and `docs/design/learning-map.md`.
