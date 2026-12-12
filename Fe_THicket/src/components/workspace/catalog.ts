import { col, entity, field, fixtureLookup, nameOf, pick, scopedApi, text } from './data';
import type { Field, ImageField, Mutation, Resource, Row } from './data';

const active = { ...field('active', 'Đang hoạt động', 'boolean', true), initial: 'true' };
const optional = (name: string, label: string, type?: Field['type']): Field => ({ ...field(name, label, type, true), nullable: true });
const naming = [field('name', 'Tên'), field('code', 'Mã')];
const catalogFields = [...naming, optional('description', 'Mô tả', 'textarea'), active];
const teamFields = [...catalogFields, optional('shortName', 'Tên ngắn'),
  { ...entity('homeStadiumId', 'Sân nhà', 'stadiums', { search: true }, true), nullable: true }];
const teamImages: ImageField[] = [{ upload: 'logoImage', url: 'logoUrl', label: 'Logo đội bóng' }];
const competitionImages: ImageField[] = [{ upload: 'logoImage', url: 'logoUrl', label: 'Logo giải đấu' }];
const stadiumImages: ImageField[] = [
  { upload: 'stadiumImage', url: 'imageUrl', label: 'Ảnh sân vận động', maxSide: 1200 },
  { upload: 'layoutImage', url: 'layoutUrl', label: 'Sơ đồ sân vận động', maxSide: 1600 },
];
const venueFields = [field('name', 'Tên'), field('capacity', 'Sức chứa', 'number'), active];
const subdivision = [...venueFields, field('code', 'Mã'), optional('position', 'Vị trí')];
const searchable = { search: true };
const id = (row: Row) => encodeURIComponent(text(row.id));
const forRow = (path: string, suffix = '') => (row: Row) => path + '/' + id(row) + suffix;
const statuses = (options: Record<string, string>) => ({ ...pick('status', 'Trạng thái', options), optional: true });
function create(label: string, path: string, permission: string, fields: Field[]): Mutation {
  return { label, path, permission, fields, method: 'POST' };
}
function edit(path: string, permission: string, fields: Field[]): Mutation {
  return { label: 'Chỉnh sửa', path: forRow(path), permission, fields, method: 'PATCH' };
}
function remove(path: string, permission: string): Mutation {
  return { label: 'Xóa', path: forRow(path), method: 'DELETE', permission, confirm: 'Xác nhận xóa mục này khỏi danh mục.' };
}

const seasonFields = [field('name', 'Tên mùa giải'), field('startsOn', 'Ngày bắt đầu', 'date'), field('endsOn', 'Ngày kết thúc', 'date')];
const venue = [...venueFields, field('address', 'Địa chỉ'), optional('description', 'Mô tả', 'textarea')];
const standType = { ...pick('kind', 'Loại khán đài', { STANDARD: 'Phổ thông', VIP: 'VIP', AWAY: 'Đội khách' }), optional: true };
const sectionOptions = [
  { ...pick('audience', 'Đối tượng', { GENERAL: 'Tất cả', HOME: 'Đội nhà', AWAY: 'Đội khách' }), optional: true },
  field('priority', 'Ưu tiên', 'boolean', true),
];
const sectionStadium = entity('stadiumId', 'Sân vận động', 'stadiums?active=true', searchable);
const sectionStand: Field = { name: 'standId', label: 'Khán đài', lookup: (values) => values.stadiumId ?
  { path: 'stands?active=true&stadiumId=' + values.stadiumId, label: nameOf, search: true } : undefined };
const sectionGate: Field = { name: 'gateId', label: 'Cổng riêng', optional: true, nullable: true,
  help: 'Để trống để dùng cổng của khán đài.', lookup: (values) => values.stadiumId ?
    { path: 'stadiums/' + values.stadiumId + '/gates?active=true', label: nameOf } : undefined };
const seatOptions = [
  { ...pick('kind', 'Loại ghế', { STANDARD: 'Phổ thông', VIP: 'VIP', PRIORITY: 'Ưu tiên' }), optional: true },
  statuses({ ACTIVE: 'Hoạt động', INACTIVE: 'Ngừng hoạt động', MAINTENANCE: 'Bảo trì' }),
];
const schedule = [
  field('kickoffAt', 'Giờ thi đấu', 'datetime-local'), field('saleStartAt', 'Bắt đầu bán vé', 'datetime-local'),
  field('saleEndAt', 'Kết thúc bán vé', 'datetime-local'),
];
const fixture = [
  entity('awayTeamId', 'Đội khách', 'teams?active=true', searchable),
  entity('seasonId', 'Mùa giải', 'seasons', searchable),
  ...schedule,
];
const fixtureValues = (row: Row) => ({ ...row, awayTeamId: (row.awayTeam as Row)?.id, seasonId: (row.season as Row)?.id });
const stadiumSections = (row: Row) => 'sections?active=true&stadiumId=' + text((row.stadium as Row).id);
const gateFields = [field('code', 'Mã cổng'), optional('name', 'Tên cổng'), active];

export const catalog: Record<string, Resource> = {
  teams: {
    title: 'Đội bóng', description: 'Quản lý tên, huy hiệu và sân nhà của các câu lạc bộ.', path: 'teams', search: true,
    columns: [col('name', 'Đội bóng'), col('code', 'Mã'), col('shortName', 'Tên ngắn'), col('active', 'Hoạt động')],
    create: { ...create('Thêm đội bóng', 'teams', 'teams:write', teamFields), images: teamImages },
    actions: [{ ...edit('teams', 'teams:write', teamFields), images: teamImages }, remove('teams', 'teams:write')],
  },
  competitions: {
    title: 'Giải đấu', description: 'Quản lý các giải đấu xuất hiện trên lịch thi đấu.', path: 'competitions', search: true,
    columns: [col('name', 'Giải đấu'), col('code', 'Mã'), col('active', 'Hoạt động')],
    create: { ...create('Thêm giải đấu', 'competitions', 'competitions:write', catalogFields), images: competitionImages },
    actions: [{ ...edit('competitions', 'competitions:write', catalogFields), images: competitionImages }, remove('competitions', 'competitions:write')],
  },
  seasons: {
    title: 'Mùa giải', description: 'Xác định thời gian và trạng thái của các mùa giải.', path: 'seasons', search: true,
    columns: [col('name', 'Mùa giải'), col('startsOn', 'Bắt đầu', 'date'), col('endsOn', 'Kết thúc', 'date'), col('status', 'Trạng thái', 'status')],
    create: create('Thêm mùa giải', 'seasons', 'seasons:write', [entity('competitionId', 'Giải đấu', 'competitions', searchable), ...seasonFields]),
    actions: [edit('seasons', 'seasons:write', seasonFields), {
      label: 'Đổi trạng thái', path: forRow('seasons', '/status'), permission: 'seasons:write', method: 'PATCH',
      fields: [pick('status', 'Trạng thái', { DRAFT: 'Bản nháp', ACTIVE: 'Hoạt động', ENDED: 'Kết thúc' })],
    }],
  },
  stadiums: {
    title: 'Sân vận động', description: 'Quản lý sân nhà, sơ đồ, sức chứa và cổng vào.', path: 'stadiums', search: true,
    columns: [col('name', 'Sân vận động'), col('address', 'Địa chỉ'), col('capacity', 'Sức chứa'), col('active', 'Hoạt động')],
    actions: [{ ...edit('stadiums', 'stadiums:write', venue), images: stadiumImages }, {
      label: 'Thêm cổng', path: forRow('stadiums', '/gates'), permission: 'stadiums:write', method: 'POST',
      fields: gateFields, values: () => ({}),
    }],
  },
  stands: {
    title: 'Khán đài', description: 'Sắp xếp khán đài theo sân, vị trí và sức chứa.', path: 'stands', search: true,
    columns: [col('code', 'Mã'), col('name', 'Khán đài'), col('position', 'Vị trí'), col('capacity', 'Sức chứa'), col('active', 'Hoạt động')],
    filters: [entity('stadiumId', 'Sân vận động', 'stadiums', searchable, true)],
    create: create('Thêm khán đài', 'stands', 'stands:write', [entity('stadiumId', 'Sân vận động', 'stadiums', searchable),
      ...subdivision, standType, { name: 'gateId', label: 'Cổng', optional: true, lookup: (values) =>
        values.stadiumId ? { path: 'stadiums/' + values.stadiumId + '/gates?active=true', label: nameOf } : undefined }]),
    actions: [{ ...edit('stands', 'stands:write', [...subdivision, standType]), fields: (row) => [
      ...subdivision, standType, { ...entity('gateId', 'Cổng', 'stadiums/' + text(row.stadiumId) + '/gates?active=true', {}, true), nullable: true },
    ] }],
  },
  sections: {
    title: 'Khu vực', description: 'Chia khán đài thành các khu ghế để áp dụng giá vé.', path: 'sections', search: true,
    columns: [col('code', 'Mã'), col('name', 'Khu vực'), col('capacity', 'Sức chứa'), col('priority', 'Ưu tiên'), col('active', 'Hoạt động')],
    filters: [entity('standId', 'Khán đài', 'stands', searchable, true)],
    create: { ...create('Thêm khu vực', 'sections', 'sections:write', [sectionStadium, sectionStand, ...subdivision, ...sectionOptions, sectionGate]),
      body: ({ stadiumId: _stadiumId, ...data }) => data },
    actions: [{ ...edit('sections', 'sections:write', [...subdivision, ...sectionOptions, sectionGate]),
      loadValues: async (row) => {
        const stand = await scopedApi<Row>('stands/' + text(row.standId));
        return { stadiumId: stand.stadiumId };
      },
      fields: (row) => [...subdivision, ...sectionOptions, {
        ...entity('gateId', 'Cổng riêng', 'stadiums/' + text(row.stadiumId) + '/gates?active=true', {}, true), nullable: true,
      }],
    }],
  },
  rows: {
    title: 'Hàng ghế', description: 'Tạo hàng ghế trong từng khu vực.', path: 'seats/rows', search: true,
    columns: [col('code', 'Mã hàng'), col('createdAt', 'Ngày tạo', 'time')],
    filters: [entity('sectionId', 'Khu vực', 'sections', searchable, true)],
    create: create('Thêm hàng ghế', 'seats/rows', 'seats:write', [entity('sectionId', 'Khu vực', 'sections', searchable), field('code', 'Mã hàng')]),
    actions: [edit('seats/rows', 'seats:write', [field('code', 'Mã hàng')]), {
      label: 'Tạo ghế hàng loạt', method: 'POST', path: 'seats/bulk', permission: 'seats:write',
      fields: [{ ...field('numbers', 'Số ghế', 'csv'), help: 'Ngăn cách các số ghế bằng dấu phẩy. Ví dụ 1, 2, 3.' }, ...seatOptions],
      body: (data, row) => ({ ...data, rowId: row.id }),
    }],
  },
  seats: {
    title: 'Ghế ngồi', description: 'Cập nhật loại ghế và trạng thái sử dụng.', path: 'seats', search: true,
    columns: [col('number', 'Số ghế'), col('kind', 'Loại'), col('status', 'Trạng thái', 'status')],
    filters: [entity('sectionId', 'Khu vực', 'sections', searchable, true), ...seatOptions],
    create: create('Thêm ghế', 'seats', 'seats:write', [entity('rowId', 'Hàng ghế', 'seats/rows', { search: true, label: (row) => text(row.code) + ' · ' + text((row.section as Row)?.code) }),
      field('number', 'Số ghế'), ...seatOptions]),
    actions: [edit('seats', 'seats:write', [field('number', 'Số ghế'), ...seatOptions]), remove('seats', 'seats:write')],
  },
  matches: {
    title: 'Trận đấu sân nhà', description: 'Thanh Hóa FC là đội chủ nhà và thi đấu tại Sân vận động Thanh Hóa. Chọn đối thủ, lịch và giá vé theo khu vực.', path: 'matches/admin',
    columns: [col('homeTeam.name', 'Đội nhà'), col('awayTeam.name', 'Đội khách'), col('kickoffAt', 'Giờ thi đấu', 'time'),
      col('status', 'Trận đấu', 'status'), col('saleStatus', 'Bán vé', 'status')],
    filters: [entity('seasonId', 'Mùa giải', 'seasons', searchable, true)],
    create: create('Tạo trận đấu', 'matches', 'matches:write', fixture),
    actions: [
      { label: 'Chỉnh sửa', path: forRow('matches'), permission: 'matches:write', method: 'PUT', fields: fixture, values: fixtureValues,
        available: (row) => row.status === 'DRAFT' },
      { label: 'Đổi lịch', path: forRow('matches', '/reschedule'), permission: 'matches:write', method: 'PATCH', fields: schedule,
        available: (row) => row.status === 'POSTPONED' },
      { label: 'Trạng thái trận', path: forRow('matches', '/status'), permission: 'matches:write', method: 'PATCH',
        fields: (row) => [pick('status', 'Trạng thái', row.status === 'DRAFT' ? { PUBLISHED: 'Công bố', CANCELLED: 'Hủy trận' } :
          row.status === 'PUBLISHED' ? { IN_PROGRESS: 'Bắt đầu thi đấu', POSTPONED: 'Tạm hoãn', CANCELLED: 'Hủy trận' } :
          row.status === 'IN_PROGRESS' ? { COMPLETED: 'Kết thúc trận', CANCELLED: 'Hủy trận' } : { CANCELLED: 'Hủy trận' })],
        available: (row) => !['CANCELLED', 'COMPLETED'].includes(text(row.status)),
        confirm: 'Thay đổi trạng thái có thể ảnh hưởng đến lịch bán vé.' },
      { label: 'Mở / đóng bán', path: forRow('matches', '/sales'), permission: 'matches:write', method: 'PATCH',
        fields: [pick('saleStatus', 'Trạng thái bán', { ON_SALE: 'Mở bán', PAUSED: 'Tạm dừng', CLOSED: 'Đóng bán' })],
        available: (row) => row.status === 'PUBLISHED' },
      { label: 'Đặt giá vé', method: 'PUT', path: forRow('match-seats', '/prices'), permission: 'match-seats:write',
        fields: (row) => [entity('sectionId', 'Khu vực', stadiumSections(row), searchable), field('ticketTypeCode', 'Mã hạng vé'),
          field('ticketTypeName', 'Tên hạng vé'), field('price', 'Giá vé (₫)', 'money')],
        available: (row) => ['DRAFT', 'PUBLISHED'].includes(text(row.status)) },
    ],
  },
};

export function gates(stadiumId: string): Resource {
  const path = 'stadiums/' + stadiumId + '/gates';
  return {
    title: 'Cổng vào', description: 'Quản lý các cổng có thể gán cho khu vực và ca soát vé.', path, search: true,
    columns: [col('code', 'Mã cổng'), col('name', 'Tên cổng'), col('active', 'Hoạt động')],
    create: create('Thêm cổng', path, 'stadiums:write', gateFields),
    actions: [edit(path, 'stadiums:write', gateFields)],
  };
}

export function matchInventory(matchId: string): Resource {
  return {
    title: 'Kho vé theo khu vực', description: 'Xem sức chứa đã khai báo, số vé còn lại và tình trạng cấu hình giá.', path: 'match-seats/' + matchId + '/zones',
    columns: [col('stand', 'Khán đài'), col('section', 'Khu vực'), col('capacity', 'Sức chứa'),
      col('available', 'Vé còn lại'), col('hasPrice', 'Đã đặt giá')],
  };
}

export const fixtures = entity('matchId', 'Trận đấu', fixtureLookup.path, { label: fixtureLookup.label });
