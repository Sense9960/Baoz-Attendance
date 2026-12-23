# Office Status – Kế hoạch MVP (sếp tự bấm trạng thái)

Cập nhật: 2026-12-21

## Mục tiêu và phạm vi

Bản MVP là một web app nội bộ (PWA): sếp tự bấm trạng thái, nhân viên xem được ngay theo thời gian thực, và đăng ký "Báo khi rảnh". Không cần phần cứng, làm xong trong khoảng 1 tuần để demo cho sếp.

**Trong phạm vi**

- Đăng nhập bằng email + mật khẩu, 3 vai trò: `BOSS`, `STAFF`, `ADMIN`
- Sếp đặt trạng thái: Có mặt / Đang họp / Không làm phiền / Ra ngoài / Không ở văn phòng, kèm ghi chú ngắn và giờ tự hết hạn (tuỳ chọn)
- Sếp bật/tắt "Ẩn trạng thái"
- Nhân viên xem thẻ trạng thái, cập nhật realtime không cần tải lại trang
- Nút "Báo khi rảnh": khi sếp chuyển sang Có mặt thì gửi Web Push cho người đã đăng ký (1 lần rồi tự huỷ)
- Cài được lên điện thoại như app (PWA)
- Admin tạo/sửa user bằng script seed

**Ngoài phạm vi (để giai đoạn sau)**

- Nút "Xin gặp" và hàng chờ
- Đồng bộ lịch Outlook/Google
- Cảm biến mmWave, Home Assistant, đèn LED trước cửa
- Đăng nhập Microsoft 365 (Entra ID)
- Lưu lịch sử trạng thái: **cố ý không lưu**, chỉ giữ trạng thái hiện tại

## Tech stack

Một project Next.js duy nhất, chạy Node (self-host), không tách backend riêng ở bản MVP.

| Phần | Chọn | Ghi chú |
| --- | --- | --- |
| Framework | Next.js 15 (App Router) + TypeScript | Route Handlers làm API |
| UI | Tailwind CSS + shadcn/ui | Mobile-first |
| Database | Cloudflare D1 (SQLite) + Prisma | Trên máy: D1 cục bộ trong `.wrangler/` (bước 18, 20; trước đó là PostgreSQL) |
| Auth | Auth.js (NextAuth v5), Credentials provider, mật khẩu băm bằng bcrypt | Session JWT, có `role` trong token |
| Realtime | Server-Sent Events (SSE) | Route `runtime = 'nodejs'`, không deploy serverless |
| Thông báo | Web Push với thư viện `web-push` + khoá VAPID | iPhone cần iOS 16.4+ và phải "Thêm vào màn hình chính" |
| PWA | `manifest.webmanifest` + service worker tự viết (`public/sw.js`) | Không dùng plugin PWA nặng |
| Validate | Zod | Cho mọi body của API |
| Test | Vitest | Unit test cho `lib/` |
| Chạy production | Cloudflare Workers + D1 | Bước 18; deploy từ `main`, xem `README.md` |

## Trạng thái và quy tắc

Có 5 trạng thái. Người được hiển thị là user có `showStatus = true` (bản MVP: chỉ sếp).

| Mã | Hiển thị | Màu | Tính là "rảnh" |
| --- | --- | --- | --- |
| `AVAILABLE` | Có mặt | Xanh lá | Có |
| `BUSY` | Đang họp | Cam | Không |
| `DND` | Không làm phiền | Đỏ | Không |
| `AWAY` | Ra ngoài | Xám | Không |
| `OFF` | Không ở văn phòng | Xám nhạt | Không |

**Quy tắc**

1. Chỉ user có role `BOSS` hoặc `ADMIN` được đổi trạng thái của chính mình; `ADMIN` đổi được cho người khác.
2. Khi đặt trạng thái có thể chọn "trong 15 / 30 / 60 phút" hoặc giờ cụ thể. Hết giờ thì tự về trạng thái mặc định của người đó (`defaultStatus`, mặc định `AVAILABLE`).
3. Hết hạn được kiểm tra bằng một vòng lặp `setInterval` 30 giây trong server, và kiểm tra thêm mỗi lần đọc trạng thái (phòng khi server vừa khởi động lại).
4. Ghi chú tối đa 80 ký tự, ví dụ "Họp với khách tới 11h".
5. "Ẩn trạng thái" bật thì nhân viên chỉ thấy thẻ với chữ "Không hiển thị", không thấy trạng thái lẫn ghi chú. Đăng ký "Báo khi rảnh" vẫn giữ.
6. Mỗi ngày lúc 19:00 tự chuyển về `OFF` (cấu hình được bằng biến môi trường `AUTO_OFF_TIME`).
7. Không lưu lịch sử: bảng trạng thái chỉ có 1 dòng mỗi người, mỗi lần đổi là ghi đè.

## Data model (Prisma)

Bốn bảng. `PresenceStatus` chỉ giữ trạng thái hiện tại, không có bảng lịch sử.

```prisma
enum Role { BOSS STAFF ADMIN }
enum Status { AVAILABLE BUSY DND AWAY OFF }

model User {
  id            String   @id @default(cuid())
  name          String
  title         String?            // "Giám đốc"
  email         String   @unique
  passwordHash  String
  role          Role     @default(STAFF)
  showStatus    Boolean  @default(false) // có hiện thẻ trên trang chủ không
  defaultStatus Status   @default(AVAILABLE)
  createdAt     DateTime @default(now())
  presence      PresenceStatus?
  watching      Watch[]  @relation("watcher")
  watchedBy     Watch[]  @relation("target")
  pushSubs      PushSubscription[]
}

model PresenceStatus {
  userId    String   @id
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  status    Status
  note      String?  @db.VarChar(80)
  until     DateTime?   // hết hạn thì về defaultStatus
  hidden    Boolean  @default(false)
  updatedAt DateTime @updatedAt
}

// "Báo khi rảnh" – dùng 1 lần, gửi xong thì xoá
model Watch {
  watcherId String
  targetId  String
  createdAt DateTime @default(now())
  watcher   User @relation("watcher", fields: [watcherId], references: [id], onDelete: Cascade)
  target    User @relation("target", fields: [targetId], references: [id], onDelete: Cascade)
  @@id([watcherId, targetId])
}

model PushSubscription {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  endpoint  String   @unique
  p256dh    String
  auth      String
  createdAt DateTime @default(now())
}
```

## API

Tất cả route yêu cầu đã đăng nhập (trừ route của Auth.js và `/api/health`). Sai quyền trả `403`, body sai trả `400` kèm lỗi Zod.

| Method | Route | Ai được gọi | Làm gì |
| --- | --- | --- | --- |
| GET | `/api/presence` | Mọi user | Danh sách thẻ của user có `showStatus`; nếu `hidden` thì bỏ `status`, `note`, `until` |
| PUT | `/api/presence/me` | BOSS, ADMIN | Body `{ status, note?, minutes? \| until?, hidden? }`; ghi đè rồi phát sự kiện SSE |
| PUT | `/api/presence/[userId]` | ADMIN, SECRETARY | Giống trên, cho người khác; SECRETARY chỉ đổi được BOSS trên bảng, không được gửi `hidden` |
| GET | `/api/presence/stream` | Mọi user | SSE: gửi `snapshot` khi mở, sau đó `update` mỗi lần đổi; `ping` 25 giây/lần |
| POST | `/api/watch/[targetId]` | Mọi user | Đăng ký "Báo khi rảnh" |
| DELETE | `/api/watch/[targetId]` | Mọi user | Huỷ đăng ký |
| GET | `/api/watch` | Mọi user | Danh sách đang đăng ký của mình |
| GET | `/api/push/public-key` | Mọi user | Trả VAPID public key |
| POST | `/api/push/subscribe` | Mọi user | Lưu subscription của trình duyệt (upsert theo `endpoint`) |
| DELETE | `/api/push/subscribe` | Mọi user | Xoá subscription |
| GET, POST | `/api/admin/users` | ADMIN | Danh sách user; tạo user (trả mật khẩu tạm 1 lần) |
| PATCH | `/api/admin/users/[id]` | ADMIN | Sửa tên, chức vụ, role, `showStatus`, khoá/mở (`active`) |
| POST | `/api/admin/users/[id]/reset-password` | ADMIN | Cấp mật khẩu tạm mới (trả 1 lần) |
| POST | `/api/account/password` | Mọi user | Tự đổi mật khẩu, đăng xuất mọi thiết bị |
| POST | `/api/meeting/queue/[requestId]/reply` | BOSS, ADMIN | Trả lời nhanh, body `{ reply }` |
| GET | `/api/health` | Không cần đăng nhập | Trả `ok`, dùng cho Docker healthcheck |

Ví dụ phản hồi `GET /api/presence`:

```json
[{ "userId": "ck1", "name": "Anh Minh", "title": "Giám đốc",
   "status": "BUSY", "note": "Họp khách", "until": "2026-12-22T04:00:00Z",
   "hidden": false, "updatedAt": "2026-12-22T03:15:00Z", "watching": true }]
```

## Màn hình

Bốn trang, thiết kế cho điện thoại trước (rộng 375px), giao diện tiếng Việt.

1. **`/login`**: email + mật khẩu, nhớ đăng nhập 30 ngày.
2. **`/` – Bảng trạng thái (mọi người)**
    - Mỗi người hiển thị là một thẻ: tên, chức vụ, chấm màu + tên trạng thái, ghi chú, "từ 10:15", "đến 11:00" nếu có `until`.
    - Nút **Báo khi rảnh** (chuyển thành "Đã đăng ký ✓ – Huỷ"); ẩn nút khi người đó đang `AVAILABLE`.
    - Lần đầu bấm Báo khi rảnh thì xin quyền thông báo của trình duyệt và lưu push subscription.
    - Dòng nhỏ "Mất kết nối, đang thử lại…" khi SSE rớt.
3. **`/me` – Bảng điều khiển của sếp (BOSS, ADMIN)**
    - 5 nút lớn, mỗi nút một trạng thái, bấm 1 lần là đổi ngay (không cần nút Lưu).
    - Hàng chip thời lượng: "Không hẹn giờ / 15 phút / 30 phút / 1 giờ / Tới giờ…".
    - Ô ghi chú 80 ký tự, công tắc **Ẩn trạng thái**.
    - Hiển thị số người đang chờ "Báo khi rảnh" (chỉ số lượng, không cần tên).
4. **`/install`**: hướng dẫn cài lên màn hình chính cho iPhone (Safari → Chia sẻ → Thêm vào MH chính) và Android (Chrome → Cài đặt ứng dụng).

## Realtime và "Báo khi rảnh"

Một `EventEmitter` dùng chung trong process Node làm bus sự kiện; đủ cho 1 server. Khi sếp đổi trạng thái, luồng chạy như sau:

1. `PUT /api/presence/me` gọi `setPresence()` ghi vào `PresenceStatus`.
2. `setPresence()` phát sự kiện `update` lên bus.
3. Mọi kết nối `/api/presence/stream` đang mở nhận sự kiện và gửi xuống trình duyệt (đã lọc theo `hidden`).
4. Nếu trạng thái mới là `AVAILABLE` và trước đó không phải `AVAILABLE`: lấy hết `Watch` có `targetId` đó, gửi Web Push "Anh Minh đang rảnh" tới mọi `PushSubscription` của từng người đăng ký, rồi xoá các `Watch` đó.
5. Push trả lỗi `404` hoặc `410` thì xoá subscription đó (trình duyệt đã huỷ).
6. Việc hết hạn `until` và tự về `OFF` lúc 19:00 cũng đi qua đúng hàm `setPresence()` này, nên cũng phát SSE và gửi push.

**Lưu ý kỹ thuật**

- Bus phải là singleton gắn vào `globalThis` để không bị tạo lại khi hot-reload ở dev.
- Route SSE: `export const runtime = 'nodejs'` và `export const dynamic = 'force-dynamic'`; header `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no` (để reverse proxy không giữ bộ đệm).
- Client dùng `EventSource`, tự kết nối lại; khi tab hiện lại (`visibilitychange`) thì gọi lại `GET /api/presence` cho chắc.
- Service worker `public/sw.js`: nghe `push` → `showNotification`; nghe `notificationclick` → mở `/`.
- Khoá VAPID tạo 1 lần bằng `npx web-push generate-vapid-keys`, lưu trong `.env`.

## Cấu trúc thư mục

```text
office-status/
├─ src/                        # toàn bộ code; alias `@/*` → `src/*`
│  ├─ app/
│  │  ├─ (auth)/login/         # page.tsx, login-form.tsx, actions.ts
│  │  ├─ page.tsx              # Bảng trạng thái
│  │  ├─ me/page.tsx           # Bảng điều khiển của sếp
│  │  ├─ install/page.tsx
│  │  ├─ manifest.ts
│  │  └─ api/
│  │     ├─ auth/[...nextauth]/route.ts
│  │     ├─ presence/route.ts
│  │     ├─ presence/me/route.ts
│  │     ├─ presence/[userId]/route.ts
│  │     ├─ presence/stream/route.ts
│  │     ├─ watch/route.ts
│  │     ├─ watch/[targetId]/route.ts
│  │     ├─ push/public-key/route.ts
│  │     ├─ push/subscribe/route.ts
│  │     └─ health/route.ts
│  ├─ components/
│  │  ├─ ui/                   # component shadcn/ui
│  │  ├─ PresenceCard.tsx
│  │  ├─ StatusButtons.tsx
│  │  └─ usePresenceStream.ts
│  ├─ lib/
│  │  ├─ auth/                 # đăng nhập & phân quyền
│  │  │  ├─ index.ts           # Auth.js, getSessionUser(), requireRole()
│  │  │  ├─ config.ts          # phần chạy được ở Edge, dùng cho middleware
│  │  │  ├─ credentials.ts     # kiểm tra email + mật khẩu
│  │  │  ├─ password.ts        # băm bcrypt
│  │  │  ├─ roles.ts           # hasRole(), STATUS_EDITOR_ROLES
│  │  │  └─ redirect.ts        # callbackUrl an toàn
│  │  ├─ db.ts                 # Prisma client singleton
│  │  ├─ http.ts               # HttpError, errorResponse()
│  │  ├─ bus.ts                # EventEmitter singleton
│  │  ├─ presence.ts           # setPresence(), getPresenceList(), lọc hidden
│  │  ├─ push.ts               # gửi Web Push, dọn subscription hỏng
│  │  ├─ scheduler.ts          # interval 30s: hết hạn until + AUTO_OFF_TIME
│  │  ├─ status-meta.ts        # nhãn tiếng Việt + màu cho từng Status
│  │  └─ ui-text.ts            # chữ tiếng Việt khác trên giao diện
│  ├─ types/next-auth.d.ts
│  ├─ middleware.ts            # chặn trang khi chưa đăng nhập
│  └─ instrumentation.ts       # khởi động scheduler khi server chạy
├─ prisma/
│  ├─ schema.prisma
│  └─ seed.ts                  # tạo 1 BOSS, 1 ADMIN, 2 STAFF
├─ public/sw.js, public/icons/
├─ Dockerfile, docker-compose.yml
├─ AGENTS.md, CLAUDE.md, PLAN.md, PROGRESS.md
└─ .env.example
```

Biến môi trường trong `.env.example` (`AUTO_OFF_TIME`, `AUTH_TRUST_HOST` nằm ở `wrangler.jsonc`):

```env
AUTH_SECRET=""
VAPID_PUBLIC_KEY=""
VAPID_PRIVATE_KEY=""
VAPID_SUBJECT="mailto:it@congty.vn"
```

## Các bước thực hiện

Làm theo thứ tự, mỗi bước chạy được và commit riêng. Bước nào xong thì tick.

- [x] **1. Khởi tạo:** `create-next-app` (TS, Tailwind, App Router), cài shadcn/ui, Prisma, Zod, Vitest. Tạo `.env.example`. Database dùng PostgreSQL 19 cài sẵn trên máy (port 5433, database `office_status` đã tạo sẵn), không cần Docker ở bước này.
- [x] **2. Database:** viết `schema.prisma`, chạy `npx prisma migrate dev --name init`, viết `seed.ts` tạo 4 user mẫu (mật khẩu in ra console khi seed).
- [x] **3. Đăng nhập:** Auth.js Credentials + bcrypt, middleware chặn trang khi chưa đăng nhập, helper `requireRole()`.
- [x] **4.0 Hợp đồng API (chung):** `src/lib/presence-contract.ts` — `presenceUpdateSchema`, `PresenceCard`, `MyPresence`, `ApiError`, `PresenceEvent`. Backend và UI chỉ nối với nhau qua file này.
- [x] **4. Logic trạng thái** `[backend]`: `lib/presence.ts` (`setPresence`, `getPresenceList`, lọc `hidden`, xử lý `until` hết hạn khi đọc) + các route `/api/presence*` (trừ stream). Thêm `GET /api/presence/me` (trả `MyPresence`, có `watcherCount`) cho trang `/me`. Viết test cho `presence.ts`.
- [x] **5. Giao diện** `[ui]` (làm song song với bước 4, dựa trên hợp đồng 4.0): trang `/` hiển thị thẻ (chưa realtime), trang `/me` với 5 nút, chip thời lượng, ghi chú, công tắc Ẩn. Kèm `lib/status-meta.ts` (nhãn + màu).
- [x] **6. Realtime** `[backend]`: `lib/bus.ts`, route SSE, hook `usePresenceStream`. Thử bằng 2 trình duyệt: bấm bên `/me`, bên `/` đổi trong dưới 1 giây.
- [x] **7. Scheduler** `[backend]`: `lib/scheduler.ts` chạy từ `instrumentation.ts`: hết hạn `until` và tự về `OFF` lúc `AUTO_OFF_TIME`.
- [x] **8. PWA** `[ui]`: `manifest.ts`, icon 192/512, `sw.js`, trang `/install`.
- [x] **9. Báo khi rảnh:** route `/api/watch*` và `/api/push*`, `lib/push.ts`, nút trên thẻ, xin quyền thông báo, gửi push khi chuyển sang `AVAILABLE`. Viết test cho `push.ts`.
- [ ] **10. Đóng gói:** `Dockerfile` (Next.js `output: 'standalone'`), `docker-compose.yml` đầy đủ app + postgres cho server công ty, `README.md` hướng dẫn chạy.
- [x] **11. Xin gặp** (thêm theo yêu cầu 2026-12-21) `[backend]` + `[ui]`: bảng `MeetingRequest` (mỗi người 1 yêu cầu đang chờ / sếp, không lưu lịch sử), route `/api/meeting*`, SSE `meeting`; nhân viên bấm "Xin gặp" (kèm lý do tuỳ chọn), thấy mình đang thứ mấy, huỷ được; sếp thấy hàng chờ có tên, ai xin trước lên trước, bấm "Mời vào" (gửi push cho người đó) hoặc "Bỏ qua".
- [x] **12. Quản lý user & bảo mật đăng nhập** (theo yêu cầu 2026-12-23) `[backend]` xong, `[ui]` xong: lệnh tạo admin đầu tiên, `/admin` thêm/sửa/khoá user + cấp lại mật khẩu, tự đổi mật khẩu ở `/account`, khoá/đổi quyền có hiệu lực ngay, giới hạn đăng nhập sai.
- [x] **13. Xin gặp: trả lời nhanh + báo sếp** (theo yêu cầu 2026-12-23) `[backend]` xong, `[ui]` xong: sếp trả lời "10 phút nữa"… (người xin nhận push, vẫn giữ chỗ); có người xin gặp thì sếp nhận push.
- [x] **14. Thư ký** (theo yêu cầu 2026-12-23) `[backend]` xong, `[ui]` xong: role `SECRETARY` đổi trạng thái thay sếp.
- [ ] **15. Đồng bộ lịch Outlook/Google** (theo yêu cầu 2026-12-23): có lịch họp thì tự chuyển "Đang họp". Chờ người dùng chọn cách kết nối.
- [x] **16. Xin gặp: nhân viên thấy kết quả** (theo yêu cầu 2026-12-23) `[backend]` xong, `[ui]` xong: yêu cầu được "Mời vào" hoặc "Bỏ qua" vẫn hiện kết quả bên người xin tới khi bấm "Đã hiểu", xin lại, hoặc quá 2 giờ.
- [x] **17. Làm gọn giao diện** (lead góp ý 2026-12-23) `[ui]`: hàng chờ lên trên bảng khi có người xin, số người chờ trên tiêu đề tab, dòng tóm tắt trạng thái, font Nunito, sửa lỗi bố cục ở 375px.
- [x] **18. Chạy trên Cloudflare** (theo yêu cầu 2026-12-23) `[backend]`: Workers + D1 thay cho Node + PostgreSQL, app chạy trong một Durable Object, alarm 30 giây thay `setInterval`. Tính năng và API không đổi. Cách chạy và deploy: `README.md`.
- [x] **20. Gộp về một bản code** (theo yêu cầu 2026-12-23) `[backend]`: `main` chứa đúng code chạy trên product, `npm run dev` dùng D1 cục bộ thay PostgreSQL.
- [x] **20. Sửa lỗi sau đợt rà màn hình** `[ui]` (`tag` thông báo đẩy: `[backend]` xong): đổi trạng thái xoá ghi chú cũ, giờ kết thúc, hết phiên, mất mạng, mật khẩu vừa tạo, Xin gặp.

## Tiêu chí nghiệm thu

MVP xong khi tất cả các ý sau đạt trên 1 iPhone và 1 Android thật:

- [ ] Sếp bấm "Đang họp" trên `/me`, điện thoại nhân viên đang mở `/` đổi trong dưới 2 giây, không tải lại trang.
- [ ] Đặt "Đang họp – 15 phút", sau 15 phút tự về "Có mặt".
- [ ] Nhân viên bấm "Báo khi rảnh", khoá màn hình; sếp chuyển sang "Có mặt" thì điện thoại nhận thông báo. Lần đổi tiếp theo không báo nữa.
- [ ] Sếp bật "Ẩn trạng thái": nhân viên chỉ thấy "Không hiển thị"; gọi thẳng `GET /api/presence` cũng không lộ trạng thái.
- [ ] Tài khoản `STAFF` gọi `PUT /api/presence/me` nhận `403`.
- [ ] 19:00 trạng thái tự về "Không ở văn phòng".
- [ ] Restart server, trạng thái và đăng ký vẫn còn; client tự kết nối lại SSE.
- [ ] Cài được lên màn hình chính, mở lên không có thanh địa chỉ trình duyệt.

## Triển khai

**Từ bước 18, app chạy trên Cloudflare Workers + D1; cách deploy ở `README.md`.** Phần dưới là phương án tự đặt server trước đây, giữ để tham khảo.

Chạy bằng Docker Compose trên server công ty (VM riêng nếu được cấp). Điểm bắt buộc là **HTTPS**: service worker và Web Push không chạy trên HTTP, trừ `localhost`.

| Cách có HTTPS | Khi nào dùng | Ghi chú |
| --- | --- | --- |
| Cloudflare Tunnel | Muốn mở app từ 4G, ngoài văn phòng | Cần 1 tên miền trên Cloudflare; bật thêm Cloudflare Access nếu chỉ cho email công ty |
| Caddy + tên miền thật, DNS nội bộ trỏ về IP server | Chỉ dùng trong LAN | Caddy tự lấy chứng chỉ bằng DNS challenge |

Với Cloudflare Tunnel và SSE: để nguyên `ping` 25 giây/lần để kết nối không bị cắt do im lặng quá lâu.

Sao lưu: `pg_dump` hằng đêm qua cron là đủ, dữ liệu rất nhỏ.

## Cách làm việc với Claude Code

Đặt `PLAN.md`, `AGENTS.md`, `CLAUDE.md` ở gốc repo. Mở `claude` ngay trong thư mục repo, rồi mỗi lần chỉ cần gõ:

```text
Làm bước tiếp theo trong PLAN.md
```

Quy tắc làm việc chi tiết (mỗi lần một bước, test xong mới commit, việc gì phải hỏi trước) nằm trong `CLAUDE.md` và `AGENTS.md`.

## Chia việc 2 agent (từ bước 4)

- **backend** (`.claude/agents/backend.md`, Opus): `prisma/`, `src/lib/**` (trừ `status-meta.ts`, `ui-text.ts`), `src/app/api/**`, middleware, instrumentation.
- **ui** (`.claude/agents/ui.md`, Sonnet): trang, `src/components/**`, `status-meta.ts`, `ui-text.ts`, `public/`.
- Quy tắc chi tiết từng agent: `.agents/skills/backend-dev/SKILL.md`, `.agents/skills/ui-dev/SKILL.md` (DeepSeek Harness cũng đọc thư mục này).
- Hai bên chỉ nối qua `src/lib/presence-contract.ts`. Vai trò của lead, BE, FE và quy trình đưa lên product: xem `AGENTS.md`.
- Phân công: **backend = bước 4, 6, 7** (bước 6 gồm cả hook `usePresenceStream` và gắn hook vào trang `/`) · **ui = bước 5, 8** (theo thêm `.agents/skills/ui-design/SKILL.md`). Bước 9, 10 chưa giao.
- Thứ tự chạy theo đợt (trong một đợt hai agent chạy song song):
  - Đợt 1: backend bước 4 ∥ ui bước 5 → lead ghép, test, commit `step 4`, `step 5`.
  - Đợt 2: backend bước 6 rồi 7 ∥ ui bước 8 → lead ghép, test, commit `step 6`, `step 7`, `step 8`.

## Giả định

- Bước 1: ghim `create-next-app@15` → Next.js 15.5, React 19, Tailwind v4 (đúng "Next.js 15" của PLAN, bản mới nhất đã là 16).
- Bước 1: không dùng thư mục `src/`, alias `@/*` trỏ về gốc repo — khớp cấu trúc thư mục ở trên. (Đã đổi sau bước 3, xem dưới.)
- Bước 1: `next dev` không bật Turbopack, cho chắc với SSE và `instrumentation.ts`.
- Bước 1: nâng `@types/node` lên `^22` vì Vitest 5 yêu cầu (máy đang chạy Node 22).
- Bước 1: Prisma 7 (`prisma` + `@prisma/client` 7.x) — bản mới nhất, PLAN không ghi phiên bản. (Đổi ở bước 2, xem dưới.)
- Bước 1: shadcn/ui khởi tạo bằng mặc định hiện tại (`base-nova`, màu nền neutral); `lib/utils.ts` dùng gói `cn`.
- Bước 1: không chạy `prisma init` vì lệnh này đụng tới `.env`; schema sẽ viết tay ở bước 2.
- Bước 1: script `npm test` chạy `vitest run --passWithNoTests` để qua khi chưa có test.
- Bước 2: hạ về Prisma 6 (6.19) vì Prisma 7 bắt buộc driver adapter (`@prisma/adapter-pg`, `pg`), `prisma.config.ts` và `dotenv` — toàn thư viện ngoài PLAN. Prisma 6 tự đọc `.env`.
- Bước 2: dùng `bcryptjs` (bcrypt viết bằng JS thuần) thay cho gói `bcrypt` native, để khỏi phải build native trên Windows và trong Docker. Băm/kiểm tra mật khẩu gom vào `lib/password.ts`.
- Bước 2: thêm `tsx` (devDependency) để chạy `prisma/seed.ts`.
- Bước 2: seed tạo `boss@congty.vn` (BOSS, `showStatus = true`, kèm 1 dòng `PresenceStatus` = AVAILABLE), `admin@congty.vn` (ADMIN), `nv1@congty.vn`, `nv2@congty.vn` (STAFF). Upsert theo email; mỗi lần seed sinh mật khẩu ngẫu nhiên mới và in bảng ra console.
- Bước 2: `lib/db.ts` tạo sẵn ở bước này (Prisma client singleton trên `globalThis`).
- Bước 3: Auth.js `next-auth@5.0.0-beta.32` (bản v5 duy nhất hiện có, vẫn là beta).
- Bước 3: tách cấu hình Auth.js làm hai: `lib/auth.config.ts` (không đụng Prisma/bcrypt, chạy được ở Edge) cho `middleware.ts`, và `lib/auth.ts` (thêm Credentials provider) cho server.
- Bước 3: middleware chặn mọi trang khi chưa đăng nhập (trừ `/login`), và chuyển STAFF đang mở `/me` về `/`. Trang `/install` cũng cần đăng nhập. Route `/api/*` không qua middleware: tự kiểm tra bằng `requireRole()`, trả JSON 401/403 thay vì redirect.
- Bước 3: `requireRole(...roles)` ném `HttpError(401|403)`; route bắt lỗi bằng `errorResponse()` trong `lib/http.ts` (lỗi Zod → 400). Gọi `requireRole()` không truyền role = chỉ cần đăng nhập.
- Bước 3: phiên JWT sống 30 ngày (khớp "nhớ đăng nhập 30 ngày"), luôn bật, không có ô "Nhớ đăng nhập" riêng.
- Bước 3: `callbackUrl` sau đăng nhập được rút về đường dẫn nội bộ (`lib/redirect.ts`) để không bị chuyển sang trang ngoài.
- Bước 3: trang `/` tạm hiển thị "Xin chào, tên (vai trò)" + nút Đăng xuất, cho tới khi làm bảng trạng thái ở bước 5. Chữ giao diện gom vào `lib/ui-text.ts`.
- Bước 3: thêm `AUTH_TRUST_HOST` vào `.env.example` — Auth.js bắt buộc khi chạy `npm start`/Docker sau reverse proxy; `npm run dev` không cần.
- Sau bước 3 (theo yêu cầu): chuyển toàn bộ code vào `src/`, alias `@/*` → `src/*`; gom phần đăng nhập vào `src/lib/auth/` (`index.ts` giữ đường dẫn import `@/lib/auth`). Đặt `outputFileTracingRoot` trong `next.config.ts` vì có một `package-lock.json` lạc ở thư mục Home làm Next.js nhận sai gốc project.
- Bước 4.0: thêm `src/lib/presence-contract.ts` làm hợp đồng chung (Zod + type, không import code server) để agent backend và UI làm song song.
- Bước 4.0: thêm route `GET /api/presence/me` (BOSS, ADMIN) trả `MyPresence` = thẻ của chính mình + `watcherCount`, vì trang `/me` cần số người đang chờ mà PLAN chưa có route nào trả.
- Bước 4.0: khi `hidden = true`, chỉ chủ thẻ thấy `status`/`note`/`until`; mọi người khác (kể cả ADMIN) nhận `null`. ADMIN vẫn đổi được qua `PUT /api/presence/[userId]`.
- Bước 4.0: `minutes` và `until` loại trừ nhau; không gửi cái nào = "Không hẹn giờ". Ghi chú rỗng/chỉ khoảng trắng = xoá ghi chú.
- Bước 4.0: dùng thêm DeepSeek Harness (`npm run agent:dsh`, chạy qua npx, không thêm vào dependencies) làm harness thứ hai; cần Node 24.22+.
- Chia lại: backend làm 4, 6, 7; ui làm 5, 8. Bước 6 giao hết cho backend (kể cả hook client) để realtime do một agent làm trọn; thêm skill `ui-design` cho phần giao diện.
- Bước 5: chưa có nút "Báo khi rảnh" trên thẻ vì route watch/push thuộc bước 9; `StatusCard` có prop `action` để gắn sau.
- Bước 5: chọn chip thời lượng khi đã có trạng thái thì gửi lại PUT ngay; bấm nút trạng thái gửi kèm chip, ghi chú và công tắc Ẩn hiện tại.
- Bước 5: ghi chú chỉ lưu khi bấm "Lưu ghi chú" hoặc đổi trạng thái, không lưu khi rời ô nhập.
- Bước 5: công tắc Ẩn dùng `<input type="checkbox" role="switch">` thay vì thêm shadcn Switch, để không thêm component mới.
- Bước 5: ghi đè chiều cao `Button` (h-11/h-14) để vùng chạm >= 44px; `/me` không hiện giờ "từ".
- Bước 6: thay phần `load` trong `src/components/PresenceBoard.tsx` bằng `usePresenceStream`.
- Bước 4: PUT `/api/presence/me|[userId]` ghi đè cả trạng thái: không gửi `note` = xoá ghi chú, không gửi `minutes`/`until` = xoá hẹn giờ; chỉ `hidden` được giữ khi không gửi (trang `/me` luôn gửi đủ nên khớp).
- Bước 4: `until` ở quá khứ hoặc bằng giờ hiện tại → 400 "Giờ hết hạn phải ở tương lai".
- Bước 4: hết hạn được kiểm tra mỗi lần đọc (`getPresenceList`, `getPresenceCard`, `getMyPresence`) và đi qua `setPresence(defaultStatus)`: xoá ghi chú + hẹn giờ, giữ `hidden`.
- Bước 4: user có `showStatus` nhưng chưa có dòng `PresenceStatus` → hiện `defaultStatus`, không ẩn, `updatedAt` = `createdAt`; đọc không tự tạo dòng.
- Bước 4: `PUT /api/presence/[userId]` (ADMIN) trả `PresenceCard` như ADMIN thấy (bị che nếu ẩn), không trả `MyPresence` để không lộ `watcherCount` của người khác.
- Bước 4: `GET /api/presence` sắp theo tên; thêm `readJsonBody()` vào `lib/http.ts` để JSON hỏng trả 400 thay vì 500.
- Bước 4: chỗ nối bước 6/9 là `afterPresenceChange()` trong `presence.ts`; hai lần đọc đồng thời có thể cùng xử lý một trạng thái hết hạn (ghi trùng giá trị, vô hại) — bước 7/9 cần chống gửi push trùng.
- Bước 8: theme/background manifest cố định `#f1f5fa` (xấp xỉ nền sáng), chưa có theme tối riêng.
- Bước 8: service worker chỉ đăng ký ở production; `sw.js` không có fetch handler nên không cache gì (kể cả `/api/*`).
- Bước 8: `sw.js` đã có handler `push`/`notificationclick`, payload dự kiến `{title, body, url}`; bước 9 xác nhận định dạng.
- Bước 8: thêm `apple-touch-icon.png` (180) vì iOS không dùng icon trong manifest; `/install` vẫn yêu cầu đăng nhập.
- Bước 6: bus (`lib/bus.ts`) chỉ chở `{ userId, showStatus }`, không chở thẻ; mỗi kết nối SSE tự gọi `getPresenceCard(userId, viewerId)` nên che trạng thái ẩn luôn tính riêng từng người xem, ở server.
- Bước 6: logic SSE nằm ở `lib/presence-stream.ts` (route.ts của Next không cho export tên khác); route chỉ kiểm tra đăng nhập (401 JSON) rồi trả stream.
- Bước 6: mỗi kết nối xử lý tin theo hàng đợi để `update` đúng thứ tự; mở stream gửi `retry: 3000` rồi `snapshot`; `ping` 25 giây/lần; snapshot lỗi thì đóng stream để EventSource tự nối lại.
- Bước 6: client giữ thẻ mới hơn theo `updatedAt`; `connected` ban đầu là true để dòng "Mất kết nối" không chớp; EventSource đóng hẳn (vd. hết phiên) thì tự mở lại sau 5 giây; tab hiện lại thì gọi lại `GET /api/presence`.
- Bước 6: lỗi listener của bus chỉ ghi `err.message`, không làm hỏng `setPresence()`.
- Bước 7: scheduler (`lib/scheduler.ts`, chạy từ `instrumentation.ts` chỉ ở runtime nodejs) gọi helper trong `presence.ts` → `setPresence()`, nên SSE/push như đổi tay; helper đọc lại dòng trước khi ghi để không xử lý trùng với hết-hạn-khi-đọc.
- Bước 7: mỗi lượt (30 giây, chạy 1 lượt ngay khi khởi động, không chạy chồng, không ném lỗi) làm tự-về-OFF trước rồi mới tới hết hạn `until`.
- Bước 7: tự về OFF chỉ đổi dòng chưa OFF và có `updatedAt` trước mốc `AUTO_OFF_TIME` hôm nay; ai đổi sau mốc (làm muộn) thì giữ; xoá ghi chú + hẹn giờ, giữ `hidden`.
- Bước 7: ngày đã tự về OFF lưu trong bộ nhớ; restart sau 19:00 chạy lại 1 lần nhưng vô hại; lỗi DB thì lượt sau thử lại.
- Bước 7: `AUTO_OFF_TIME` dạng `HH:mm`, luôn tính theo Asia/Ho_Chi_Minh bằng `Intl` (không phụ thuộc TZ server); trống = 19:00; sai định dạng = cảnh báo 1 lần và tắt tự về OFF.
- Bước 9: hợp đồng thêm `WatchList`, `WatchResult`, `PushPublicKey`, `pushSubscriptionSchema`, `pushUnsubscribeSchema`, `PushPayload`; POST `/api/watch/[targetId]` trả 400 (tự theo dõi mình), 404 (không có / không hiện trên bảng), 409 (đang Có mặt); DELETE gọi lại nhiều lần vẫn được.
- Bước 9: lấy Watch bằng một câu `DELETE … RETURNING` (`takeWatcherIds()`), nên hai lần chuyển sang AVAILABLE cùng lúc thì mỗi người chỉ được báo 1 lần; Watch bị xoá trước khi phát SSE để thẻ hiện ngay `watching=false`.
- Bước 9: người đang ẩn chuyển sang AVAILABLE vẫn báo (quy tắc 5: đăng ký vẫn giữ khi ẩn), nội dung chỉ "<Tên> đang rảnh", không bao giờ có ghi chú.
- Bước 9: push được await trong `setPresence()` nhưng mọi lỗi chỉ ghi log (status code, không có endpoint/tên); thiếu một trong 3 biến VAPID thì push tắt, cảnh báo 1 lần, `public-key` trả `null`.
- Bước 9: `/api/push/subscribe` trả 200 `{ ok: true }`; endpoint đăng ký lại bởi user khác thì chuyển sang user đó; Huỷ chỉ xoá Watch, không huỷ push subscription của trình duyệt.
- Bước 9: nút Báo khi rảnh ẩn trên thẻ AVAILABLE và thẻ của chính mình, vẫn hiện trên thẻ đang ẩn; `viewerId` truyền từ trang server, không thêm API.
- Bước 9: bấm nút thì xin quyền + đăng ký push trước (cần thao tác người dùng) rồi mới POST watch; bị chặn quyền / trình duyệt không hỗ trợ / server chưa có khoá thì vẫn đăng ký, chỉ hiện một dòng gợi ý (iPhone kèm link `/install`).
- Bước 9: thêm `GET /api/health` (không cần đăng nhập, `SELECT 1`, 503 khi DB lỗi) sớm hơn bước 10 vì PLAN có route này mà chưa bước nào làm.
- Bước 9: cài `web-push` + `@types/web-push` (đã có trong tech stack của PLAN).
- Bước 5 (chỉnh): bảng đặt trạng thái của BOSS/ADMIN chuyển ra trang `/`; `/me` chỉ còn redirect về `/`. Thẻ của chính người xem bị ẩn khỏi bảng (prop `hideViewerCard`) vì bảng đặt trạng thái đã hiển thị trạng thái đó.
- Bước 11: người dùng duyệt làm hàng chờ "Xin gặp" dù PLAN để ngoài phạm vi (2026-12-21); mục "Ngoài phạm vi" giữ nguyên chữ theo CLAUDE.md, bước 11 là ngoại lệ đã duyệt. Báo khi rảnh vẫn tách riêng.
- Bước 11: chỉ xin gặp được người đang hiện trên bảng VÀ có role BOSS/ADMIN (khác thì 404), để hàng chờ nào cũng có người quản lý.
- Bước 11: xin gặp lại thì chỉ thay lý do (gửi rỗng = xoá lý do), giữ `createdAt` nên giữ chỗ; thứ tự hàng = `createdAt` tăng dần, trùng thì theo `id`; `position` = số người đứng trước + 1.
- Bước 11: "Mời vào"/"Bỏ qua" xoá bằng `deleteMany(id, targetId)`, xoá 0 dòng = 404, nên mời 2 lần cùng lúc chỉ gửi push 1 lần; push mời không bao giờ kèm lý do.
- Bước 11: SSE `meeting` chỉ gửi cho sếp và những người đang/vừa có yêu cầu trong hàng, không kèm tên hay lý do; client nhận thì gọi `notifyMeetingChanged()` để tải lại (snapshot sau reconnect cũng gọi).
- Bước 11: body POST rỗng được coi là `{}` (`readOptionalJsonBody()` trong `lib/http.ts`); chữ push Xin gặp ở `PUSH_TEXT` (server).
- Phím tắt (theo yêu cầu 2026-12-21): bảng trạng thái của sếp nhận phím 1–5 theo thứ tự nút; bỏ qua khi đang gõ trong ô nhập, khi giữ Ctrl/Alt/Cmd hoặc phím lặp; số phím chỉ hiện trên máy có chuột.
- Bước 12: user chỉ bị khoá (`active=false`), không xoá. Khoá = đăng xuất mọi thiết bị, rời bảng, xoá Watch/Xin gặp/push của người đó; mở khoá thì phải tick lại "hiện trên bảng".
- Bước 12: JWT chỉ dùng để biết ai đăng nhập; `getSessionUser()` đọc DB mỗi request (thêm 1 truy vấn theo khoá chính), so `sessionVersion`, lấy role từ DB. Middleware (Edge, không có DB) chỉ kiểm tra có token, nên `/login` luôn mở để tránh chuyển hướng vòng lặp.
- Bước 12: mật khẩu do admin cấp phải đổi ở lần đăng nhập đầu; trước đó mọi API qua `requireRole()` trả 403, trừ `/api/account/password`. Mật khẩu mới tối thiểu 8 ký tự.
- Bước 12: giới hạn đăng nhập trong 15 phút: 5 lần/email+IP, 30 lần/email, 50 lần/IP (văn phòng chung IP); đăng nhập đúng không bị tính. Đếm trong bộ nhớ (1 server), restart thì đếm lại. Reverse proxy phải ghi `X-Forwarded-For`; chỉ tin mục cuối cùng.
- Bước 12: chỉ BOSS/ADMIN được hiện trên bảng; admin không tự khoá hoặc tự hạ quyền mình.
- Bước 13: chỉ yêu cầu MỚI mới báo sếp, tối đa 1 lần/5 phút cho mỗi người xin; sếp đang "Không làm phiền" thì không báo (kể cả khi đang ẩn). Push chỉ có tên, không có lý do.
- Bước 13: câu trả lời lưu ở `MeetingRequest.reply` (tối đa 80 ký tự, câu mới đè câu cũ), mất cùng yêu cầu nên không có lịch sử.
- Bước 14: thư ký chỉ đổi được người role BOSS đang trên bảng, không bật/tắt Ẩn; không gửi `note` thì giữ ghi chú của sếp (vì khi ẩn thư ký không thấy ghi chú). Thẻ có thêm `isBoss`.
- Bước 9 (sửa lỗi 2026-12-23): `web-push` 4 là ESM không có default export, `import webpush` cho `undefined` nên push luôn bị tắt dù có khoá; đổi sang named import.
- Bước 12 [ui]: đổi mật khẩu xong về `/login?changed=1`; khoá và đặt lại mật khẩu phải bấm xác nhận; `/admin` chuyển về `/` nếu không phải ADMIN.
- Bước 13 [ui]: trả lời nhanh chỉ bằng chip có sẵn; đã cấp quyền thông báo thì tự đăng ký lại subscription khi mở hàng chờ.
- Bước 14 [ui]: thư ký chỉ thấy nút trên thẻ BOSS (`card.isBoss`); chọn hẹn giờ trước rồi bấm trạng thái; không gửi `note` để server giữ ghi chú của sếp.
- Bước 16: dòng đã xử lý giữ `outcome` + `resolvedAt` tối đa 2 giờ rồi scheduler xoá (khi đọc cũng bỏ qua), nên vẫn không có lịch sử; hàng chờ, `position` và danh sách của sếp chỉ tính dòng chưa có `outcome`.
- Bước 16: "Đã hiểu" dùng chung `DELETE /api/meeting/[targetId]` và chỉ báo SSE cho chính người xin (hàng chờ không đổi). Xin lại sau khi có kết quả = yêu cầu mới, xếp cuối hàng, sếp được báo lại ngay (không vướng giới hạn 5 phút, vì sếp đã xử lý yêu cầu trước).
- Bước 16 [ui]: "Xin gặp lại" gửi luôn lý do cũ; gửi yêu cầu không chờ hộp xin quyền thông báo; thẻ đang ẩn vẫn hiện/huỷ được yêu cầu đã có.
- Bước 17: đổi font sang Nunito (next/font, latin + vietnamese) vì app đang rơi về Times New Roman và Geist không có bộ tiếng Việt; chip hẹn giờ xuống dòng thay vì cuộn ngang.
- Bước 18: chỉ dùng D1 (SQLite); migration PostgreSQL bị bỏ, thay bằng `prisma/d1-migrations/`. Các giả định trước bước 18 nói về PostgreSQL, Docker, seed không còn đúng. Thư viện thêm (người dùng đã duyệt): `@opennextjs/cloudflare`, `@prisma/adapter-d1`, `wrangler`.
- Bước 18: cả app nằm trong MỘT Durable Object `main` vì bus, SSE và bộ đếm đăng nhập nằm trong bộ nhớ, và gói miễn phí chỉ cho Worker thường 10 ms CPU (không đủ cho bcrypt). Đặt ở `apac` cho gần D1.
- Bước 18: scheduler chạy bằng alarm của Durable Object mỗi 30 giây, đặt lịch lần sau trước rồi mới làm, nên lỗi một lượt không làm dừng. Object bị tạo lại thì `globalThis` vẫn còn, nên constructor gọi `startServerState()` để bỏ state cũ.
- Bước 18: mỗi sự kiện SSE chỉ nạp card một lần cho mọi người xem rồi che theo từng người; ba bảng user/presence/watch đọc song song vì mỗi truy vấn D1 là một lượt đi về.
- Bước 18: D1 không có transaction. Khoá user là một câu UPDATE duy nhất nên quyền mất ngay; bước dọn sau đó (Watch, Xin gặp, push) lỗi thì bấm lưu lại là dọn tiếp, và push không bao giờ gửi cho tài khoản đang khoá. Watch, Xin gặp, subscription và trạng thái đều ghi bằng một câu `INSERT ... ON CONFLICT`.
- Bước 18: adapter D1 đoán kiểu dữ liệu theo giá trị, nên ghi chú giống ngày giờ từng làm hỏng API; `lib/d1-column-types.ts` chỉ cho các cột ngày giờ thật được coi là ngày giờ.
- Bước 18: SQLite không giới hạn độ dài cột; giới hạn do Zod kiểm tra ở mọi đường ghi. Tên được sắp xếp bằng `localeCompare("vi")` vì SQLite xếp "Đ" sau "Z".
- Bước 18: `worker.ts` tự ghi `x-forwarded-proto`, `x-forwarded-host`, `x-forwarded-for` (từ `cf-connecting-ip`), không tin giá trị client gửi.
- Bước 18 [ui]: manifest chuyển từ `app/manifest.ts` sang `app/manifest.webmanifest/route.ts` vì Next tự chèn link không có `crossorigin`; link duy nhất nằm trong `layout.tsx`.
- Bước 19: form dùng `noValidate` + `FormField` vì câu báo lỗi của trình duyệt theo ngôn ngữ trình duyệt, không theo app; ô email đăng nhập là controlled vì React 19 xoá ô uncontrolled sau mỗi server action.
- Bước 20: `npm run dev` là `next dev` chạy trong Node, lấy D1 cục bộ qua `getPlatformProxy()` của `wrangler` (không thêm thư viện), scheduler chạy bằng `setInterval` 30 giây trong `lib/dev-runtime.ts`. Chế độ này không đi qua `worker.ts` và Durable Object, nên phần đó phải thử bằng `cf:build` + `cf:dev`.
- Bước 20: `.dev.vars` là nơi duy nhất đặt secret ở local; `npm run dev` nạp nó trước nên nó thắng `.env` cũ.
- Bước 20: khi chép dữ liệu PostgreSQL sang D1 cục bộ thì bỏ `PushSubscription`, vì subscription gắn với khoá VAPID cũ; ai cần thì bấm bật thông báo lại.
- Bước 20: `PushPayload` có thêm `tag` (lead chốt): `available:<id sếp>`, `meeting-request:<id người xin>`, `meeting-answer:<id sếp>` (mời vào và trả lời nhanh dùng chung). Chỉ chứa id. `public/sw.js` do FE đổi để dùng trường này.
- Bước 20 [ui]: đổi sang trạng thái khác thì ghi chú đã lưu bị xoá (người dùng duyệt), chữ đang gõ chưa lưu thì gửi kèm; thư ký đổi trạng thái vẫn giữ ghi chú. Giờ kết thúc chỉ lưu bằng nút "Đặt giờ"/Enter, giờ đã qua được hiểu là ngày mai và ghi rõ trên màn hình.
- Bước 20 [ui]: trang nhận được cookie nhưng không còn phiên hợp lệ cũng được coi là hết phiên; đang ẩn thì form Xin gặp mới giữ nguyên chữ nhưng khoá nút gửi; đăng xuất lúc mất mạng thì chặn lại và báo.
- Bước 20 [ui]: client dùng đúng schema email của server; mật khẩu mới giữ một ô cho mỗi người; cảnh báo rời trang chặn được tải lại, đóng tab, link trong app, không chặn nút Back; mất kết nối báo bằng dải cố định trên đầu bảng.
- Bước 20: phiên đăng nhập dài 30 ngày, tính lại mỗi lần MỞ hoặc TẢI LẠI trang (`lib/auth/renewal.ts`), không tính lại khi prefetch, chuyển trang trong app, server action hay ở `/login`. Lý do: Auth.js ký lại cookie cũ ở mọi request qua middleware, và trên Cloudflare bản đó đè cookie của lần đăng xuất/đăng nhập vừa xong. Ai giữ một tab mở 30 ngày không tải lại lần nào thì phải đăng nhập lại (lead đồng ý).
- Bước 20: khe hở còn lại: hai tab cùng máy, tab B đang tải trang đúng lúc bấm Đăng xuất ở tab A thì cookie của tab B có thể về sau và phiên còn sống trên máy đó. Muốn chặn hẳn phải lưu danh sách phiên đã đăng xuất ở server (thêm bảng).
- Bước 20 [ui]: dải mất kết nối giữ `fixed`, khi hiện thì thêm `padding-top` cho `body` (có chuyển động 150ms) thay vì dùng sticky, vì dải nằm sâu trong cây component.
- Bước 20 [ui]: ô trong form có sẵn khi mở trang (đăng nhập, đổi mật khẩu) để uncontrolled và đọc thẳng từ ô lúc gửi; form đăng nhập gọi server action bằng tay để React không xoá ô sau khi gửi.
