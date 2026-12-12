# THicket Football

Backend NestJS viết bằng TypeScript. Dùng npm với Node.js 20.19+, 22.12+ hoặc 24 trở lên theo phiên bản Prisma 7.

## Chạy ở chế độ phát triển

```powershell
npm.cmd ci
npm.cmd run start:dev
```

Gửi yêu cầu `GET http://localhost:3000/health` để kiểm tra ứng dụng. Kết quả mong đợi là `{"status":"ok"}`.

## Cấu hình môi trường

Trong thư mục `Be_THicket`, sao chép `.env.example` nếu chưa có `.env`:

```powershell
Copy-Item .env.example .env
```

Sửa các biến trong `.env` rồi khởi động lại backend. Giá trị đã đặt trong hệ điều hành được ưu tiên. Git bỏ qua tệp `.env`.

| Biến | Giá trị |
| --- | --- |
| `PORT` | Cổng HTTP. Mặc định là `3000`. |
| `JWT_SECRET` | Khóa riêng dùng để ký và xác minh JWT, tối thiểu 32 byte. |
| `JWT_EXPIRES_IN_SECONDS` | Thời hạn JWT theo giây. Mặc định là `900` (15 phút). |
| `REFRESH_TOKEN_EXPIRES_IN_SECONDS` | Thời hạn mỗi refresh token theo giây. Mặc định là `2592000` (30 ngày). |
| `DATABASE_URL` | URL kết nối PostgreSQL lấy từ Neon Console. |
| `DIRECT_DATABASE_URL` | URL trực tiếp dành cho Prisma CLI. Có thể bỏ trống nếu chỉ chạy backend. |

Để tạo khóa mới, chạy lệnh sau rồi điền kết quả vào `JWT_SECRET` trong `.env`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

## Kết nối cơ sở dữ liệu Neon

1. Mở dự án trong Neon Console và chọn **Connect**.
2. Chọn branch, database và role, rồi bật **Connection pooling**.
3. Sao chép URL và dán vào `DATABASE_URL` trong `.env`. Backend xác minh chứng chỉ và tên máy chủ khi kết nối Neon qua TLS.
4. Kiểm tra kết nối từ thư mục `Be_THicket`:

```powershell
npm.cmd run db:check
```

Lệnh chạy `SELECT 1` qua Prisma Client. Endpoint `GET /health` kiểm tra tiến trình HTTP. [Hướng dẫn kết nối Neon](https://neon.com/docs/connect/connect-from-any-app)

## Prisma

Khai báo model trong `prisma/schema.prisma`. Module cần truy cập cơ sở dữ liệu có thể import `PrismaModule` và inject `PrismaService`. Lệnh build và lệnh chạy backend tự tạo Prisma Client. Khi sửa schema trong lúc backend đang chạy, chạy `npm.cmd run prisma:generate` để cập nhật client.

Khi cần chạy migration, đặt `DIRECT_DATABASE_URL` bằng URL lấy từ Neon Console khi tắt **Connection pooling**. Prisma CLI ưu tiên URL này, còn backend dùng `DATABASE_URL`. [Prisma với Neon](https://www.prisma.io/docs/orm/v7/overview/databases/neon)

## API tài khoản và quản trị

| Module | API |
| --- | --- |
| Auth | `POST /auth/register`, `/verify-email`, `/resend-verification`, `/login`, `/google`, `/refresh`, `/logout`, `/logout-all`, `/forgot-password`, `/reset-password` và `/change-password` dưới tiền tố `/auth`. Refresh token chỉ dùng được một lần khi làm mới. Thu hồi phiên cũng chặn access token của phiên đó. |
| Users | `GET/PATCH /users/me` cho hồ sơ cá nhân, `GET /users/me/tickets` cho lịch sử vé. Quản trị viên dùng `/users`, `/users/staff`, `/users/:id/status` và `/users/:id/roles`. Tham số `search`, `role` và `status` lọc danh sách. |
| Roles | `GET /roles/catalog/permissions` liệt kê mã quyền đã đăng ký. Thay đổi vai trò và gán quyền đi qua `/roles`. Vai trò mặc định được bảo vệ khi đổi tên hoặc xóa. |
| Settings | `GET /settings`, `GET/PUT/DELETE /settings/:key` và `POST /settings/:key/reset`. Dữ liệu gửi trong trường `value` và được kiểm tra theo từng khóa. |
| Audit logs | `GET /audit-logs` và `GET /audit-logs/:id` cần `audit-logs:read`. Có thể lọc theo `userId`, `actorId`, `action`, `entityType` hoặc `entityId`. |

API cần xác thực nhận access token qua header `Authorization: Bearer <accessToken>`. Đăng ký tạo tài khoản `CUSTOMER` và gửi mã xác minh qua email. Cấu hình `SMTP_URL` và `MAIL_FROM` cho xác minh và khôi phục mật khẩu, và `GOOGLE_CLIENT_ID` cho Google Sign-In.

### Lưu ảnh trên Cloudinary

Điền `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` và `CLOUDINARY_API_SECRET` vào `.env` của backend bằng thông tin trong mục **API Keys** trên Cloudinary. `CLOUDINARY_FOLDER` mặc định là `thicket`. Chạy `npx prisma migrate deploy` trước khi khởi động phiên bản backend mới.

Backend chuyển ảnh tải lên từ thiết bị sang WebP và lưu trên Cloudinary. Neon lưu mã ảnh Cloudinary cùng quan hệ tới bản ghi nghiệp vụ. API ảnh hiện hành áp dụng quyền truy cập trước khi đọc ảnh từ Cloudinary, bao gồm quyền xem ảnh bìa bản nháp. Ảnh đã lưu bằng cơ chế cũ vẫn đọc được qua cùng API. Khi thiếu thông tin Cloudinary, thao tác tải ảnh mới trả về lỗi cấu hình.

Khi triển khai trên một cơ sở dữ liệu, áp dụng migration rồi chạy `npm.cmd run db:seed` để tạo vai trò mặc định và quyền quản trị. Seed gắn các quyền quản trị vào vai trò `ADMIN`. Việc gán vai trò này cho tài khoản đã xác minh là bước quản trị của dự án.

Nhật ký lưu mã tương quan của yêu cầu và giá trị trước–sau cho các thay đổi quan trọng như vai trò, trạng thái và cấu hình. Bộ đếm giới hạn tần suất và tác vụ gửi email hiện chạy trong từng tiến trình backend.

Khai báo lỗi nghiệp vụ và lỗi cấu hình riêng của THicket trong `src/common/exceptions` để guard, service và repository dùng cùng mã HTTP và thông báo. Các lỗi kiểm tra DTO tiếp tục do NestJS xử lý.

| Thư mục | Thành phần dùng chung |
| --- | --- |
| `src/common/filters` | Bộ lọc ngoại lệ của NestJS, chịu trách nhiệm xử lý ngoại lệ tại lớp HTTP. |
| `src/common/interceptors` | Bộ can thiệp thực thi trước hoặc sau khi controller xử lý yêu cầu. |
| `src/common/types` | Kiểu TypeScript dùng giữa nhiều module, ví dụ trạng thái tài khoản trong Auth và Users. |

## Danh mục thi đấu

| API | Chức năng |
| --- | --- |
| `/teams` | Quản lý mã, tên, logo, sân nhà và trạng thái đội bóng. Dùng `search` và `active` để lọc. |
| `/competitions` | Quản lý giải đấu, xem mùa giải tại `/:id/seasons` và trận đấu tại `/:id/matches`. |
| `/seasons` | Quản lý khoảng ngày và trạng thái mùa giải. Lọc theo `competitionId`, `status` hoặc `search`. |

Các quyền `teams:read/write`, `competitions:read/write` và `seasons:read/write` được seed cho `ADMIN` và `MANAGER`. Mùa giải chuyển qua `DRAFT → ACTIVE → ENDED`. API nhận ngày theo dạng `YYYY-MM-DD` và kiểm tra ngày thi đấu theo giờ Việt Nam.

## Sân vận động và sơ đồ ghế

| API | Chức năng |
| --- | --- |
| `/stadiums` | Quản lý sân, sức chứa, ảnh và sơ đồ. Quản lý cổng tại `/:id/gates`. |
| `/stands` | Quản lý khán đài, phân loại, sức chứa và cổng trực thuộc sân. |
| `/sections` | Quản lý khu vực, phân vùng cổ động viên, khu ưu tiên và danh sách hàng ghế. |
| `/seats` | Quản lý hàng ghế tại `/rows`, từng ghế và lô ghế tại `/bulk`. |

`POST /seats/bulk` nhận `{ "rowId": "<UUID>", "numbers": ["A01", "A02"], "kind": "STANDARD" }` và xử lý tối đa 200 ghế trong một giao dịch. Sức chứa được kiểm tra theo cả ba cấp sân, khán đài và khu vực. Trạng thái ghế vật lý gồm `ACTIVE`, `INACTIVE` và `MAINTENANCE`. Seed cấp các quyền tương ứng cho `ADMIN` và `MANAGER`.

## Giữ ghế và mua vé

| API | Chức năng |
| --- | --- |
| `POST /seat-holds` | Giữ danh sách `matchSeatIds` cho một `matchId`. Giữ tại quầy dùng `/seat-holds/counter` và cần phân công `TICKET_SALES`. |
| `POST /orders/quote`, `POST /orders` | Báo giá và tạo đơn từ `holdId`, `ticketTypeId` và tùy chọn `promotionCode`. Giá được lấy từ cấu hình trận ở máy chủ. |
| `/promotions` | Quản lý mã, thời hạn, mức giảm và phạm vi áp dụng. Các giá trị tiền trong JSON dùng chuỗi số nguyên VND. |
| `POST /payments/orders/:id/payos`, `/cash`, `/free` | Tạo link PayOS, ghi nhận tiền mặt hoặc xác nhận đơn có giá trị bằng 0. |
| `POST /payments/orders/:id/transfer` | Chủ đơn lấy VietQR TPBank, số tiền và nội dung chuyển khoản theo đơn. |
| `POST /payments/:id/confirm-transfer` | Người có quyền `payments:reconcile` xác nhận giao dịch TPBank sau khi kiểm tra sao kê. |
| `POST /payments/payos/webhook`, `POST /payments/:id/reconcile` | Nhận webhook có chữ ký và đối soát giao dịch với PayOS. Các trường hợp sai tiền hoặc đến muộn cần kiểm tra thủ công. |
| `/tickets` | Xem vé; tải QR, PDF hoặc gửi email qua `/:id/qr`, `/:id/pdf` và `/:id/email`. |

Đơn hàng sử dụng dữ liệu trận, ghế theo trận, loại vé và giá đã cấu hình trước đó. Hãy áp dụng các migration và chạy seed quyền trước khi dùng API. Điền các biến `PAYOS_*` và `TICKET_QR_SECRET` từ `.env.example`; giữ khóa ký QR ổn định để có thể in lại các vé đã phát hành. Email vé dùng cấu hình SMTP của backend. Bộ quét giữ ghế hết hạn chạy mỗi 15 giây khi backend đang hoạt động.

Chuyển khoản TPBank dùng `TPBANK_ACCOUNT_NUMBER` và `TPBANK_ACCOUNT_NAME`. Đối soát qua `GET /payments?provider=BANK_TRANSFER`, sau đó gửi `amount` (chuỗi VND), `content` và `transactionReference` đúng theo sao kê tới endpoint xác nhận. API phát hành vé khi đơn và ghế còn hiệu lực. Giao dịch đến sau khi đơn hết hạn hoặc bị hủy được ghi nhận ở trạng thái `REVIEW_REQUIRED`.

## Biên dịch và chạy bản build

```powershell
npm.cmd run build
npm.cmd run start:prod
```
