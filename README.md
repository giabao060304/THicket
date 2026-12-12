# THicket — Nền tảng bán vé bóng đá Thanh Hóa FC

THicket phục vụ việc bán vé các trận sân nhà của Thanh Hóa FC. Cổ động viên xem lịch thi đấu, chọn khu vực trên sơ đồ sân, thanh toán và nhận vé điện tử. Ban tổ chức dùng khu điều hành để cấu hình trận, quản lý kho vé, đối soát giao dịch và soát vé tại cổng.

## Tính năng

| Phân hệ | Chức năng |
| --- | --- |
| Trang bán vé | Xem lịch thi đấu, trạng thái bán vé, sơ đồ sân và tin tức. Sơ đồ cho phép phóng to và chọn khán đài hoặc khu vực. |
| Tài khoản | Đăng ký và xác minh email, đăng nhập bằng mật khẩu hoặc Google, khôi phục mật khẩu, cập nhật hồ sơ, xem vé và yêu cầu hỗ trợ. |
| Giỏ vé | Mua vé theo khu vực cổ động viên đội nhà. Có thể thêm, bớt hoặc xóa vé, áp dụng mã khuyến mãi và theo dõi thời gian giữ vé 30 phút. Backend tính giá và kiểm tra số lượng còn lại. |
| Thanh toán | Tạo liên kết PayOS, hiển thị VietQR TPBank theo mã đơn, ghi nhận thu tiền mặt tại quầy và xác nhận đơn có giá trị bằng 0. PayOS hỗ trợ webhook và đối soát. Chuyển khoản TPBank được nhân viên có quyền đối chiếu sao kê trước khi xác nhận. |
| Vé và soát vé | Phát hành vé điện tử sau khi xác nhận đơn. Khách có thể mở mã QR, tải PDF hoặc nhận vé qua email. Nhân viên soát vé theo ca và cổng được phân công. |
| Vận hành trận đấu | Quản lý đội bóng, giải đấu, mùa giải, sân, cổng, khán đài, khu vực và cấu hình ghế. Có thể công bố trận, đặt giá theo khu và hạng vé, cập nhật trạng thái mở bán. |
| Nhân sự và hỗ trợ | Phân ca theo trận, cổng và khung giờ cho nhiệm vụ bán vé, soát vé hoặc hỗ trợ. Có luồng xử lý yêu cầu hỗ trợ, yêu cầu hoàn vé và thông báo. |
| Tin tức | Soạn và công bố bài, tải ảnh bìa, chèn ảnh giữa các đoạn văn và thêm chú thích. Ảnh mới được xử lý sang WebP và lưu trên Cloudinary. |
| Báo cáo và quản trị | Xem báo cáo bán vé, xuất CSV, quản lý tài khoản và vai trò, cập nhật cấu hình và tra cứu nhật ký thao tác. |

### Luồng mua vé

1. Khách chọn trận đang mở bán, khu vực và số lượng vé.
2. Hệ thống giữ vé trong giỏ tối đa **30 phút**. Khách có thể kiểm tra giá, nhập mã khuyến mãi và tiến hành thanh toán.
3. Backend xác nhận thanh toán hoặc nhân viên xác nhận giao dịch chuyển khoản hay thu tiền mặt, tùy phương thức.
4. Vé PDF và QR được phát hành cho đơn đủ điều kiện. Nhân viên quét QR tại cổng để xác nhận lượt vào sân.

Trang bán vé sử dụng số lượng theo khu vực. Các danh mục hàng ghế và ghế vẫn có trong khu quản trị sân.

### Vai trò mặc định

| Vai trò | Phạm vi |
| --- | --- |
| `CUSTOMER` | Đặt vé và quản lý đơn, vé, hồ sơ và yêu cầu của chính mình. |
| `STAFF` | Vào khu điều hành. Quyền thực hiện nghiệp vụ phụ thuộc nhiệm vụ được phân công và trạng thái vào ca. |
| `MANAGER` | Điều hành danh mục bóng đá, trận đấu, giá vé, đơn và thanh toán. Quản lý phân ca, hỗ trợ, hoàn vé và nội dung theo quyền đã cấp. |
| `ADMIN` | Có quyền vận hành và các quyền quản trị hệ thống như người dùng, vai trò, cài đặt và nhật ký. |

## Công nghệ

| Thành phần | Công nghệ |
| --- | --- |
| Frontend | Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 4, TanStack Query, Axios, Lucide |
| Backend | Node.js, NestJS 11, Express, TypeScript, REST API, class-validator |
| Cơ sở dữ liệu | PostgreSQL trên Neon, Prisma ORM 7, Prisma Migrate, driver `pg` |
| Xác thực | Passport JWT, JWT cho access token, refresh token xoay vòng, cookie HttpOnly qua Next.js, Google Identity Services |
| Lưu ảnh | Cloudinary, Sharp và WebP |
| Thanh toán và vé | PayOS SDK, VietQR, PDFKit, QRCode, jsQR |
| Email | Nodemailer qua SMTP |
| Triển khai | Next.js production build, Dockerfile cho backend |

Trình duyệt gọi API cùng nguồn qua `/api/*` của Next.js. Lớp này chuyển tiếp yêu cầu tới NestJS và quản lý cookie phiên. Backend xử lý nghiệp vụ, truy cập PostgreSQL và gọi dịch vụ thanh toán, email hoặc lưu ảnh khi cần.

## Cấu trúc mã nguồn

```text
THicket/
├── Be_THicket/              API và nghiệp vụ NestJS
│   ├── prisma/              Schema, migrations, seed quyền và thiết lập sân
│   ├── src/common/          Guard, DTO, ngoại lệ, enum và tiện ích chung
│   ├── src/config/          Đọc và kiểm tra cấu hình dịch vụ
│   ├── src/database/        PrismaModule và PrismaService
│   ├── src/infrastructure/  Tích hợp ngoài như Cloudinary
│   ├── src/modules/         Controller, service và repository theo nghiệp vụ
│   └── docs/               Tài liệu nghiệp vụ
├── Fe_THicket/              Giao diện Next.js
│   ├── public/              Logo đội bóng và ảnh trang chủ
│   ├── src/app/             Routes, styles và API proxy
│   ├── src/components/      Giao diện công khai và workspace
│   └── src/lib/             API client, phiên, giỏ vé và tiện ích giao diện
└── README.md
```

## Chạy trên máy

### Yêu cầu

- Node.js 24 và npm. Backend cũng khai báo hỗ trợ Node.js 20.19+ hoặc 22.12+ trong các dòng tương ứng.
- Kết nối PostgreSQL và quyền áp dụng migration. Cấu hình mẫu sử dụng Neon.

### 1. Tạo cấu hình

Các lệnh dưới đây dùng PowerShell, chạy từ thư mục gốc của kho.

```powershell
if (!(Test-Path Be_THicket/.env)) { Copy-Item Be_THicket/.env.example Be_THicket/.env }
if (!(Test-Path Fe_THicket/.env.local)) { Copy-Item Fe_THicket/.env.example Fe_THicket/.env.local }
```

Điền `DATABASE_URL` và tạo `JWT_SECRET` riêng trong cấu hình backend. Đặt `DIRECT_DATABASE_URL` nếu dùng URL trực tiếp riêng cho migration. Khi kết nối Neon, có thể dùng URL qua connection pooling cho runtime và URL trực tiếp cho migration.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

`Be_THicket/.env.example` đặt backend ở cổng `3000`. Nếu đổi `PORT`, cập nhật `THICKET_API_URL` trong `Fe_THicket/.env.local` theo cổng đó.

### 2. Khởi động backend

```powershell
cd Be_THicket
npm.cmd ci
npx.cmd prisma migrate deploy
npm.cmd run db:seed
npm.cmd run start:dev
```

Kiểm tra API tại [`/health`](http://localhost:3000/health). Có thể kiểm tra kết nối cơ sở dữ liệu bằng `npm.cmd run db:check`.

### 3. Khởi động frontend

Mở PowerShell khác từ thư mục gốc.

```powershell
cd Fe_THicket
npm.cmd ci
npm.cmd run dev
```

- [Trang bán vé](http://localhost:3100/)
- [Tài khoản và vé của tôi](http://localhost:3100/tai-khoan)
- [Khu điều hành](http://localhost:3100/admin)

### 4. Thiết lập dữ liệu ban đầu

1. `db:seed` tạo vai trò và quyền mặc định. Đăng ký và xác minh một tài khoản qua SMTP, hoặc dùng Google Sign-In đã cấu hình. Gán vai trò `ADMIN` cho tài khoản đó trong cơ sở dữ liệu của bạn.
2. Trong khu điều hành, tạo đội Thanh Hóa FC và sân nhà, sau đó điền UUID thật vào `THICKET_HOME_TEAM_ID` và `THICKET_HOME_STADIUM_ID`. Khởi động lại backend.
3. Cấu hình khán đài, khu vực, sức chứa và cổng. Nếu đã có các khán đài A–D, có thể chạy `npm.cmd run build` rồi `npm.cmd run venue:setup` trong backend để thiết lập sơ đồ mặc định.
4. Tạo đội khách, giải, mùa giải và trận. Công bố trận, đặt giá cho các khu vực đội nhà và bật mở bán.

Để cấp quyền cho tài khoản quản trị đầu tiên, chạy câu lệnh sau trong SQL Editor của cơ sở dữ liệu bạn quản lý. Thay `admin@example.com` bằng email đã xác minh của tài khoản cần cấp quyền.

```sql
INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id
FROM users AS u
CROSS JOIN roles AS r
WHERE u.email = 'admin@example.com'
  AND u.status = 'ACTIVE'
  AND u.deleted_at IS NULL
  AND u.email_verified_at IS NOT NULL
  AND r.code = 'ADMIN'
ON CONFLICT (user_id, role_id) DO NOTHING;
```

## Biến môi trường theo tích hợp

| Tích hợp | Cấu hình |
| --- | --- |
| Cơ sở dữ liệu | `DATABASE_URL`, `DIRECT_DATABASE_URL` |
| Phiên đăng nhập | `JWT_SECRET`, `JWT_EXPIRES_IN_SECONDS`, `REFRESH_TOKEN_EXPIRES_IN_SECONDS` |
| Đội chủ nhà và sân | `THICKET_HOME_TEAM_ID`, `THICKET_HOME_STADIUM_ID` |
| Google Sign-In | Cùng một Web Client ID cho `GOOGLE_CLIENT_ID` ở backend và `NEXT_PUBLIC_GOOGLE_CLIENT_ID` ở frontend. Đăng ký origin của frontend trong Google Cloud. |
| SMTP | `SMTP_URL`, `MAIL_FROM`, `THICKET_FRONTEND_URL` |
| Cloudinary | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER` ở backend |
| PayOS | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `PAYOS_RETURN_URL`, `PAYOS_CANCEL_URL` |
| VietQR và vé | `TPBANK_ACCOUNT_NUMBER`, `TPBANK_ACCOUNT_NAME`, `TICKET_QR_SECRET` |
| Frontend | `THICKET_API_URL` trỏ đến backend. `THICKET_SECURE_COOKIES=true` khi chạy HTTPS sau proxy. `NEXT_PUBLIC_ENABLE_DEMO` bật lịch minh họa khi thử nghiệm. |

Thông tin xác thực được cấu hình trong tệp môi trường cục bộ hoặc trên nền tảng triển khai. Mỗi dịch vụ chỉ cần cấu hình khi sử dụng tính năng tương ứng.

## Kiểm tra và build

| Thư mục | Lệnh |
| --- | --- |
| `Be_THicket` | `npm.cmd run build` để tạo Prisma Client và biên dịch. `npm.cmd run start:prod` để chạy bản build. |
| `Fe_THicket` | `npm.cmd run typecheck` để kiểm tra kiểu. `npm.cmd run build` và `npm.cmd run start` để chạy bản production. |

Áp dụng migration trước khi chạy backend production. Dockerfile backend nằm trong `Be_THicket/Dockerfile`.

## Tài liệu

- [Cấu hình backend và các nhóm API](Be_THicket/README.md)
- [Cấu hình frontend và Google Sign-In](Fe_THicket/README.md)
- [Mô tả nghiệp vụ](Be_THicket/docs/nghiepvu.md) và [mô tả module](Be_THicket/docs/nghiepvumodule.md)
- [Nguồn ảnh Thanh Hóa FC nâng Cúp Quốc gia 2023 trên trang chủ](https://vpf.vn/tin-tuc/tin-cup-quoc-gia/clb-dong-a-thanh-hoa-doat-cup-quoc-gia-2023/)
