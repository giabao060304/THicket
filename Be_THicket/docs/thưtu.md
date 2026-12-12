THỨ TỰ TRIỂN KHAI CÁC MODULE – THICKET
Bạn nên triển khai theo quan hệ phụ thuộc giữa các module, từ nền tảng hệ thống đến nghiệp vụ bán vé, thanh toán và vận hành.
Giai đoạn 1. Xây dựng nền tảng hệ thống
Bước Thành phần Công việc thực hiện
1 Config Cấu hình biến môi trường
2 Prisma Hoàn thiện schema, migrations, seed
3 Database Xây dựng PrismaModule, PrismaService, kết nối Neon
4 Common Xây dựng các thành phần dùng chung cần thiết

Giai đoạn 2. Xác thực và quản lý tài khoản
Bước Module Công việc thực hiện
5 Roles Vai trò, quyền hạn, dữ liệu phân quyền mặc định
6 Users Quản lý tài khoản, thông tin cá nhân, trạng thái tài khoản
7 Auth Đăng ký, đăng nhập, JWT, Google OAuth, quên mật khẩu
8 Settings Cấu hình các quy định nghiệp vụ
9 AuditLogs Ghi nhận lịch sử hoạt động

Giai đoạn 3. Quản lý danh mục bóng đá
Bước Module Công việc thực hiện
10 Teams Quản lý đội bóng
11 Competitions Quản lý giải đấu
12 Seasons Quản lý mùa giải

Giai đoạn 4. Quản lý sân vận động
Bước Module Công việc thực hiện
13 Stadiums Sân vận động, cổng vào
14 Stands Khán đài
15 Sections Khu vực khán đài
16 Seats Hàng ghế, ghế ngồi, tạo ghế hàng loạt

Giai đoạn 5. Quản lý trận đấu
Bước Module Công việc thực hiện
17 Matches Lịch thi đấu, công bố trận đấu, thời gian mở bán
18 MatchSeats Khởi tạo ghế theo trận, thiết lập giá vé, quản lý số lượng vé

Giai đoạn 6. Đặt vé và thanh toán
Bước Module Công việc thực hiện
19 SeatHolds Giữ ghế, hết hạn giữ ghế, chống giữ trùng
20 Promotions Mã giảm giá, điều kiện khuyến mãi
21 Orders Tạo đơn đặt vé, tính tiền, hủy đơn, hết hạn
22 Payments Thanh toán PayOS, webhook, đối soát
23 Tickets Phát hành vé, QR Code, PDF, gửi vé

Đây là giai đoạn quan trọng nhất của dự án. Redis, BullMQ và Socket.IO có thể được tích hợp lần lượt khi xây dựng các module này.
Giai đoạn 7. Vận hành và chăm sóc khách hàng
Bước Module Công việc thực hiện
24 StaffAssignments Phân công nhân viên bán vé và soát vé
25 CheckIns Quét QR, kiểm tra vé, xác nhận vào sân
26 Refunds Yêu cầu hoàn tiền, phê duyệt, hoàn tiền
27 Notifications Email, thông báo hệ thống
28 Support Tiếp nhận và xử lý yêu cầu hỗ trợ

Giai đoạn 8. Quản lý nội dung và báo cáo
Bước Module Công việc thực hiện
29 News Quản lý tin tức, bài viết
30 Reports Thống kê doanh thu, vé, khách hàng
