---
name: ui-design
description: Use when designing or building any Office Status screen (/, /me, /install), status cards, buttons, PWA install UI or icons. Visual rules: mobile-first 375px, status colors, touch targets, Vietnamese copy, accessibility, PWA look.
---

# UI design rules — Office Status

Goal: an employee glances at a phone for 1 second and knows if the boss is free. Calm, clear, no decoration.

## Layout
- Mobile first: design at 375px, max content width `max-w-md`, page padding `p-4`, gap `gap-3`/`gap-4`.
- One column. No sidebars, no tables, no horizontal scroll.
- Use `min-h-dvh` (not `h-screen`) and `pb-[env(safe-area-inset-bottom)]` for iPhone home bar.

## Status colors (single source: `src/lib/status-meta.ts`)
| Status | Label | Dot / accent |
| --- | --- | --- |
| AVAILABLE | Có mặt | `bg-green-500` |
| BUSY | Đang họp | `bg-orange-500` |
| DND | Không làm phiền | `bg-red-500` |
| AWAY | Ra ngoài | `bg-gray-500` |
| OFF | Không ở văn phòng | `bg-gray-300` |
| hidden (`status === null`) | Không hiển thị | `bg-gray-200`, dashed border card |
- Never use color alone: always dot + text label.
- Text contrast ≥ 4.5:1; check both light and dark (`dark:` variants from shadcn tokens, no hard-coded white/black backgrounds).

## Card on `/`
- Top: name (`text-lg font-semibold`) + title (`text-sm text-muted-foreground`).
- Middle: big status row — dot `size-3` + label `text-xl font-medium`.
- Note in `text-sm`, max 2 lines (`line-clamp-2`).
- Time line: "từ 10:15 · đến 11:00" (`until` only if not null), formatted in Asia/Ho_Chi_Minh.
- "Báo khi rảnh" button full width, `size="lg"`; hidden when status is AVAILABLE; after subscribe shows "Đã đăng ký ✓ – Huỷ" (variant `outline`).
- Connection-lost line: small `text-xs text-muted-foreground` under the list: "Mất kết nối, đang thử lại…".

## Boss panel `/me`
- 5 status buttons in a 1-column stack, each ≥ 56px tall, dot + label, the active one filled (`variant="default"` + ring), others `outline`.
- One tap = save immediately (optimistic update, roll back + toast-like inline error on failure). Disable buttons while the request runs.
- Duration chips row (horizontal scroll allowed here only): Không hẹn giờ / 15 phút / 30 phút / 1 giờ / Tới giờ… (opens `<input type="time">`).
- Note input with live counter "12/80"; hidden switch with label "Ẩn trạng thái"; watcher count "3 người đang chờ báo".

## Touch & accessibility
- Touch targets ≥ 44×44px. Buttons have visible focus ring.
- Use real `<button>`, `<label>`, `<input>`; status group uses `role="radiogroup"` / `aria-checked`.
- Live status region on `/` uses `aria-live="polite"` so screen readers announce changes.
- `lang="vi"` on `<html>`.

## PWA look (step 8)
- `manifest.ts`: name "Office Status", short_name "Trạng thái", `display: "standalone"`, `start_url: "/"`, theme/background color matching the app background.
- Icons 192 and 512 PNG + maskable 512 (safe zone: logo inside central 80%). Simple: rounded square + green dot.
- `/install`: two cards (iPhone / Android), each 3 numbered steps with short Vietnamese text; detect platform from user agent to show the right card first; if already standalone (`matchMedia('(display-mode: standalone)')`) show "Đã cài xong ✓".

## Don't
- No new UI library beyond shadcn/ui + lucide-react. No animations longer than 200ms. No emoji except ✓.
