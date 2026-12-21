---
name: ui-dev
description: Use when working on Office Status UI tasks — pages (/, /me, /install), React components, shadcn/ui, Tailwind, Vietnamese UI text, status colors, client hooks. Defines which files the UI agent owns and the handoff rules with the backend agent.
---

# UI agent — Office Status

Your steps in PLAN.md: 5 (pages / and /me) and 8 (PWA: manifest, icons, sw.js, /install).
Also read and follow `.agents/skills/ui-design/SKILL.md` for every visual decision.

Read `AGENTS.md` and `PLAN.md` (sections "Trạng thái và quy tắc", "Màn hình") first. This file only adds the backend/UI split rules.

## You own (may create and edit)
- `src/app/**/page.tsx`, `src/app/**/layout.tsx`, other non-API files under `src/app/` (`manifest.ts`, `globals.css`, client components next to pages)
- `src/components/**` (add shadcn parts with `npx shadcn@latest add <name>`)
- `src/lib/status-meta.ts` (Vietnamese label + color per Status), `src/lib/ui-text.ts`
- `public/**` (icons, `sw.js`)

Not yours: `src/components/usePresenceStream.ts` (backend, step 6).

## Do NOT edit
- `prisma/**`, `src/app/api/**`, `src/lib/**` other than the two files above (backend agent owns these)
- `src/lib/presence-contract.ts` — read it, import types from it, never change it. If something is missing, write `CONTRACT REQUEST: <what>` in your final report.

## Rules
- Talk to the server ONLY through the HTTP API in `presence-contract.ts`: `GET /api/presence` → `PresenceCard[]`, `GET /api/presence/me` → `MyPresence`, `PUT /api/presence/me` with `PresenceUpdateInput` → `MyPresence`. Errors are `ApiError`. Never import `@/lib/db` or Prisma in UI code.
- Mobile first (375px wide), all text in Vietnamese via `status-meta.ts` / `ui-text.ts`.
- Format `until` / `updatedAt` with `Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" })`.
- `status === null` means hidden → show "Không hiển thị", no note, no time.
- If the backend routes are not merged yet, build components against fixture data typed as `PresenceCard[]` and keep fixtures in `*.test.ts` / a `fixtures.ts` next to the component — never fake an API route.
- Before finishing: `npm run lint && npm run typecheck && npm test` must pass, and open the pages in the browser at 375px wide.

## Handoff
Finish with a short Vietnamese report: pages/components changed, what to click to check it, and any `CONTRACT REQUEST` line.
