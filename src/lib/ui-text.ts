// Vietnamese UI copy, kept in one place (see AGENTS.md).

export const APP_TEXT = {
  name: "Office Status",
  description: "Trạng thái văn phòng theo thời gian thực",
} as const;

export const LOGIN_TEXT = {
  title: "Đăng nhập",
  subtitle: "Office Status – trạng thái văn phòng",
  email: "Email",
  password: "Mật khẩu",
  submit: "Đăng nhập",
  submitting: "Đang đăng nhập…",
  invalid: "Sai email hoặc mật khẩu.",
} as const;

export const COMMON_TEXT = {
  hello: "Xin chào",
  signOut: "Đăng xuất",
} as const;

export const BOARD_TEXT = {
  title: "Trạng thái văn phòng",
  loading: "Đang tải…",
  empty: "Chưa có ai hiển thị trạng thái.",
  loadError: "Không tải được dữ liệu. Thử lại",
  retry: "Thử lại",
  since: "từ",
  until: "đến",
  openMyPanel: "Đặt trạng thái của tôi",
} as const;

export const ME_TEXT = {
  title: "Trạng thái của tôi",
  back: "Về bảng trạng thái",
  statusGroup: "Chọn trạng thái",
  durationGroup: "Hẹn giờ",
  noTimer: "Không hẹn giờ",
  minutes15: "15 phút",
  minutes30: "30 phút",
  hour1: "1 giờ",
  untilTime: "Tới giờ…",
  untilTimeLabel: "Chọn giờ kết thúc",
  note: "Ghi chú",
  notePlaceholder: "Ví dụ: Họp với khách tới 11h",
  hiddenSwitch: "Ẩn trạng thái",
  hiddenHint: "Nhân viên chỉ thấy \"Không hiển thị\".",
  watchers: (n: number) => (n === 0 ? "Chưa có ai chờ báo" : `${n} người đang chờ báo`),
  saving: "Đang lưu…",
  saveNote: "Lưu ghi chú",
  saveError: "Không lưu được. Thử lại.",
  forbidden: "Bạn không có quyền đổi trạng thái.",
  loadError: "Không tải được trạng thái của bạn.",
  loading: "Đang tải…",
  retry: "Thử lại",
} as const;
