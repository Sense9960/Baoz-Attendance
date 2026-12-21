# Office Status

PWA nội bộ: sếp tự bấm trạng thái, nhân viên xem theo thời gian thực và đăng ký "Báo khi rảnh".
Phạm vi và kế hoạch chi tiết: xem `PLAN.md`. Quy ước code: xem `AGENTS.md`.

## Cách chạy

Yêu cầu: Node.js 22, PostgreSQL 19 chạy ở `localhost:5433` với database `office_status` đã tạo sẵn.

```bash
npm install
cp .env.example .env    # rồi điền DATABASE_URL...
npx auth secret         # sinh AUTH_SECRET (ghi vào .env.local)
npm run db:migrate      # tạo bảng
npm run db:seed         # tạo 4 user mẫu, in email + mật khẩu ra console
npm run dev             # http://localhost:3000
```

Mở http://localhost:3000 sẽ bị chuyển sang `/login`; đăng nhập bằng một tài khoản do `npm run db:seed` in ra.

Kiểm tra trước khi commit:

```bash
npm run lint
npm run typecheck
npm test
```
