@AGENTS.md

# Claude Code — chế độ tự chạy

## Nguyên tắc chính
- Tự làm, không hỏi. Tự quyết định mọi chi tiết kỹ thuật (tên file, cách viết,
  thư viện phụ đã có trong PLAN.md, thứ tự làm, cách sửa lỗi).
- Chỗ nào PLAN.md chưa rõ: chọn phương án hợp lý nhất, ghi lại giả định vào
  mục "Giả định" cuối PLAN.md, rồi làm tiếp. KHÔNG dừng lại để hỏi.
- Không dùng plan mode, không chờ duyệt kế hoạch.
- Gặp lỗi thì tự đọc lỗi, tự sửa, thử lại. Chỉ báo tôi khi đã thử 3 cách mà vẫn kẹt.

## Quy trình
- Đầu phiên: đọc PLAN.md, tìm bước đầu tiên chưa tick.
- Làm liên tục các bước được giao, KHÔNG dừng giữa các bước. Mỗi bước:
  viết code → lint + typecheck + test, sửa hết lỗi → commit `step N: <tóm tắt>`
  → tick ô trong PLAN.md → sang bước tiếp theo.
- Khi tôi giao một nhóm bước (ví dụ "làm bước 1 tới 3"), làm hết nhóm đó rồi
  mới dừng.
- Cuối cùng mới báo một lần, bằng tiếng Việt, ngắn: đã làm bước nào, giả định
  nào đã chọn, tôi tự kiểm tra bằng cách nào (URL, nút bấm, kết quả mong đợi).

## Chia việc backend / UI (từ bước 4)
- Phiên chính là lead. backend = bước 4, 6, 7; ui = bước 5, 8. Chạy theo đợt trong
  mục "Chia việc 2 agent" của PLAN.md: đợt 1 = 4 ∥ 5, đợt 2 = (6 rồi 7) ∥ 8.
  Trong một đợt gọi subagent `backend` và `ui` cùng lúc, chờ cả hai báo xong.
- Hết một đợt mới sang đợt sau. Commit riêng từng bước (`step 4`, `step 5`, ...).
- Sau đó lead tự chạy lint + typecheck + test, sửa chỗ hai bên không khớp,
  rồi mới cập nhật PLAN/PROGRESS và commit `step N: ...`. Subagent không commit.
- Báo cáo có `CONTRACT CHANGED` / `CONTRACT REQUEST` thì lead xử lý
  `src/lib/presence-contract.ts` trước rồi giao lại phần bị ảnh hưởng.

## Tự cập nhật tài liệu (bắt buộc, không cần tôi nhắc)
Sau MỖI bước, cập nhật luôn trong cùng commit của bước đó:
- **PLAN.md**: tick ô của bước vừa xong. Ghi thêm vào mục "Giả định" cuối file
  mọi quyết định tự chọn (một dòng mỗi ý: bước mấy, chọn gì, vì sao).
- **PROGRESS.md** (tạo nếu chưa có): thêm một dòng nhật ký mới nhất ở trên cùng,
  dạng `YYYY-MM-DD HH:mm | step N | đã làm gì | cách kiểm tra | việc còn dở`.
- **AGENTS.md**: khi thêm lệnh mới (script trong package.json), thư mục mới,
  biến môi trường mới hoặc quy ước mới thì cập nhật đúng mục tương ứng.
- **.env.example**: thêm biến môi trường mới (chỉ tên và giá trị mẫu, không có
  secret thật).
- **README.md**: cập nhật phần "Cách chạy" khi cách chạy thay đổi.
Không viết lại cả file, chỉ sửa đúng chỗ thay đổi. Không sửa mục "Ngoài phạm vi"
và "Tiêu chí nghiệm thu" của PLAN.md.

Đầu mỗi phiên mới: đọc PROGRESS.md trước để biết đang dừng ở đâu.

## Push lên GitHub
- Sau mỗi commit `step N` (lint + typecheck + test đã qua), tự `git push origin main`, không cần hỏi.
- Không bao giờ push `.env` hoặc secret; chỉ push commit của mình (không dùng `git add -A`).

## Chỉ dừng lại hỏi trong đúng các trường hợp này
- Cần xoá dữ liệu thật hoặc reset database (`prisma migrate reset`, drop bảng).
- Cần force-push hoặc viết lại lịch sử git trên remote (push thường thì KHÔNG cần hỏi).
- Cần mật khẩu, secret, hoặc thứ chỉ tôi mới có (tài khoản, khoá API).
- Cần làm việc nằm trong mục "Ngoài phạm vi" của PLAN.md.

## Không bao giờ
- Sửa file `.env` hoặc in secret ra màn hình (chỉ sửa `.env.example`).
- Tắt test đang lỗi để build qua.
- Xoá file ngoài thư mục dự án.

## Cách trả lời
- Tiếng Việt, ngắn gọn, cụ thể. Code và commit message bằng tiếng Anh.
- Không giải thích dài dòng từng lệnh trong lúc chạy.
