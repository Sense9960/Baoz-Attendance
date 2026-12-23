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
  expired: "Phiên đăng nhập đã hết. Hãy đăng nhập lại.",
  throttled: "Thử sai quá nhiều lần. Đợi 15 phút rồi thử lại.",
} as const;

// Shown under a field. The browser's own messages follow the browser's language, not the app's.
export const FORM_TEXT = {
  emailMissing: "Bạn chưa nhập email.",
  emailInvalid: "Email chưa đúng, ví dụ: ten@congty.vn",
  passwordMissing: "Bạn chưa nhập mật khẩu.",
  nameMissing: "Bạn chưa nhập họ tên.",
} as const;

export const ERROR_PAGE_TEXT = {
  notFoundTitle: "Không tìm thấy trang này",
  notFoundBody: "Đường dẫn có thể đã đổi hoặc gõ nhầm.",
  errorTitle: "Có lỗi xảy ra",
  errorBody: "Bấm Thử lại. Nếu vẫn lỗi, hãy tải lại trang sau ít phút.",
  retry: "Thử lại",
  home: "Về bảng trạng thái",
} as const;

export const COMMON_TEXT = {
  offline: "Mất kết nối mạng. Kiểm tra mạng rồi thử lại.",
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
  subscribing: "Đang đăng ký…",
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
  targetHidden: (name: string) => `${name} vừa ẩn trạng thái nên chưa gửi được. Chữ bạn gõ vẫn được giữ.`,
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
  replyGroup: (name: string) => `Trả lời nhanh cho ${name}`,
  replyLabel: "Trả lời nhanh",
  reply: "Trả lời",
  pushEnable: "Bật thông báo",
  pushEnabling: "Đang bật…",
  pushOn: "Đã bật thông báo trên máy này ✓",
  pushOnShort: "Đã bật thông báo",
  pushDenied: "Thông báo đang bị chặn. Hãy cho phép trong cài đặt trình duyệt.",
  pushNotConfigured: "Máy chủ chưa bật thông báo đẩy.",
  pushFailed: "Chưa bật được thông báo trên máy này.",
  requesterPushDenied: "Thông báo đang bị chặn, hãy mở ứng dụng để xem phản hồi.",
  invited: (name: string) => `${name} mời bạn vào`,
  notNow: (name: string) => `${name} chưa gặp được lúc này`,
  askAgain: "Xin gặp lại",
  acknowledge: "Đã hiểu",
} as const;

export const ROLE_TEXT = {
  BOSS: "Sếp",
  STAFF: "Nhân viên",
  ADMIN: "Quản trị",
  SECRETARY: "Thư ký",
} as const;

export const SECRETARY_TEXT = {
  title: "Đặt trạng thái hộ",
  saved: "Đã lưu ✓",
  notBoss: "Chỉ đổi được trạng thái của sếp.",
} as const;

export const ACCOUNT_TEXT = {
  link: "Tài khoản",
  title: "Đổi mật khẩu",
  back: "Về bảng trạng thái",
  mustChange: "Bạn đang dùng mật khẩu tạm. Hãy đổi mật khẩu để tiếp tục.",
  current: "Mật khẩu hiện tại",
  next: "Mật khẩu mới",
  confirm: "Nhập lại mật khẩu mới",
  hint: (n: number) => `Ít nhất ${n} ký tự. Đổi xong bạn sẽ đăng nhập lại trên mọi thiết bị.`,
  submit: "Đổi mật khẩu",
  submitting: "Đang đổi…",
  currentMissing: "Bạn chưa nhập mật khẩu hiện tại.",
  nextMissing: "Bạn chưa nhập mật khẩu mới.",
  confirmMissing: "Bạn chưa nhập lại mật khẩu mới.",
  tooShort: (n: number) => `Mật khẩu mới cần ít nhất ${n} ký tự.`,
  tooLong: "Mật khẩu mới quá dài.",
  mismatch: "Hai lần nhập mật khẩu mới không khớp.",
  unchanged: "Mật khẩu mới phải khác mật khẩu cũ.",
  error: "Không đổi được mật khẩu. Thử lại.",
  changed: "Đã đổi mật khẩu. Đăng nhập lại bằng mật khẩu mới.",
} as const;

export const ADMIN_TEXT = {
  link: "Quản lý tài khoản",
  title: "Quản lý tài khoản",
  back: "Về bảng trạng thái",
  loading: "Đang tải…",
  loadError: "Không tải được danh sách.",
  retry: "Thử lại",
  error: "Không thực hiện được. Thử lại.",
  newUser: "Thêm tài khoản",
  create: "Tạo",
  edit: "Sửa",
  save: "Lưu",
  saving: "Đang lưu…",
  cancel: "Huỷ",
  name: "Họ tên",
  jobTitle: "Chức vụ",
  email: "Email",
  role: "Vai trò",
  showStatus: "Hiện trên bảng trạng thái",
  you: "bạn",
  onBoard: "Trên bảng",
  locked: "Đang khoá",
  mustChange: "Chưa đổi mật khẩu",
  lock: "Khoá",
  unlock: "Mở khoá",
  resetPassword: "Đặt lại mật khẩu",
  confirmLock: "Khoá tài khoản này? Người dùng bị đăng xuất ngay.",
  confirmReset: "Tạo mật khẩu mới? Người dùng bị đăng xuất ngay.",
  confirmResetSelf: "Tạo mật khẩu mới cho chính bạn? Bạn sẽ bị đăng xuất, hãy chép mật khẩu trước khi rời trang.",
  password: "Mật khẩu",
  passwordFor: (email: string) => `Mật khẩu mới của ${email}`,
  passwordOnce: "Chỉ hiện một lần. Sao chép và gửi cho người dùng.",
  copy: "Sao chép",
  copied: "Đã chép ✓",
  copyFailed: "Không sao chép được, hãy chọn mật khẩu và chép tay.",
  done: "Xong",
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
  setTime: "Đặt giờ",
  timeMissing: "Bạn chưa chọn giờ.",
  tomorrow: (time: string) => `${time} ngày mai`,
  onDate: (time: string, date: string) => `${time} ngày ${date}`,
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
  summaryUntil: (time: string) => `tới ${time}`,
  summaryNoTimer: "không hẹn giờ",
  summaryHidden: "Đang ẩn: nhân viên không thấy trạng thái này.",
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
