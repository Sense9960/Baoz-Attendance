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
  throttled: "Thử sai quá nhiều lần. Đợi 15 phút rồi thử lại.",
} as const;

export const COMMON_TEXT = {
  hello: "Xin chào",
  signOut: "Đăng xuất",
} as const;

export const BOARD_TEXT = {
  title: "Trạng thái văn phòng",
  loading: "Đang tải…",
  reconnecting: "Mất kết nối, đang thử lại…",
  empty: "Chưa có ai hiển thị trạng thái.",
  loadError: "Không tải được dữ liệu. Thử lại",
  retry: "Thử lại",
  since: "từ",
  until: "đến",
} as const;

export const WATCH_TEXT = {
  notify: "Báo khi rảnh",
  error: "Không thực hiện được. Thử lại.",
  alreadyAvailable: "Người này vừa chuyển sang Có mặt.",
  noPush: "Chưa bật được thông báo trên máy này, bạn sẽ không nhận được tin báo.",
  permissionDenied: "Bạn đã chặn thông báo, vẫn đăng ký nhưng sẽ không nhận được báo.",
  notConfigured: "Máy chủ chưa bật thông báo đẩy, bạn sẽ chỉ thấy khi mở ứng dụng.",
  subscribed: "Đã đăng ký ✓",
  cancel: "Huỷ",
  installHint: "Trên iPhone, hãy cài ứng dụng lên màn hình chính để nhận thông báo.",
  installLink: "Xem cách cài",
} as const;

export const MEETING_TEXT = {
  request: "Xin gặp",
  reasonLabel: "Lý do (không bắt buộc)",
  reasonPlaceholder: "Ví dụ: Cần chữ ký hợp đồng",
  send: "Gửi",
  update: "Cập nhật lý do",
  edit: "Sửa lý do",
  close: "Đóng",
  cancel: "Huỷ",
  sending: "Đang gửi…",
  position: (n: number) => (n <= 1 ? "Bạn đang đứng đầu hàng chờ" : `Bạn đang thứ ${n} trong hàng chờ`),
  yourReason: "Lý do",
  error: "Không thực hiện được. Thử lại.",
  notFound: "Không xin gặp được người này.",
  queueTitle: "Người xin gặp",
  queueEmpty: "Chưa có ai xin gặp",
  queueLoadError: "Không tải được hàng chờ.",
  queueRetry: "Thử lại",
  invite: "Mời vào",
  dismiss: "Bỏ qua",
  noReason: "Không ghi lý do",
  waited: (text: string) => `chờ ${text}`,
  justNow: "vừa xin",
  minutes: (n: number) => `${n} phút`,
  hours: (h: number, m: number) => (m === 0 ? `${h} giờ` : `${h} giờ ${m} phút`),
  queueCount: (n: number) => `${n} người`,
  inviteLabel: (name: string) => `Mời ${name} vào`,
  dismissLabel: (name: string) => `Bỏ qua yêu cầu của ${name}`,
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
  reconnecting: "Mất kết nối, đang thử lại…",
  retry: "Thử lại",
} as const;

export const INSTALL_TEXT = {
  title: "Cài ứng dụng",
  subtitle: "Thêm Office Status vào màn hình chính để mở nhanh và nhận thông báo.",
  back: "Về bảng trạng thái",
  link: "Cài ứng dụng lên điện thoại",
  installed: "Đã cài xong ✓",
  installedHint: "Bạn đang mở ứng dụng từ màn hình chính.",
  iphone: {
    title: "iPhone (Safari)",
    steps: [
      "Mở trang này bằng Safari.",
      "Bấm nút Chia sẻ ở thanh dưới.",
      "Chọn \"Thêm vào MH chính\", rồi bấm Thêm.",
    ],
  },
  android: {
    title: "Android (Chrome)",
    steps: [
      "Mở trang này bằng Chrome.",
      "Bấm nút ⋮ ở góc trên bên phải.",
      "Chọn \"Cài đặt ứng dụng\" hoặc \"Thêm vào màn hình chính\".",
    ],
  },
} as const;
