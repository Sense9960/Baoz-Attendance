# Office Status

PWA nội bộ: sếp tự bấm trạng thái, nhân viên xem theo thời gian thực và đăng ký "Báo khi rảnh".
Phạm vi và kế hoạch chi tiết: xem `PLAN.md`. Quy ước code: xem `AGENTS.md`.

## Cách chạy

App chạy trên Cloudflare Workers với database D1. Trên máy cũng dùng D1 (một file trong `.wrangler/`), không cần cài database hay có tài khoản Cloudflare.

Yêu cầu: Node.js 22.9 trở lên.

```bash
npm install
npx prisma generate
cp .env.example .dev.vars   # rồi điền AUTH_SECRET và khoá VAPID
npm run db:migrate          # tạo bảng trong D1 cục bộ
npm run user:create-admin -- --email it@congty.vn --name "Quản trị"
npm run dev                 # http://localhost:3000, sửa code thấy ngay
```

Sau mỗi lần pull có migration mới thì chạy lại `npm run db:migrate`. Dữ liệu cục bộ tách hẳn với D1 thật. Khi khởi động, `npm run dev` cảnh báo về Durable Object `OfficeServer`; bỏ qua được, vì ở chế độ này Next.js chạy thẳng trong Node.

Muốn chạy đúng bản sẽ deploy (trong Durable Object): `npm run cf:build && npm run cf:dev`, mở http://localhost:8787.

### Deploy

Link thật nằm sau Cloudflare Access: phải đăng nhập bằng email được cho phép rồi mới tới trang `/login` của app. Danh sách email sửa ở Cloudflare dashboard, mục Zero Trust → Access.

Lần đầu: `npx wrangler login`, rồi `npx wrangler secret put <TÊN>` cho `AUTH_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. `AUTO_OFF_TIME` nằm trong `wrangler.jsonc`.

Product luôn chạy code của `main`. Khi thay đổi đã gộp vào `main` và đã xem ở local, đứng ở `main` rồi chạy:

```bash
npm run lint && npm run typecheck && npm test
npx wrangler d1 migrations apply office-status --remote   # chỉ khi có migration mới
npm run cf:build && npm run cf:deploy
```

Đang mở app thì bị ngắt vài giây rồi tự nối lại. Đổi `AUTH_SECRET` thì mọi người phải đăng nhập lại; đổi khoá VAPID thì mọi người phải bật lại thông báo.

### Tạo tài khoản

Quản trị viên đầu tiên tạo bằng lệnh; thêm `--remote` để ghi vào D1 thật:

```bash
npm run user:create-admin -- --email it@congty.vn --name "Quản trị" --remote
npm run user:create-admin -- --email it@congty.vn --reset --remote   # quên mật khẩu
```

Lệnh in mật khẩu tạm một lần; đăng nhập xong phải đổi mật khẩu. Các tài khoản khác do ADMIN tạo trong app. Sai mật khẩu 5 lần thì phải đợi 15 phút.

"Báo khi rảnh" cần đủ ba biến `VAPID_*`; thiếu khoá app vẫn chạy nhưng không gửi thông báo. Tạo khoá bằng `npx web-push generate-vapid-keys`. iPhone cần iOS 16.4+ và phải cài lên màn hình chính. `GET /api/health` trả `ok` (không cần đăng nhập app).

## Agent

- Claude Code: mở `claude` ở gốc repo, gõ `Làm bước 4 tới 8 trong PLAN.md theo đợt` — phiên chính tự giao bước 4, 6, 7 cho subagent `backend` và bước 5, 8 cho `ui`.
- DeepSeek Harness (tuỳ chọn, cần Node 24.22+): `npm run agent:dsh` → mở http://127.0.0.1:3080, nhập DeepSeek API key, chọn thư mục repo. dsh tự đọc `AGENTS.md`, `CLAUDE.md` và skill trong `.agents/skills/`.

Kiểm tra trước khi commit:

```bash
npm run lint
npm run typecheck
npm test
```
