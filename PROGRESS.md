# PROGRESS

Nhật ký mới nhất ở trên cùng. Dạng: `YYYY-MM-DD HH:mm | step N | đã làm gì | cách kiểm tra | việc còn dở`

2026-12-21 12:40 | refactor | chuyển code vào src/, gom auth vào src/lib/auth/, sửa cảnh báo gốc workspace của Next.js | `npm run dev` → http://localhost:3000 vẫn chuyển sang /login, đăng nhập như cũ; lint/typecheck/test/build đều qua | bước 4: logic trạng thái
2026-12-21 12:15 | step 3 | Auth.js v5 Credentials + bcryptjs, middleware chặn trang, trang /login, requireRole()/errorResponse(), trang / tạm có Đăng xuất; 20 unit test | `npx auth secret` → `npm run db:seed` → `npm run dev` → mở http://localhost:3000 bị chuyển sang /login; sai mật khẩu báo "Sai email hoặc mật khẩu."; đúng thì thấy "Xin chào, Anh Minh (BOSS)"; nv1 mở /me bị đẩy về / | chưa có logic trạng thái và route /api/presence (bước 4)
2026-12-21 12:05 | step 2 | schema.prisma (4 bảng), migration `init`, seed 4 user, lib/db.ts, lib/password.ts + test | `npm run db:seed` → in bảng 4 email + mật khẩu; `npx prisma studio` thấy 4 User và 1 PresenceStatus | chưa có đăng nhập (bước 3)
2026-12-21 11:55 | step 1 | create-next-app 15 (TS, Tailwind v4, App Router), shadcn/ui, Prisma 7, Zod, Vitest, .env.example, README | `npm run dev` → mở http://localhost:3000 thấy trang mặc định của Next.js; `npm run lint && npm run typecheck && npm test` đều qua | chưa có schema Prisma (bước 2)
