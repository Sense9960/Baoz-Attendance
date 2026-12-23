# AGENTS.md — Office Status

## Dự án
PWA nội bộ công ty. Sếp đặt trạng thái (Có mặt / Đang họp / Không làm phiền /
Ra ngoài / Không ở văn phòng); nhân viên xem theo thời gian thực và bấm
"Báo khi rảnh" để nhận Web Push khi sếp chuyển sang Có mặt.
PLAN.md là nguồn chuẩn duy nhất cho phạm vi, data model, API và tiêu chí nghiệm thu.

## Tech stack
Next.js 15 (App Router) + TypeScript strict · Tailwind + shadcn/ui ·
Prisma + Cloudflare D1 · Auth.js v5 (Credentials + bcrypt) · Zod ·
Server-Sent Events · web-push (VAPID) · Vitest · Cloudflare Workers (OpenNext + Durable Object).

## Lệnh thường dùng
- `npm run dev` — chạy ở cổng 3000 (cổng khác: `npm run dev -- -p 3105`), sửa code thấy ngay, dùng D1 cục bộ trong `.wrangler/`. Sửa `lib/scheduler.ts`, `lib/dev-runtime.ts` hoặc `.dev.vars` thì phải chạy lại
- `npm run cf:build` — build cho Workers · `npm run cf:dev` — chạy bản vừa build ở cổng 8787, cùng D1 cục bộ; dùng để thử `worker.ts` và Durable Object trước khi deploy · `npm run cf:deploy` — đưa bản vừa build lên Cloudflare
- `npm run lint` · `npm run typecheck` (tsc --noEmit) · `npm test` (Vitest)
- `npm run db:migrate` — áp migration vào D1 cục bộ · Migration mới: lưu `schema.prisma` cũ ra file tạm, sửa schema, chạy `npx prisma migrate diff --from-schema-datamodel <file cũ> --to-schema-datamodel prisma/schema.prisma --script`, lưu kết quả thành `prisma/d1-migrations/000N_<tên>.sql`; không sửa file cũ
- `npm run user:create-admin -- --email <email> --name "<tên>"` — tạo ADMIN đầu tiên trong D1 cục bộ, thêm `--remote` cho D1 thật (`--email <email> --reset`: cấp lại mật khẩu + quyền ADMIN); in mật khẩu tạm 1 lần
- `npm run typecheck` gồm cả `worker.ts` (dùng `tsconfig.worker.json`)
- `npm run agent:dsh` — mở DeepSeek Harness Web UI (http://127.0.0.1:3080) cho repo này; cần Node 24.22+ và DeepSeek API key nhập trong giao diện dsh

## Cấu trúc thư mục
Toàn bộ code nằm trong `src/` (alias `@/*` → `src/*`). Trong tài liệu, `app/...`, `lib/...`, `components/...` đều hiểu là trong `src/`.
Ở gốc chỉ có file cấu hình, `prisma/` (schema + migration D1), `public/` (`sw.js`, icon) và tài liệu.
- `src/app/`: các trang và route handler (`app/api/**/route.ts`)
- `src/lib/`: toàn bộ logic nghiệp vụ, chia theo phần:
  - `lib/auth/`: `index.ts` (`auth`, `signIn`, `signOut`, `getSessionUser()`, `requireRole()`) · `config.ts` (Edge-safe, dùng trong middleware) · `credentials.ts` · `password.ts` (bcryptjs) · `roles.ts` (`hasRole`, `STATUS_EDITOR_ROLES`) · `redirect.ts`
  - `lib/presence-contract.ts`: hợp đồng chung backend ↔ UI (Zod `presenceUpdateSchema`, type `PresenceCard`, `MyPresence`, `ApiError`, `PresenceEvent`); chỉ đổi khi cả hai bên biết
  - `lib/db.ts` · `lib/http.ts` (`HttpError`, `errorResponse()`, `readJsonBody()`) · `lib/presence.ts` (`setPresence`, `getPresenceList`, `getPresenceCard`, `getMyPresence`) · `lib/bus.ts` (EventEmitter singleton: `publishPresenceChange`, `onPresenceChange`) · `lib/presence-stream.ts` (SSE) · `lib/status-meta.ts` · `lib/ui-text.ts` (chữ tiếng Việt) · `lib/scheduler.ts` (alarm 30 giây: hết hạn `until` + `AUTO_OFF_TIME`) · `lib/push.ts` (`sendPushToUsers`, `saveSubscription`, `deleteSubscription`, `getVapidPublicKey`, `PUSH_TEXT`) · `lib/watch.ts` (`listWatches`, `addWatch`, `removeWatch`) · `lib/meeting.ts` (`requestMeeting`, `cancelMeeting`, `listMyMeetings`, `getMeetingQueue`, `inviteMeeting`, `dismissMeeting`); `bus.ts` có thêm `publishMeetingChange`/`onMeetingChange`, `http.ts` có thêm `readOptionalJsonBody()`
  - `lib/users.ts` (tạo/sửa/khoá user, đặt lại và đổi mật khẩu) · `lib/account-contract.ts` (hợp đồng Zod/type cho `/api/admin/users*`, `/api/account/password`) · `lib/auth/login.ts` (đăng nhập có giới hạn số lần) · `lib/auth/throttle.ts` (`createThrottle`) · `presence.ts` có thêm `setPresenceFor` · `meeting.ts` có thêm `replyMeeting`, `clearMeetingsOf` · `bus.ts` có thêm sự kiện thu hồi phiên và đổi bảng
- `scripts/`: script chạy tay bằng Node thuần (`create-admin.mjs`)
- `src/components/`: giao diện (`components/ui/`: component shadcn/ui, thêm bằng `npx shadcn@latest add <tên>`)
- `worker.ts`: điểm vào Cloudflare (Worker chuyển tiếp + Durable Object `OfficeServer`); `wrangler.jsonc`: cấu hình; `prisma/d1-migrations/`: migration SQL của D1
- `src/instrumentation.ts`: đăng ký tick của scheduler lên `globalThis` để alarm trong `worker.ts` gọi (chỉ runtime nodejs)
- `src/lib/dev-runtime.ts` (chỉ cho `npm run dev`: lấy D1 cục bộ qua `wrangler`, chạy tick 30 giây) · `src/lib/server-state.ts` (state trên `globalThis`, dọn khi Durable Object tạo lại) · `src/lib/d1-column-types.ts` (sửa kiểu cột adapter D1 đoán sai)
- `src/middleware.ts`: chặn mọi trang khi chưa đăng nhập; không áp dụng cho `/api/*`
- `src/types/next-auth.d.ts`: thêm `id`, `role` vào `Session.user`
- Test đặt cạnh file nguồn, tên `*.test.ts`; cấu hình ở `vitest.config.mts`

## Vai trò
- **Sếp - Product Owner (lead)**: hỏi và chốt yêu cầu với người dùng, giao việc cho BE/FE, đọc diff,
  chạy lint + typecheck + test, dùng thử app như người dùng thật (kể cả bỏ trống, nhập sai, tải lại
  trang), push, gộp vào `main` và deploy. KHÔNG tự sửa code (`src/`, `prisma/`, `worker.ts`, test,
  cấu hình): thấy lỗi thì ghi cách tái hiện và giao lại cho BE hoặc FE. Chỉ được sửa tài liệu quy trình.
- **BE** (backend) và **FE** (ui): viết code và test trong phần file của mình, commit trên nhánh phụ
  được giao rồi báo lead. KHÔNG push, không gộp vào `main`, không deploy, không đụng D1 thật.

## Quy trình đưa lên product
Product luôn chạy code của `main`. Không deploy thứ người dùng chưa xem ở local.
1. Lead tạo nhánh phụ từ `main` và giao việc.
2. BE/FE code, chạy lint + typecheck + test, commit trên nhánh phụ, báo lead.
3. Lead kiểm tra và chạy thử ở local. Có lỗi thì quay lại bước 2.
4. Người dùng xem ở local và nói OK.
5. Lead gộp vào `main`, push, deploy từ `main`, rồi kiểm tra lại product.

## Chia việc agent
- 2 agent: `backend` (bước 4, 6, 7) và `ui` (bước 5, 8) trong `.claude/agents/`. Quy tắc sở hữu file: `.agents/skills/backend-dev/SKILL.md`, `.agents/skills/ui-dev/SKILL.md`; quy tắc thiết kế giao diện: `.agents/skills/ui-design/SKILL.md`.
- UI không import `@/lib/db`/Prisma; chỉ gọi `/api/*` và import type từ `lib/presence-contract.ts`.

## Quy ước code
- Route handler phải mỏng: kiểm tra đăng nhập → validate body bằng Zod → gọi hàm trong lib → trả JSON.
- Mọi thay đổi trạng thái đều phải đi qua `setPresence()` trong `lib/presence.ts`
  (hàm này ghi DB, phát sự kiện SSE và kích hoạt push). Không được ghi bảng
  `PresenceStatus` ở bất kỳ chỗ nào khác. Watch chỉ bị lấy và xoá trong `takeWatcherIds()`, gọi từ `setPresence()`.
- Chỉ `lib/meeting.ts` ghi bảng `MeetingRequest`; chỉ người được xin gặp quản lý hàng chờ của mình; không lưu lịch sử (yêu cầu đã có `outcome` bị xoá sau 2 giờ), không log lý do hay ai xin gặp ai. Hàng chờ luôn lọc `outcome: null`.
- Chỉ `lib/users.ts` (và `scripts/create-admin.mjs`) ghi bảng `User`. Khoá, không xoá. Đổi mật khẩu hoặc khoá thì phải tăng `sessionVersion` và gọi `publishSessionRevoked()`.
- Middleware chỉ được gửi cookie phiên khi `mayRenewSession()` cho phép; cookie của middleware đè cookie của server action trên Cloudflare.
- Không lấy role từ JWT/`auth()`: luôn dùng `getSessionUser()` hoặc `requireRole()` (đọc DB). Trang phải chuyển sang `/account` khi `mustChangePassword`.
- Role `SECRETARY` = STAFF + đổi trạng thái của BOSS qua `setPresenceFor()`; không được đổi `hidden`.
- Trạng thái bị ẩn phải lọc ở phía server trong `getPresenceList()`; không bao giờ
  gửi `status`, `note`, `until` của người đang ẩn xuống client.
- Route nào thay đổi dữ liệu thì phải gọi `requireRole()`; tài khoản STAFF không bao giờ được đổi trạng thái.
  Mẫu route: `try { const user = await requireRole("BOSS", "ADMIN"); ... } catch (err) { return errorResponse(err); }`.
- Route SSE và push: `export const runtime = 'nodejs'` và
  `export const dynamic = 'force-dynamic'`.
- Prisma client và event bus là singleton, gắn vào `globalThis`. State mới gắn với Durable Object (timer, binding, stream) phải được dọn trong `startServerState()`.
- D1 không có transaction và mỗi truy vấn là một lượt đi về: mỗi thay đổi quan trọng phải là MỘT câu lệnh; truy vấn độc lập thì chạy song song. `upsert` không để `update: {}` (Prisma sẽ đọc rồi mới ghi). Cột `DateTime` mới phải thêm vào `DATE_COLUMNS`.
- Lưu thời gian theo UTC; hiển thị theo giờ Asia/Ho_Chi_Minh.
- Chữ trên giao diện bằng tiếng Việt, gom vào `lib/status-meta.ts` / file hằng số;
  tên biến, comment và commit message bằng tiếng Anh.
- Form: dùng `components/FormField.tsx` trong `<form noValidate>`, câu báo lỗi lấy từ `lib/ui-text.ts`; không dùng `required` hay câu mặc định của trình duyệt.
- Không thêm thư viện nào ngoài danh sách trong PLAN.md khi chưa hỏi trước.

## Quy tắc quyền riêng tư (bắt buộc)
- Không lưu lịch sử trạng thái: mỗi người chỉ có 1 dòng `PresenceStatus`, luôn ghi đè.
- Không ghi log nội dung ghi chú, cũng không ghi log ai đang theo dõi ai.
- Bản MVP không có bất kỳ tính năng theo dõi vị trí, WiFi, camera hay cảm biến nào.

## Kiểm thử
- Unit test cho `lib/presence.ts`: hết hạn `until`, lọc trạng thái ẩn, push chỉ
  gửi đúng 1 lần khi chuyển sang AVAILABLE và các dòng Watch bị xoá sau đó.
- Unit test cho `lib/push.ts` (mock web-push): lỗi 404/410 thì xoá subscription.
- Lint, typecheck và test phải qua hết trước mỗi lần commit.

## Git
- Mỗi bước trong PLAN.md là một commit: `step N: <tóm tắt>`.
- Không bao giờ commit `.env`; luôn cập nhật `.env.example`.
- BE/FE commit trên nhánh phụ, không push. Lead push nhánh phụ không cần hỏi; chỉ gộp và push `main` sau khi người dùng đã xem ở local và đồng ý. Force-push / viết lại lịch sử thì phải hỏi trước.

## Ngoài phạm vi
Hàng chờ "Xin gặp", đồng bộ lịch Outlook/Google, cảm biến và
Home Assistant, đăng nhập Microsoft 365. Không làm những phần này.
Ngoại lệ người dùng đã duyệt: "Xin gặp" (bước 11, 13, 16) và đồng bộ lịch (bước 15 trong PLAN.md).
