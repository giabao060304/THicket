import { roleNames } from '@/lib/access';
import { col, entity, field, nameOf, orderLookup, pick, scopedApi, states, text } from './data';
import type { Field, ImageField, Mutation, Resource, Row } from './data';
import { fixtures } from './catalog';
import { shiftPeriods } from './shift-timing';

const at = (path: string, postfix = '') => (row: Row) => path + '/' + encodeURIComponent(text(row.id)) + postfix;
const search = { search: true };
const idText = (row: Row) => text(row.id);
const state = (keys: string[]) => Object.fromEntries(keys.map((key) => [key, states[key]]));
const filter = (name: string, label: string, keys: string[]) => ({ ...pick(name, label, state(keys)), optional: true });
const byRole = (item: Row) => roleNames[text(item.code)] ?? text(item.code);
const ids = (path: string) => scopedApi<{ id: string }[]>(path).then((items) => items.map((item) => item.id));
const systemRoles = new Set(Object.keys(roleNames));

const manageUserStatus = pick('status', 'Trạng thái', state(['ACTIVE', 'LOCKED', 'DISABLED']));
const settingsKeys = {
  'system.name': 'Tên hệ thống', 'club.contact_email': 'Email liên hệ', 'club.contact_phone': 'Số điện thoại liên hệ',
  'ticket.max_per_order': 'Số vé tối đa mỗi đơn', 'ticket.max_per_customer_per_match': 'Số vé tối đa mỗi khách/trận',
  'seat_hold.duration_seconds': 'Thời hạn giữ ghế (giây)', 'payment.duration_seconds': 'Thời hạn thanh toán (giây)',
  'check_in.opens_before_seconds': 'Mở soát vé trước giờ thi đấu (giây)', 'check_in.closes_after_seconds': 'Đóng soát vé sau giờ thi đấu (giây)',
  'refund.fee_percent': 'Phí hoàn vé (%)', 'cancellation.policy': 'Chính sách hủy', 'refund.policy': 'Chính sách hoàn vé',
  'promotion.policy': 'Chính sách ưu đãi', 'notifications.channels': 'Kênh thông báo',
  'legal.terms': 'Điều khoản', 'legal.privacy_policy': 'Chính sách riêng tư', 'system.maintenance': 'Chế độ bảo trì',
};
const defaultSettings = new Set(['system.name', 'ticket.max_per_order', 'ticket.max_per_customer_per_match', 'seat_hold.duration_seconds', 'system.maintenance']);
const settingValue = { ...field('value', 'Giá trị cấu hình', 'json'), help: 'Nhập JSON. Ví dụ 600, true hoặc "THicket".' };
const orderColumns = [col('code', 'Mã đơn'), col('channel', 'Kênh', 'status'), col('totalAmount', 'Giá trị', 'money'),
  col('status', 'Trạng thái', 'status'), col('createdAt', 'Tạo lúc', 'time')];
const orderFilters = [filter('status', 'Trạng thái', ['PENDING_PAYMENT', 'CONFIRMED', 'REFUND_PENDING', 'REFUNDED', 'CANCELLED', 'EXPIRED'])];
const promotionFields = [
  field('code', 'Mã ưu đãi'), pick('discountType', 'Cách giảm', { PERCENT: 'Phần trăm', FIXED: 'Số tiền cố định' }),
  field('value', 'Mức giảm', 'money'), field('startsAt', 'Bắt đầu', 'datetime-local'), field('endsAt', 'Kết thúc', 'datetime-local'),
  { ...fixtures, optional: true, nullable: true }, { ...entity('sectionId', 'Khu vực', 'sections', search, true), nullable: true },
  { ...field('maxUses', 'Lượt dùng tối đa', 'number', true), nullable: true },
  { ...field('maxUsesPerUser', 'Lượt dùng mỗi khách', 'number', true), nullable: true },
  { ...field('minAmount', 'Giá trị đơn tối thiểu (₫)', 'money', true), nullable: true },
  { ...field('maxDiscount', 'Mức giảm tối đa (₫)', 'money', true), nullable: true },
];
const newsFields = [
  field('title', 'Tiêu đề'), field('slug', 'Đường dẫn ngắn'), pick('category', 'Chuyên mục', {
    GENERAL: 'Tin chung', TICKET_SALES: 'Bán vé', MATCH_SCHEDULE: 'Lịch thi đấu', GUIDE: 'Hướng dẫn',
  }),
  { ...field('summary', 'Tóm tắt', 'textarea', true), nullable: true },
  { ...field('featured', 'Tin nổi bật', 'boolean'), initial: 'false' },
];
const newsImages: ImageField[] = [{
  upload: 'coverImage', url: 'imageUrl', label: 'Ảnh bìa bài viết', maxSide: 1200, privatePreview: true,
}];
const shiftFields = (match?: Row): Field[] => [
  entity('userId', 'Nhân viên', 'users/directory/shifts', search),
  pick('duty', 'Nhiệm vụ', state(['TICKET_SALES', 'CHECK_IN', 'SUPPORT'])),
  { name: 'gateId', label: 'Cổng soát vé', help: 'Chọn cổng thuộc sân của trận đấu.', visible: (values) => values.duty === 'CHECK_IN', lookup: (values) => {
    const stadiumId = text((match?.stadium as Row | undefined)?.id);
    return stadiumId ? { path: 'stadiums/' + stadiumId + '/gates?active=true', label: nameOf } :
      values.matchId ? { path: 'staff-assignments/gates/' + values.matchId, label: nameOf } : undefined;
  } },
  field('startDate', 'Ngày bắt đầu ca', 'date'), field('endDate', 'Ngày kết thúc ca', 'date'),
  { ...pick('period', 'Buổi làm', shiftPeriods), help: 'Giờ Việt Nam (UTC+7). Chọn cùng ngày nếu chỉ làm một ca. Với nhiều ngày, mỗi ngày có một ca cùng khung giờ.' },
];
export const orderRequest: Mutation = {
  label: 'Yêu cầu hoàn vé', method: 'POST', path: 'refunds',
  fields: [
    { name: 'orderId', label: 'Đơn đã thanh toán', lookup: { ...orderLookup, filter: (item) =>
      ['CONFIRMED', 'PARTIALLY_REFUNDED'].includes(text(item.status)) } },
    { name: 'ticketIds', label: 'Vé cần hoàn', type: 'csv', optional: true, help: 'Để trống nếu yêu cầu hoàn toàn bộ vé còn hiệu lực.',
      lookup: (values) => values.orderId ? {
        path: 'tickets?orderId=' + values.orderId, label: (item) => text(item.code), filter: (item) => item.status === 'ISSUED',
      } : undefined },
    field('reason', 'Lý do hoàn vé', 'textarea'),
  ],
};
export const refundColumns = [col('reason', 'Lý do'), col('amount', 'Số tiền', 'money'),
  col('status', 'Trạng thái', 'status'), col('createdAt', 'Yêu cầu lúc', 'time'), col('resolutionNote', 'Phản hồi')];
const refundAction = (label: string, action: string, statuses: string[], extra: Field[] = []): Mutation => ({
  label, method: 'PATCH', permission: 'refunds:manage', path: at('refunds', '/status'), fields: extra,
  body: (data) => ({ ...data, action }), available: (row) => statuses.includes(text(row.status)),
  confirm: action === 'CONFIRM' ? 'Xác nhận sau khi tiền đã được hoàn qua kênh thanh toán.' : undefined,
});
const checkColumns = [col('success', 'Qua cổng'), col('reason', 'Lý do', 'status'), col('createdAt', 'Thời điểm', 'time')];
const shiftColumns = [col('match.homeTeam.name', 'Đội nhà'), col('match.awayTeam.name', 'Đội khách'),
  col('duty', 'Nhiệm vụ', 'status'), col('period', 'Buổi', 'status'), col('gate.code', 'Cổng'), col('startsAt', 'Bắt đầu', 'time'),
  col('endsAt', 'Kết thúc', 'time'), col('clockedInAt', 'Vào ca', 'time'), col('clockedOutAt', 'Ra ca', 'time'),
  col('cancelledAt', 'Hủy lúc', 'time')];

export const operations: Record<string, Resource> = {
  users: {
    title: 'Tài khoản', description: 'Tạo nhân viên, quản lý hồ sơ và cấp quyền truy cập.', path: 'users', search: true,
    columns: [col('fullName', 'Họ tên'), col('email', 'Email'), col('status', 'Trạng thái', 'status'), col('createdAt', 'Ngày tạo', 'time')],
    filters: [{ ...pick('role', 'Vai trò', roleNames), optional: true }, { ...manageUserStatus, optional: true }],
    create: { label: 'Tạo nhân viên', method: 'POST', path: 'users/staff', permission: 'users:write', fields: [
      field('fullName', 'Họ tên'), field('email', 'Email', 'email'), { ...field('password', 'Mật khẩu tạm thời', 'password'), minLength: 12 },
      { ...pick('role', 'Vai trò', { STAFF: roleNames.STAFF, MANAGER: roleNames.MANAGER }), initial: 'STAFF' },
    ] },
    actions: [
      { label: 'Sửa hồ sơ', method: 'PATCH', path: at('users'), permission: 'users:write',
        fields: [field('fullName', 'Họ tên'), { ...field('phone', 'Điện thoại', 'text', true), nullable: true }],
        images: [{ upload: 'avatarImage', url: 'avatarUrl', label: 'Ảnh đại diện' }] },
      { label: 'Đổi trạng thái', method: 'PATCH', path: at('users', '/status'), permission: 'users:write', fields: [manageUserStatus] },
      { label: 'Xóa tài khoản', method: 'DELETE', path: at('users'), permission: 'users:write',
        confirm: 'Tài khoản sẽ mất quyền đăng nhập. Lịch sử nghiệp vụ vẫn được lưu.' },
      { label: 'Gán vai trò', method: 'PUT', path: at('users', '/roles'), permission: 'users:write',
        fields: [{ ...entity('roleIds', 'Vai trò', 'roles', { label: byRole }, true), type: 'csv' }],
        loadValues: async (row) => ({ roleIds: await ids(at('users', '/roles')(row)) }),
        body: (data) => ({ roleIds: data.roleIds ?? [] }) },
    ],
  },
  roles: {
    title: 'Vai trò và phân quyền', description: 'Tạo vai trò và cấp quyền theo nhiệm vụ.', path: 'roles',
    columns: [col('code', 'Mã vai trò'), col('createdAt', 'Ngày tạo', 'time'), col('updatedAt', 'Cập nhật', 'time')],
    create: { label: 'Tạo vai trò', method: 'POST', path: 'roles', permission: 'roles:write', fields: [field('code', 'Mã vai trò')] },
    actions: [
      { label: 'Đổi mã', method: 'PATCH', path: at('roles'), permission: 'roles:write', fields: [field('code', 'Mã vai trò')],
        available: (row) => !systemRoles.has(text(row.code)) },
      { label: 'Sửa quyền', method: 'PUT', path: at('roles', '/permissions'), permission: 'roles:write',
        fields: [{ ...entity('permissionIds', 'Quyền', 'roles/catalog/permissions', {}, true), type: 'csv' }],
        loadValues: async (row) => ({ permissionIds: await ids(at('roles', '/permissions')(row)) }),
        body: (data) => ({ permissionIds: data.permissionIds ?? [] }) },
      { label: 'Xóa vai trò', method: 'DELETE', path: at('roles'), permission: 'roles:write',
        available: (row) => !systemRoles.has(text(row.code)), confirm: 'Chỉ xóa vai trò tùy chỉnh khi không còn tài khoản sử dụng.' },
    ],
  },
  settings: {
    title: 'Cấu hình hệ thống', description: 'Quản lý hạn mức mua vé, thời hạn giao dịch và chính sách.', path: 'settings',
    columns: [col('key', 'Khóa cấu hình'), col('value', 'Giá trị', 'json'), col('updatedAt', 'Cập nhật', 'time')],
    create: { label: 'Đặt cấu hình', method: 'PUT', path: (_row, values) => 'settings/' + encodeURIComponent(values.key),
      permission: 'settings:write', fields: [pick('key', 'Cấu hình', settingsKeys), settingValue], body: (data) => ({ value: data.value }) },
    actions: [
      { label: 'Sửa giá trị', method: 'PUT', path: (row) => 'settings/' + encodeURIComponent(text(row.key)), permission: 'settings:write', fields: [settingValue] },
      { label: 'Khôi phục mặc định', method: 'POST', path: (row) => 'settings/' + encodeURIComponent(text(row.key)) + '/reset',
        permission: 'settings:write', available: (row) => defaultSettings.has(text(row.key)), confirm: 'Áp dụng lại giá trị mặc định của hệ thống.' },
      { label: 'Xóa giá trị', method: 'DELETE', path: (row) => 'settings/' + encodeURIComponent(text(row.key)),
        permission: 'settings:write', confirm: 'Xóa giá trị được lưu cho cấu hình này.' },
    ],
  },
  audit: {
    title: 'Nhật ký hoạt động', description: 'Theo dõi những thay đổi được ghi nhận trên hệ thống.', path: 'audit-logs',
    columns: [col('action', 'Thao tác'), col('entityType', 'Đối tượng'), col('actorId', 'Người thực hiện'), col('createdAt', 'Thời điểm', 'time')],
    filters: [field('action', 'Mã thao tác', 'text', true), field('entityType', 'Loại đối tượng', 'text', true)],
    detailPath: at('audit-logs'),
  },
  orders: {
    title: 'Đơn đặt vé', description: 'Tra cứu đơn theo mã, email hoặc số điện thoại khách hàng.', path: 'orders/admin',
    columns: [...orderColumns, col('customerEmail', 'Email khách')], search: true, filters: orderFilters,
  },
  'counter-orders': {
    title: 'Giao dịch của tôi', description: 'Tra cứu đơn và tiếp tục thu tiền đơn tại quầy còn hạn.', path: 'orders/counter/me',
    columns: orderColumns, search: true, filters: orderFilters,
    actions: [{
      label: 'Xác nhận đã nhận tiền mặt', method: 'POST', path: (row) => 'payments/orders/' + idText(row) + '/cash',
      permission: 'sales:counter', fields: [field('amount', 'Số tiền đã nhận (₫)', 'money')],
      values: (row) => ({ amount: row.totalAmount }),
      available: (row) => row.status === 'PENDING_PAYMENT' && Date.parse(text(row.expiresAt)) > Date.now(),
      confirm: 'Chỉ xác nhận sau khi đã thu đủ tiền mặt.',
    }],
  },
  payments: {
    title: 'Đối soát thanh toán', description: 'Kiểm tra giao dịch và xác nhận chuyển khoản đã nhận.', path: 'payments',
    columns: [col('provider', 'Kênh', 'status'), col('amount', 'Số tiền', 'money'), col('status', 'Trạng thái', 'status'),
      col('reviewReason', 'Lý do đối soát'), col('createdAt', 'Tạo lúc', 'time')],
    filters: [filter('provider', 'Kênh', ['BANK_TRANSFER', 'PAYOS', 'CASH', 'INTERNAL']), filter('status', 'Trạng thái', ['PENDING', 'SUCCESS', 'REVIEW_REQUIRED', 'CANCELLED'])],
    actions: [
      { label: 'Đối soát PayOS', method: 'POST', path: at('payments', '/reconcile'), permission: 'payments:reconcile',
        available: (row) => row.provider === 'PAYOS' && row.status !== 'SUCCESS', confirm: 'Đối chiếu trạng thái với giao dịch trên PayOS.' },
      { label: 'Xác nhận chuyển khoản', method: 'POST', path: at('payments', '/confirm-transfer'), permission: 'payments:reconcile',
        available: (row) => row.provider === 'BANK_TRANSFER' && ['PENDING', 'REVIEW_REQUIRED'].includes(text(row.status)),
        fields: [field('amount', 'Số tiền thực nhận (₫)', 'money'), field('transactionReference', 'Mã giao dịch ngân hàng'),
          field('content', 'Nội dung chuyển khoản')], confirm: 'Đối chiếu sao kê trước khi xác nhận đã nhận tiền.' },
    ],
  },
  promotions: {
    title: 'Khuyến mãi', description: 'Thiết lập mã giảm giá, thời hạn và giới hạn sử dụng.', path: 'promotions',
    columns: [col('code', 'Mã ưu đãi'), col('value', 'Mức giảm'), col('discountType', 'Loại'), col('startsAt', 'Bắt đầu', 'time'),
      col('endsAt', 'Kết thúc', 'time'), col('active', 'Hoạt động')],
    create: { label: 'Tạo khuyến mãi', method: 'POST', path: 'promotions', permission: 'promotions:write', fields: promotionFields },
    actions: [
      { label: 'Chỉnh sửa', method: 'PUT', path: at('promotions'), permission: 'promotions:write', fields: promotionFields,
        body: (data, row) => ({ ...data, ticketTypeId: row.ticketTypeId ?? null }) },
      { label: 'Bật / tắt', method: 'PATCH', path: at('promotions', '/active'), permission: 'promotions:write',
        fields: [field('active', 'Đang hoạt động', 'boolean')] },
    ],
  },
  assignments: {
    title: 'Phân ca nhân viên', description: 'Phân công bán vé, soát vé và hỗ trợ theo trận và giờ làm.', path: 'staff-assignments',
    columns: [col('user.fullName', 'Nhân viên'), ...shiftColumns], filters: [
      { ...fixtures, optional: true }, { ...pick('duty', 'Nhiệm vụ', state(['TICKET_SALES', 'CHECK_IN', 'SUPPORT'])), optional: true },
    ],
    create: { label: 'Phân ca', method: 'POST', path: 'staff-assignments', permission: 'staff-assignments:write', fields: [fixtures, ...shiftFields()] },
    actions: [
      { label: 'Sửa ca', method: 'PUT', path: at('staff-assignments'), permission: 'staff-assignments:write',
        fields: (row) => shiftFields(row.match as Row), values: (row) => ({ ...row, startDate: row.startsAt, endDate: row.endsAt }),
        available: (row) => !row.cancelledAt },
      { label: 'Hủy ca', method: 'DELETE', path: at('staff-assignments'), permission: 'staff-assignments:write',
        available: (row) => !row.cancelledAt, confirm: 'Nhân viên sẽ nhận thông báo hủy ca.' },
    ],
  },
  'check-history': {
    title: 'Lịch sử soát vé', description: 'Kết quả soát vé từ tất cả các cổng.', path: 'check-ins', columns: checkColumns,
    filters: [{ ...fixtures, optional: true }],
  },
  'my-check-history': {
    title: 'Lịch sử soát vé của tôi', description: 'Kiểm tra những lượt bạn đã xác nhận.', path: 'check-ins/me', columns: checkColumns,
  },
  refunds: {
    title: 'Xử lý hoàn vé', description: 'Duyệt yêu cầu, theo dõi tiến độ và xác nhận khoản hoàn.', path: 'refunds/admin', columns: refundColumns,
    filters: [filter('status', 'Trạng thái', ['PENDING', 'APPROVED', 'PROCESSING', 'SUCCESS', 'REJECTED', 'FAILED'])],
    actions: [
      refundAction('Duyệt', 'APPROVE', ['PENDING'], [field('note', 'Ghi chú', 'textarea', true)]),
      refundAction('Từ chối', 'REJECT', ['PENDING'], [field('note', 'Lý do', 'textarea')]),
      refundAction('Bắt đầu hoàn', 'START', ['APPROVED', 'FAILED']),
      refundAction('Báo thất bại', 'FAIL', ['PROCESSING'], [field('note', 'Lý do', 'textarea')]),
      { ...refundAction('Xác nhận đã hoàn', 'CONFIRM', ['PROCESSING']),
        values: (row) => ({ ...row, note: '' }), fields: (row) => [field('amount', 'Số tiền đã hoàn (₫)', 'money'),
          field('providerReference', 'Mã giao dịch hoàn', 'text', text(row.amount) === '0'), field('note', 'Ghi chú', 'textarea', true)] },
    ],
  },
  'my-refunds': {
    title: 'Hoàn vé', description: 'Gửi yêu cầu và theo dõi lịch sử xử lý hoàn vé.', path: 'refunds', columns: refundColumns,
    create: orderRequest,
  },
  news: {
    title: 'Tin tức', description: 'Soạn bài, công bố và cập nhật nội dung trang bán vé.', path: 'news/admin', search: true,
    columns: [col('title', 'Tiêu đề'), col('category', 'Chuyên mục'), col('status', 'Trạng thái', 'status'), col('publishedAt', 'Công bố lúc', 'time')],
    filters: [filter('status', 'Trạng thái', ['DRAFT', 'PUBLISHED', 'HIDDEN', 'ARCHIVED'])], detailPath: at('news/admin'),
    create: { label: 'Viết bài mới', method: 'POST', path: 'news', permission: 'news:write', fields: newsFields, images: newsImages, articleBody: true },
    actions: [
      { label: 'Chỉnh sửa', method: 'PUT', path: at('news'), permission: 'news:write', fields: newsFields, images: newsImages, articleBody: true,
        available: (row) => row.status !== 'ARCHIVED' },
      { label: 'Công bố', method: 'PATCH', path: at('news', '/publish'), permission: 'news:write',
        fields: [field('publishedAt', 'Giờ công bố', 'datetime-local', true)], body: (data) => data,
        available: (row) => ['DRAFT', 'HIDDEN'].includes(text(row.status)) },
      { label: 'Ẩn bài', method: 'PATCH', path: at('news', '/hide'), permission: 'news:write', available: (row) => row.status === 'PUBLISHED',
        confirm: 'Bài viết sẽ được ẩn khỏi trang bán vé.' },
      { label: 'Lưu trữ', method: 'DELETE', path: at('news'), permission: 'news:write',
        available: (row) => row.status !== 'ARCHIVED', confirm: 'Lưu trữ bài viết này.' },
    ],
  },
  'notify-delivery': {
    title: 'Gửi thông báo', description: 'Gửi thông báo cho người dùng và gửi lại email bị lỗi.', path: 'notifications/failed',
    columns: [col('title', 'Tiêu đề'), col('emailState', 'Trạng thái email', 'status'), col('emailAttempts', 'Số lần gửi'), col('createdAt', 'Ngày tạo', 'time')],
    create: { label: 'Soạn thông báo', method: 'POST', path: 'notifications', permission: 'notifications:write', fields: [
      { ...entity('userIds', 'Người nhận', 'users/directory/notifications', search), type: 'csv' },
      field('title', 'Tiêu đề'), field('body', 'Nội dung', 'textarea'), field('email', 'Gửi thêm qua email', 'boolean', true),
    ], initialRow: () => ({ eventId: crypto.randomUUID() }), body: (data, row) => ({ ...data, eventId: row.eventId }) },
    actions: [{ label: 'Gửi lại email', method: 'POST', path: at('notifications', '/retry'), permission: 'notifications:write', confirm: 'Đưa email này vào hàng đợi gửi lại.' }],
  },
  inbox: {
    title: 'Thông báo', description: 'Theo dõi cập nhật về vé và yêu cầu của bạn.', path: 'notifications',
    columns: [col('title', 'Tiêu đề'), col('body', 'Nội dung'), col('createdAt', 'Nhận lúc', 'time'), col('readAt', 'Đã đọc lúc', 'time')],
    create: { label: 'Đánh dấu đã đọc tất cả', method: 'PATCH', path: 'notifications/read-all' },
    actions: [{ label: 'Đánh dấu đã đọc', method: 'PATCH', path: at('notifications', '/read'), available: (row) => !row.readAt }],
  },
};
