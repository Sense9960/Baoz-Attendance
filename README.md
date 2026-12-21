# Office Status

PWA nội bộ: sếp tự bấm trạng thái, nhân viên xem theo thời gian thực và đăng ký "Báo khi rảnh".
Phạm vi và kế hoạch chi tiết: xem `PLAN.md`. Quy ước code: xem `AGENTS.md`.

## Cách chạy

Yêu cầu: Node.js 22, PostgreSQL 19 chạy ở `localhost:5433` với database `office_status` đã tạo sẵn.

```bash
npm install
cp .env.example .env    # rồi điền DATABASE_URL...
npx auth secret         # sinh AUTH_SECRET (ghi vào .env.local)
npm run db:migrate      # tạo bảng (chạy lại sau mỗi lần pull có migration mới)
npm run db:seed         # tạo 4 user mẫu, in email + mật khẩu ra console
npx web-push generate-vapid-keys  # chép 2 khoá vào VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY trong .env
npm run dev             # http://localhost:3000
```

Mở http://localhost:3000 sẽ bị chuyển sang `/login`; đăng nhập bằng một tài khoản do `npm run db:seed` in ra.

"Báo khi rảnh" cần đủ `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` trong `.env` (sửa xong thì restart server); thiếu khoá app vẫn chạy nhưng không gửi thông báo. Web Push chỉ chạy trên HTTPS hoặc `localhost`; iPhone cần iOS 16.4+ và phải cài lên màn hình chính. `GET /api/health` trả `ok` (không cần đăng nhập).

## Agent

- Claude Code: mở `claude` ở gốc repo, gõ `Làm bước 4 tới 8 trong PLAN.md theo đợt` — phiên chính tự giao bước 4, 6, 7 cho subagent `backend` và bước 5, 8 cho `ui`.
- DeepSeek Harness (tuỳ chọn, cần Node 24.22+): `npm run agent:dsh` → mở http://127.0.0.1:3080, nhập DeepSeek API key, chọn thư mục repo. dsh tự đọc `AGENTS.md`, `CLAUDE.md` và skill trong `.agents/skills/`.

Kiểm tra trước khi commit:

```bash
npm run lint
npm run typecheck
npm test
```
