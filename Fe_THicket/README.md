# THicket Web

Giao diện mua vé Thanh Hóa FC. Dự án dùng Next.js 15 App Router, TypeScript và Tailwind CSS 4.

## Chạy trên máy

Trong thư mục `Be_THicket`, dùng `.env` đã cấu hình cho Neon và chạy PowerShell sau.

```powershell
$env:PORT = '3000'
$env:THICKET_FRONTEND_URL = 'http://localhost:3100'
npm.cmd run start:dev
```

Mở một PowerShell khác trong thư mục `Fe_THicket`.

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd ci
npm.cmd run dev
```

Mở [localhost:3100](http://localhost:3100). Nếu đã có `.env.local`, giữ tệp đó và kiểm tra `THICKET_API_URL` trỏ đến cổng backend. Trang chủ hiển thị lịch từ API. Đặt `NEXT_PUBLIC_ENABLE_DEMO=true` nếu cần bật lịch minh họa trong môi trường thử nghiệm.

## Tích hợp

- Backend sử dụng `SMTP_URL`, `MAIL_FROM` và `THICKET_FRONTEND_URL` để gửi đường dẫn xác thực email và đặt lại mật khẩu.
- Với PayOS, cấu hình khóa trong backend và đặt `PAYOS_RETURN_URL`, `PAYOS_CANCEL_URL` trỏ đến `/payment` của frontend. Trạng thái vé do backend cập nhật sau khi xác nhận thanh toán.
- Khi phục vụ frontend qua HTTPS sau reverse proxy, đặt `THICKET_SECURE_COOKIES=true` trong cấu hình frontend.
- Ảnh `public/stadium.png` được tạo bằng ImageGen, mô tả cổ động viên áo vàng và cờ đỏ trên khán đài ban đêm.

## Đăng nhập và đăng ký bằng Google

1. Trong [Google Cloud – Clients](https://console.cloud.google.com/auth/clients), chọn OAuth Client loại **Web application**. Cấu hình consent screen và thêm người thử nghiệm nếu dự án đang ở chế độ Testing.
2. Dùng cùng Client ID cho `GOOGLE_CLIENT_ID` trong `Be_THicket/.env` và `NEXT_PUBLIC_GOOGLE_CLIENT_ID` trong `Fe_THicket/.env.local`. Khi triển khai, khai báo các biến tương ứng trên nơi chạy backend và trước khi build Next.js.
3. Thêm `http://localhost` và `http://localhost:3100` vào **Authorized JavaScript origins** khi chạy local. Nếu dùng cổng khác, thêm đúng origin của cổng đó. Khi triển khai, thêm origin HTTPS thực tế của frontend, ví dụ `https://ve.example.com`, với giao thức, tên miền và cổng nếu có. Luồng GIS popup trả thông tin qua JavaScript callback.

Hai màn **Đăng nhập** và **Đăng ký** dùng chung nút **Đăng nhập bằng Google**, được hiển thị qua `@react-oauth/google`. Axios gửi Google ID token từ callback đến `/api/auth/google`. NestJS xác minh token, rồi dùng `sub` để tìm hoặc tạo tài khoản khách hàng. Next.js lưu phiên THicket trong cookie HttpOnly và TanStack Query tải hồ sơ từ `/api/users/me`. Passport JWT xác thực các yêu cầu dùng access token THicket.

Khởi động lại frontend ở chế độ dev hoặc build lại khi đổi Client ID. Dùng đúng tên máy và cổng đã đăng ký khi mở frontend. [Hướng dẫn cấu hình của Google](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)

Kiểm tra bản dựng bằng `npm.cmd run build`. Dùng `npm.cmd run start` để xem bản dựng production trên máy.
