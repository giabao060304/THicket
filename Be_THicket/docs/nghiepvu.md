TÀI LIỆU ĐẶC TẢ YÊU CẦU PHẦN MỀM (SRS)
THicket
HỆ THỐNG BÁN VÉ BÓNG ĐÁ CLB THANH HÓA
Football Ticket Booking System
Phiên bản 1.0 • 06/12/2026 • Bản đề xuất triển khai
Mục đích: thống nhất nghiệp vụ, phạm vi chức năng và tiêu chí nghiệm thu trước khi phát triển hệ thống.
Công nghệ Mục đích sử dụng
Next.js Framework xây dựng Frontend
React Xây dựng giao diện và Component
TypeScript Kiểm soát kiểu dữ liệu
Tailwind CSS Thiết kế giao diện
MỤC LỤC

1. Tổng quan và phạm vi
2. Tác nhân và phân quyền
3. Yêu cầu chức năng (26 module)
4. Luồng nghiệp vụ và ngoại lệ
5. Quy tắc kinh doanh
6. Vòng đời dữ liệu
7. Dữ liệu và tích hợp
8. Yêu cầu phi chức năng và nghiệm thu
9. Kế hoạch triển khai và vấn đề cần xác nhận
   Lưu ý: Đây là thiết kế dự án, không phải chính sách bán vé chính thức của CLB. Các ngưỡng, sơ đồ ghế, giá và chính sách hoàn tiền cần xác nhận trước khi vận hành thật.

10. TỔNG QUAN VÀ PHẠM VI
    THicket cung cấp một nền tảng thống nhất để công bố trận đấu, bán vé theo ghế, nhận thanh toán, phát hành vé điện tử và kiểm soát khán giả vào sân. Nhân viên bán vé tại quầy và khách trực tuyến sử dụng chung kho ghế.
    1.1. Mục tiêu

- Giảm thao tác thủ công và thời gian mua vé.
- Ngăn bán trùng ghế, phát hành trùng vé và sử dụng vé nhiều lần.
- Theo dõi doanh thu, giao dịch, tỷ lệ lấp đầy và lịch sử thao tác.
- Hỗ trợ xử lý thay đổi lịch thi đấu, khiếu nại và hoàn tiền.
  1.2. Phạm vi
- Website công khai: lịch thi đấu, tin tức, sơ đồ ghế, giá và chính sách.
- Khách hàng: tài khoản, giữ ghế, đặt vé, thanh toán, vé QR, yêu cầu hỗ trợ.
- Vận hành: bán tại quầy, soát vé, phân công, đối soát và hoàn tiền.
- Quản trị: danh mục, trận đấu, giá, quyền hạn, cấu hình và báo cáo.
  1.3. Ngoài phạm vi phiên bản đầu
  Chuyển nhượng vé giữa khách hàng, vé mùa, thị trường bán lại, nhận diện khuôn mặt, tích hợp cổng xoay vật lý và soát vé ngoại tuyến. Có thể mở rộng sau khi quy trình cơ bản ổn định.
  1.4. Thuật ngữ
  Thuật ngữ Diễn giải
  Seat / MatchSeat Ghế vật lý / ghế được quản lý riêng theo trận.
  Seat hold Phiên giữ ghế có thời hạn.
  Order / Payment / Ticket Đơn hàng / giao dịch tiền / quyền vào sân.
  Webhook Thông báo giao dịch từ nhà cung cấp thanh toán.
  Check-in Xác nhận quyền vào sân và đánh dấu vé đã dùng.

2. TÁC NHÂN VÀ PHÂN QUYỀN
   Vai trò Trách nhiệm và giới hạn
   GUEST Xem thông tin công khai; đăng ký, đăng nhập. Không lưu như role.
   CUSTOMER Đặt vé, thanh toán, xem vé và đơn của mình, yêu cầu hoàn tiền/hỗ trợ.
   TICKET_STAFF Bán tại quầy, thu tiền, in lại vé đã cấp; xem giao dịch ca của mình.
   CHECK_IN_STAFF Soát vé tại trận/cổng được phân công; xem kết quả soát vé.
   SUPPORT_STAFF Tra cứu đơn, gửi lại vé, tiếp nhận khiếu nại, chuyển yêu cầu hoàn tiền.
   MANAGER Quản lý danh mục, trận, giá, mở bán, phân công, duyệt hoàn tiền và báo cáo.
   ADMIN Quản lý tài khoản, quyền, cấu hình, audit; quyền vận hành theo phân quyền được cấp.
   2.1. Ma trận quyền
   Nghiệp vụ Vai trò được phép
   Xem trận đã công bố Tất cả
   Mua trực tuyến CUSTOMER
   Bán tại quầy TICKET_STAFF; MANAGER/ADMIN nếu có quyền
   Soát vé CHECK_IN_STAFF được phân công; quản lý nếu được cấp quyền và phân công
   Tra cứu đơn khách SUPPORT_STAFF, MANAGER, ADMIN theo phạm vi
   Duyệt hoàn tiền MANAGER, ADMIN có quyền
   Quản lý role/permission ADMIN
   Xem báo cáo tổng hợp MANAGER, ADMIN
   Kiểm tra quyền tại Backend cho từng API và từng đối tượng dữ liệu. Không dựa vào việc ẩn nút trên giao diện. Quyền quản lý không tự động bỏ qua ràng buộc phân công, trạng thái vé hoặc giao dịch.

3. YÊU CẦU CHỨC NĂNG
   3.1. AuthModule — FR-AUTH
   Tác nhân: Khách, mọi tài khoản.
   FR-AUTH-001 — Chức năng: Đăng ký bằng email; xác minh email; đăng nhập mật khẩu hoặc Google; cấp và làm mới JWT; đăng xuất; quên/đổi mật khẩu.
   FR-AUTH-002 — Ràng buộc và kiểm tra: Email duy nhất; mật khẩu băm; token làm mới lưu dạng băm và có hạn; xác minh Google ID token phía server; thu hồi phiên khi khóa tài khoản.
   FR-AUTH-003 — Ngoại lệ và kết quả: Từ chối thông tin sai, token hết hạn, tài khoản bị khóa; không tiết lộ tài khoản tồn tại qua quên mật khẩu.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
   3.2. UsersModule — FR-USR
   Tác nhân: Khách hàng, Admin.
   FR-USR-001 — Chức năng: Xem/sửa hồ sơ cá nhân; quản trị tìm kiếm, phân trang, tạo nhân viên, khóa/mở khóa tài khoản.
   FR-USR-002 — Ràng buộc và kiểm tra: Chỉ chủ tài khoản sửa hồ sơ; không tự nâng quyền; không xóa cứng người dùng có lịch sử giao dịch.
   FR-USR-003 — Ngoại lệ và kết quả: Khóa tài khoản phải thu hồi phiên; đơn và vé đã mua vẫn được bảo toàn.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

4. YÊU CẦU CHỨC NĂNG (TIẾP)
   3.3. RolesModule — FR-ROL
   Tác nhân: Admin.
   FR-ROL-001 — Chức năng: Quản lý vai trò, quyền, gán và thu hồi quyền.
   FR-ROL-002 — Ràng buộc và kiểm tra: Quyền tối thiểu; bảo vệ vai trò hệ thống và tài khoản quản trị cuối cùng; ghi audit.
   FR-ROL-003 — Ngoại lệ và kết quả: Từ chối gán quyền vượt phạm vi; quyền mới có hiệu lực khi kiểm tra phiên tiếp theo theo cơ chế thu hồi.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
   3.4. TeamsModule — FR-TEAM
   Tác nhân: Manager, Admin.
   FR-TEAM-001 — Chức năng: Tạo, sửa, tìm kiếm đội bóng; quản lý tên, mã, logo, trạng thái.
   FR-TEAM-002 — Ràng buộc và kiểm tra: Mã đội duy nhất; không xóa đội đã được tham chiếu bởi trận.
   FR-TEAM-003 — Ngoại lệ và kết quả: Đội ngừng hoạt động không dùng cho trận mới.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

5. YÊU CẦU CHỨC NĂNG (TIẾP)
   3.5. CompetitionsModule — FR-COMP
   Tác nhân: Manager, Admin.
   FR-COMP-001 — Chức năng: Quản lý giải đấu, tên, mã, mô tả và trạng thái.
   FR-COMP-002 — Ràng buộc và kiểm tra: Mã giải duy nhất; giữ lịch sử giải có trận.
   FR-COMP-003 — Ngoại lệ và kết quả: Không chọn giải ngừng hoạt động cho cấu hình mới.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
   3.6. SeasonsModule — FR-SEA
   Tác nhân: Manager, Admin.
   FR-SEA-001 — Chức năng: Quản lý mùa giải, khoảng ngày và giải đấu liên quan.
   FR-SEA-002 — Ràng buộc và kiểm tra: Ngày kết thúc không trước ngày bắt đầu; trận phải phù hợp mùa giải.
   FR-SEA-003 — Ngoại lệ và kết quả: Từ chối khoảng thời gian không hợp lệ.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

6. YÊU CẦU CHỨC NĂNG (TIẾP)
   3.7. StadiumsModule — FR-STD
   Tác nhân: Manager, Admin.
   FR-STD-001 — Chức năng: Quản lý sân, địa chỉ, sức chứa, cổng và trạng thái hoạt động.
   FR-STD-002 — Ràng buộc và kiểm tra: Cổng thuộc đúng sân; sức chứa không nhỏ hơn số ghế được phép bán.
   FR-STD-003 — Ngoại lệ và kết quả: Không thay đổi cấu trúc làm mất thông tin vé đã phát hành.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
   3.8. StandsModule — FR-STAND
   Tác nhân: Manager, Admin.
   FR-STAND-001 — Chức năng: Quản lý khán đài theo sân, mã, tên, phân loại và trạng thái.
   FR-STAND-002 — Ràng buộc và kiểm tra: Mã khán đài duy nhất trong sân; ngừng sử dụng thay vì xóa lịch sử.
   FR-STAND-003 — Ngoại lệ và kết quả: Không bán ghế thuộc khán đài bị khóa.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

7. YÊU CẦU CHỨC NĂNG (TIẾP)
   3.9. SectionsModule — FR-SEC
   Tác nhân: Manager, Admin.
   FR-SEC-001 — Chức năng: Quản lý khu vực trong khán đài; gán cổng phù hợp, phân vùng khách nhà/khách đội bạn nếu cần.
   FR-SEC-002 — Ràng buộc và kiểm tra: Khu vực và cổng phải cùng sân; mã duy nhất trong khán đài.
   FR-SEC-003 — Ngoại lệ và kết quả: Không chuyển khu vực đã bán vé nếu chưa có quy trình điều chỉnh.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
   3.10. SeatsModule — FR-SEAT
   Tác nhân: Manager, Admin.
   FR-SEAT-001 — Chức năng: Quản lý hàng ghế, số ghế; tạo hàng loạt; khóa ghế hỏng; xem sơ đồ.
   FR-SEAT-002 — Ràng buộc và kiểm tra: Ghế duy nhất trong hàng; số lượng không vượt sức chứa; ghế vật lý không mang trạng thái SOLD.
   FR-SEAT-003 — Ngoại lệ và kết quả: Tạo hàng loạt phải nguyên tử hoặc báo rõ từng dòng lỗi.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

8. YÊU CẦU CHỨC NĂNG (TIẾP)
   3.11. MatchesModule — FR-MAT
   Tác nhân: Manager, Admin; khách xem.
   FR-MAT-001 — Chức năng: Tạo trận, chọn đội nhà/khách, sân, mùa giải; đặt giờ, công bố, mở/dừng/đóng bán; hoãn/hủy trận.
   FR-MAT-002 — Ràng buộc và kiểm tra: Hai đội khác nhau; giờ mở bán trước giờ đóng; chỉ công bố khi dữ liệu đầy đủ; không xóa trận đã bán.
   FR-MAT-003 — Ngoại lệ và kết quả: Hoãn trận giữ vé nếu chính sách cho phép; hủy trận dừng bán và kích hoạt quy trình hoàn tiền.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
   3.12. MatchSeatsModule — FR-INV
   Tác nhân: Manager, Admin; khách xem.
   FR-INV-001 — Chức năng: Khởi tạo kho ghế theo trận, cấu hình loại vé/giá, khóa/mở ghế, truy vấn ghế trống, phát sự kiện cập nhật.
   FR-INV-002 — Ràng buộc và kiểm tra: Một bản ghi cho mỗi cặp trận–ghế; giá được lưu tại đơn; ghế đã bán không được mở lại tùy ý.
   FR-INV-003 — Ngoại lệ và kết quả: Nếu ghế vừa bị người khác giữ, trả xung đột và cập nhật sơ đồ.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

9. YÊU CẦU CHỨC NĂNG (TIẾP)
   3.13. SeatHoldsModule — FR-HOLD
   Tác nhân: Customer, Ticket staff.
   FR-HOLD-001 — Chức năng: Chọn nhiều ghế, tạo phiên giữ, xem thời gian còn lại, hủy giữ, giải phóng khi hết hạn.
   FR-HOLD-002 — Ràng buộc và kiểm tra: Mặc định 10 phút; tối đa 6 vé/người/trận; giữ nguyên tử toàn bộ nhóm ghế; kiểm tra chủ phiên.
   FR-HOLD-003 — Ngoại lệ và kết quả: Hết hạn hoặc ghế không khả dụng: không tạo đơn; job giải phóng phải kiểm tra lại trạng thái.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
   3.14. OrdersModule — FR-ORD
   Tác nhân: Customer, Ticket staff, Manager.
   FR-ORD-001 — Chức năng: Tạo đơn từ phiên giữ; lưu giá, phí/giảm giá, thông tin người mua; xem lịch sử; hủy đơn chưa thanh toán; bán tại quầy.
   FR-ORD-002 — Ràng buộc và kiểm tra: Đơn gắn một trận; tính tiền phía server; không gia hạn giữ ghế tùy ý; đơn đã trả tiền đi qua hoàn tiền.
   FR-ORD-003 — Ngoại lệ và kết quả: Đơn hết hạn không được xác nhận theo luồng thường; thanh toán đến muộn đưa vào đối soát.
   Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

10. YÊU CẦU CHỨC NĂNG (TIẾP)
    3.15. PaymentsModule — FR-PAY
    Tác nhân: Customer, Ticket staff, Manager.
    FR-PAY-001 — Chức năng: Tạo link/QR PayOS; ghi nhận tiền mặt tại quầy; nhận webhook; xác minh, đối soát và tra cứu giao dịch.
    FR-PAY-002 — Ràng buộc và kiểm tra: Kiểm tra chữ ký, mã đơn, số tiền, trạng thái; idempotency theo sự kiện/giao dịch; không tin redirect frontend.
    FR-PAY-003 — Ngoại lệ và kết quả: Sai số tiền, giao dịch đến muộn hoặc trùng: ghi nhận và xử lý đối soát; không phát vé trái điều kiện.
    Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
    3.16. TicketsModule — FR-TKT
    Tác nhân: Customer, Ticket staff, Support.
    FR-TKT-001 — Chức năng: Phát hành vé sau thanh toán hợp lệ; tạo QR, PDF; xem/tải vé; gửi email, in lại hoặc gửi lại vé.
    FR-TKT-002 — Ràng buộc và kiểm tra: Mỗi ghế chỉ có một vé hiệu lực; QR khó đoán, không chứa dữ liệu nhạy cảm; in lại không tạo quyền vào sân mới.
    FR-TKT-003 — Ngoại lệ và kết quả: Lỗi gửi email không hủy vé; cho phép tải lại từ tài khoản và retry gửi.
    Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

11. YÊU CẦU CHỨC NĂNG (TIẾP)
    3.17. CheckInsModule — FR-CHK
    Tác nhân: Check-in staff.
    FR-CHK-001 — Chức năng: Quét QR hoặc nhập mã; kiểm tra trận, cổng, phân công, hiệu lực; đánh dấu USED và lưu lịch sử.
    FR-CHK-002 — Ràng buộc và kiểm tra: Chỉ một lần check-in thành công; cập nhật vé và ghi log nguyên tử; không chấp nhận vé bị đình chỉ/hoàn tiền.
    FR-CHK-003 — Ngoại lệ và kết quả: Trả lý do sai trận, sai cổng, đã dùng, không hợp lệ; ghi log lần thất bại phù hợp.
    Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
    3.18. PromotionsModule — FR-PRO
    Tác nhân: Manager, Customer.
    FR-PRO-001 — Chức năng: Tạo mã giảm giá theo tiền hoặc phần trăm; giới hạn thời gian, số lượt, trận áp dụng; kiểm tra và áp dụng mã.
    FR-PRO-002 — Ràng buộc và kiểm tra: Giảm không vượt giá trị đủ điều kiện; kiểm soát lượt dùng đồng thời; giữ/lưu lượt theo vòng đời đơn.
    FR-PRO-003 — Ngoại lệ và kết quả: Mã hết hạn, hết lượt hoặc không phù hợp: báo lỗi, tính lại giá trước xác nhận.
    Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

12. YÊU CẦU CHỨC NĂNG (TIẾP)
    3.19. RefundsModule — FR-REF
    Tác nhân: Customer, Support, Manager.
    FR-REF-001 — Chức năng: Gửi yêu cầu theo vé; kiểm tra điều kiện; duyệt/từ chối; gửi yêu cầu hoàn tiền; đối soát kết quả; hoàn một phần/toàn bộ.
    FR-REF-002 — Ràng buộc và kiểm tra: Không hoàn vé đã dùng theo luồng thường; số tiền không vượt số đã thu còn lại; đình chỉ vé khi đang xử lý; chỉ mở lại ghế sau hoàn thành và còn mở bán.
    FR-REF-003 — Ngoại lệ và kết quả: Hoàn thất bại giữ trạng thái cần xử lý; không tự đánh dấu đã hoàn; retry an toàn.
    Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
    3.20. StaffAssignmentsModule — FR-STA
    Tác nhân: Manager, Admin.
    FR-STA-001 — Chức năng: Phân công nhân viên theo trận, nhiệm vụ, cổng và ca; sửa/hủy phân công.
    FR-STA-002 — Ràng buộc và kiểm tra: Nhân viên phải có vai trò tương ứng; cổng thuộc sân của trận; kiểm tra thời gian ca.
    FR-STA-003 — Ngoại lệ và kết quả: Từ chối soát vé ngoài phạm vi phân công.
    Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

13. YÊU CẦU CHỨC NĂNG (TIẾP)
    3.21. NotificationsModule — FR-NOT
    Tác nhân: Mọi tài khoản.
    FR-NOT-001 — Chức năng: Thông báo xác nhận đơn, vé, hoãn/hủy trận, kết quả hoàn tiền; xem và đánh dấu đã đọc.
    FR-NOT-002 — Ràng buộc và kiểm tra: Chỉ người nhận được đọc; gửi sau commit; chống gửi trùng theo sự kiện.
    FR-NOT-003 — Ngoại lệ và kết quả: Retry có giới hạn; lưu lỗi gửi, không rollback giao dịch đã thành công.
    Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
    3.22. SupportModule — FR-SUP
    Tác nhân: Customer, Support, Manager.
    FR-SUP-001 — Chức năng: Tạo yêu cầu, gắn đơn/vé, trao đổi, phân công xử lý, chuyển cấp, đóng/mở lại.
    FR-SUP-002 — Ràng buộc và kiểm tra: Khách chỉ xem yêu cầu của mình; hỗ trợ không tự duyệt hoàn tiền; bảo vệ thông tin cá nhân.
    FR-SUP-003 — Ngoại lệ và kết quả: Yêu cầu không có đơn vẫn có thể tiếp nhận; ghi lịch sử chuyển trạng thái.
    Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

14. YÊU CẦU CHỨC NĂNG (TIẾP)
    3.23. NewsModule — FR-NEWS
    Tác nhân: Manager, Admin; khách xem.
    FR-NEWS-001 — Chức năng: Soạn, sửa, công bố, ẩn tin tức; quản lý ảnh và nội dung.
    FR-NEWS-002 — Ràng buộc và kiểm tra: Chỉ tin đã công bố xuất hiện công khai; kiểm tra quyền và nội dung đầu vào.
    FR-NEWS-003 — Ngoại lệ và kết quả: Lỗi tải ảnh không làm mất bản nháp.
    Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
    3.24. ReportsModule — FR-REP
    Tác nhân: Manager, Admin.
    FR-REP-001 — Chức năng: Thống kê doanh thu, vé bán, tỷ lệ lấp đầy, check-in, hoàn tiền, doanh thu theo kênh/ca; lọc và xuất báo cáo.
    FR-REP-002 — Ràng buộc và kiểm tra: Doanh thu thuần = tiền thu thành công trừ tiền hoàn thành công; không tính giao dịch chờ; phân biệt vé bán và vé đã dùng.
    FR-REP-003 — Ngoại lệ và kết quả: Báo cáo rỗng trả số 0; đối soát chênh lệch với giao dịch gốc.
    Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

15. YÊU CẦU CHỨC NĂNG (TIẾP)
    3.25. SettingsModule — FR-SET
    Tác nhân: Admin.
    FR-SET-001 — Chức năng: Quản lý giới hạn vé, thời hạn giữ, cấu hình nghiệp vụ và tham số hệ thống.
    FR-SET-002 — Ràng buộc và kiểm tra: Kiểm tra kiểu, miền giá trị; thay đổi có audit; không lưu secret thanh toán dạng công khai.
    FR-SET-003 — Ngoại lệ và kết quả: Thay đổi thời hạn chỉ áp dụng phiên mới trừ khi có quy trình riêng.
    Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.
    3.26. AuditLogsModule — FR-AUD
    Tác nhân: Admin, Manager có quyền.
    FR-AUD-001 — Chức năng: Ghi người thao tác, hành động, đối tượng, thời gian, kết quả; tra cứu theo bộ lọc.
    FR-AUD-002 — Ràng buộc và kiểm tra: Không ghi mật khẩu, token, secret; hạn chế sửa/xóa log; lưu correlation ID.
    FR-AUD-003 — Ngoại lệ và kết quả: Lỗi audit với thao tác nhạy cảm cần được phát hiện và cảnh báo.
    Tiêu chí nghiệm thu: thực hiện được chức năng với dữ liệu hợp lệ; từ chối truy cập trái quyền và các trường hợp vi phạm ràng buộc nêu trên; dữ liệu sau thao tác nhất quán.

16. LUỒNG NGHIỆP VỤ VÀ NGOẠI LỆ
    4.1. Mua vé trực tuyến
    Tiền điều kiện: Khách đăng nhập; trận đang mở bán.
    Luồng chính: Chọn trận và ghế → server kiểm tra kho, giới hạn vé và tạo phiên giữ → khách xác nhận thông tin, mã giảm giá → tạo đơn PENDING_PAYMENT → tạo yêu cầu PayOS → nhận webhook hợp lệ → xác nhận đơn, ghế SOLD và phát hành vé → gửi thông báo.
    Ngoại lệ: Ghế bị giữ: chọn lại; thanh toán lỗi: thử lại trong thời hạn; hết hạn: giải phóng; tiền đến muộn: đối soát/hoàn tiền, không bán trùng.
    Hậu điều kiện: Đơn CONFIRMED, vé ISSUED, giao dịch SUCCESS.
    4.2. Bán tại quầy
    Tiền điều kiện: Nhân viên có quyền; trận mở bán.
    Luồng chính: Tra cứu khách hoặc nhập thông tin người mua tại quầy → chọn ghế từ kho chung → giữ ghế → tạo đơn COUNTER → ghi nhận tiền mặt hoặc thanh toán điện tử hợp lệ → phát vé → in/gửi vé.
    Ngoại lệ: Không xác nhận tiền mặt nếu chưa thu; lỗi in cho phép in lại cùng mã; không bỏ qua khóa ghế.
    Hậu điều kiện: Đơn lưu kênh bán và nhân viên thực hiện.
    4.3. Giữ ghế và hết hạn
    Tiền điều kiện: Ghế AVAILABLE, phiên bán còn hiệu lực.
    Luồng chính: Khóa/cập nhật có điều kiện các ghế theo thứ tự ổn định → tạo hold và items trong transaction → lập job hết hạn → khi hết hạn kiểm tra thanh toán/đơn → giải phóng nếu vẫn đủ điều kiện.
    Ngoại lệ: Job chạy trùng hoặc chậm phải an toàn; truy vấn đặt ghế cũng kiểm tra hết hạn; Redis không là nguồn quyết định cuối.
    Hậu điều kiện: Ghế HELD hoặc AVAILABLE nhất quán với hold.

17. LUỒNG NGHIỆP VỤ (TIẾP)
    4.4. Xác nhận thanh toán
    Tiền điều kiện: Có đơn và giao dịch chờ.
    Luồng chính: Nhận webhook → xác minh chữ ký và số tiền → ghi sự kiện duy nhất → khóa đơn và kho ghế → kiểm tra quyền sở hữu hold và hạn → cập nhật payment, order, ghế, vé trong transaction hoặc quy trình phục hồi nhất quán → phát sự kiện sau commit.
    Ngoại lệ: Webhook lặp trả kết quả an toàn; tiền đến sau khi ghế đã bán cho người khác chuyển đối soát; không cấp vé mới.
    Hậu điều kiện: Một giao dịch hợp lệ chỉ tạo một bộ vé.
    4.5. Soát vé
    Tiền điều kiện: Nhân viên được phân công; cửa soát đang hoạt động.
    Luồng chính: Quét QR → tìm vé → kiểm tra trận, cổng, trạng thái và phân công → cập nhật có điều kiện ISSUED sang USED → ghi check-in thành công → trả kết quả.
    Ngoại lệ: Hai thiết bị quét cùng vé: chỉ một thành công; mất mạng không tự xác nhận offline.
    Hậu điều kiện: Vé USED, lịch sử soát vé được lưu.
    4.6. Hoàn tiền
    Tiền điều kiện: Đơn đã thanh toán; vé đủ điều kiện.
    Luồng chính: Khách gửi yêu cầu → hỗ trợ kiểm tra → quản lý duyệt → đình chỉ vé → gửi yêu cầu hoàn tiền có mã idempotency → xác nhận kết quả từ nhà cung cấp → cập nhật vé, đơn, giao dịch và kho ghế → thông báo.
    Ngoại lệ: Từ chối có lý do; thất bại giữ trạng thái xử lý; chỉ khôi phục vé khi chắc chắn không hoàn tiền và còn hợp lệ.
    Hậu điều kiện: REFUNDED hoặc PARTIALLY_REFUNDED; vé đã hoàn không dùng được.
    4.7. Hoãn/hủy trận
    Tiền điều kiện: Quản lý có quyền.
    Luồng chính: Dừng bán → cập nhật lịch hoặc trạng thái hủy → thông báo người mua → xử lý đơn chờ → nếu hủy, lập danh sách vé đủ điều kiện hoàn và theo dõi từng giao dịch.
    Ngoại lệ: Không xóa lịch sử; lỗi hoàn từng đơn không làm mất danh sách cần xử lý.
    Hậu điều kiện: Trận và đơn/vé phản ánh chính sách đã duyệt.

18. QUY TẮC KINH DOANH
    BR-001 — Tối đa 6 vé còn hiệu lực hoặc đang giữ/đặt chờ trên mỗi khách và trận; kiểm tra đồng thời.
    BR-002 — Giữ ghế mặc định 10 phút, tính theo thời gian server.
    BR-003 — Mỗi cặp trận–ghế chỉ có một kho ghế và tối đa một vé hiệu lực.
    BR-004 — Chỉ bán trong khoảng mở bán và khi không bị tạm dừng.
    BR-005 — Không sử dụng phiên giữ của người khác.
    BR-006 — Chỉ phát vé khi đã xác nhận thanh toán hợp lệ.
    BR-007 — Mã vé/QR duy nhất, khó đoán.
    BR-008 — Mỗi vé chỉ check-in thành công một lần.
    BR-009 — Vé phải đúng trận và cổng được phép.
    BR-010 — Vé USED không được hoàn theo quy trình thông thường.
    BR-011 — Không xóa cứng trận đã có giao dịch.
    BR-012 — Hủy trận phải thông báo và xử lý hoàn tiền theo chính sách.
    BR-013 — Giá và giảm giá được chụp tại thời điểm tạo đơn.
    BR-014 — Số ghế mở bán không vượt sức chứa được phê duyệt.
    BR-015 — Thao tác nhạy cảm phải ghi audit.
    BR-016 — Webhook và job retry phải idempotent.
    BR-017 — Thanh toán đến muộn phải đối soát, không tự cấp ghế đã bán.
    BR-018 — Tổng hoàn tiền không vượt tổng thu thành công.
    BR-019 — Tiền VND lưu bằng số nguyên hoặc Decimal chính xác, không dùng float.
    BR-020 — Mọi thời điểm lưu UTC, hiển thị theo Asia/Ho_Chi_Minh.

19. VÒNG ĐỜI DỮ LIỆU
    Đối tượng Trạng thái và chuyển đổi chính
    Match DRAFT → PUBLISHED → IN_PROGRESS → COMPLETED; POSTPONED/CANCELLED theo điều kiện.
    Sale NOT_OPEN → ON_SALE ↔ PAUSED → SALE_CLOSED. Tách khỏi trạng thái trận (đề xuất).
    MatchSeat AVAILABLE → HELD → SOLD; HELD → AVAILABLE khi hết hạn; AVAILABLE ↔ BLOCKED; SOLD → AVAILABLE chỉ sau hoàn hợp lệ.
    SeatHold ACTIVE → CONSUMED / EXPIRED / RELEASED.
    Order PENDING_PAYMENT → CONFIRMED / EXPIRED / CANCELLED; CONFIRMED → REFUND_PENDING → PARTIALLY_REFUNDED / REFUNDED; nếu thất bại trở lại trạng thái phù hợp.
    Payment PENDING → PROCESSING → SUCCESS / FAILED / CANCELLED; SUCCESS → PARTIALLY_REFUNDED / REFUNDED.
    Ticket ISSUED → USED; ISSUED → SUSPENDED → REFUNDED hoặc ISSUED nếu hoàn thất bại đã xác minh; CANCELLED/EXPIRED theo chính sách.
    Refund REQUESTED → APPROVED / REJECTED → PROCESSING → COMPLETED / FAILED; FAILED có thể retry có kiểm soát.
    Support OPEN → IN_PROGRESS → RESOLVED → CLOSED; có thể mở lại theo quyền.
    Các trạng thái là hợp đồng nghiệp vụ đề xuất. Cần đối chiếu enum trong migration trước khi code. Không cho phép client tự gửi trạng thái đích tùy ý; Service quyết định chuyển đổi dựa trên trạng thái hiện tại và quyền.

20. DỮ LIỆU VÀ TÍCH HỢP
    Nhóm Bảng dữ liệu dự kiến
    Định danh users, roles, permissions, user_roles, role_permissions, auth_accounts, refresh_tokens, verification_tokens
    Danh mục teams, competitions, seasons, stadiums, stands, sections, seat_rows, seats, gates
    Kho vé matches, ticket_types, match_ticket_prices, match_seats, seat_holds, seat_hold_items
    Giao dịch orders, order_items, payments, payment_webhook_events
    Vé và hoàn tickets, ticket_check_ins, promotions, promotion_usages, refunds, refund_items
    Vận hành staff_assignments, notifications, support_requests, support_messages, news, settings, audit_logs
    7.1. Ràng buộc và tích hợp

- PostgreSQL là nguồn dữ liệu chuẩn; unique(match_id, seat_id), unique có điều kiện cho vé/hold/check-in còn hiệu lực.
- NestJS + Prisma: transaction, cập nhật có điều kiện hoặc khóa bản ghi; retry lỗi tranh chấp có giới hạn.
- Redis + BullMQ: cache, job hết hạn, email và đối soát; job phải kiểm tra trạng thái DB.
- Socket.IO: thông báo thay đổi ghế sau commit; client tải lại snapshot khi reconnect.
- PayOS: xác minh webhook, đối soát; hoàn tiền phụ thuộc khả năng API/hợp đồng thực tế, có thể cần quy trình thủ công.
- Google OAuth/OIDC, Cloudinary, Nodemailer, PDFKit và qrcode: xác thực, ảnh, email và vé điện tử.
  Nếu dùng Transactional Outbox, cần bổ sung bảng outbox_events bằng migration riêng; bảng này chưa nằm trong danh sách 40 bảng ban đầu.

8. YÊU CẦU PHI CHỨC NĂNG VÀ NGHIỆM THU
   Mã Yêu cầu / tiêu chí đề xuất
   NFR-01 Hiệu năng: p95 API đọc ≤ 500 ms, giữ ghế ≤ 1 s ở tải thử 500 người dùng đồng thời; đo trong môi trường xác định.
   NFR-02 Nhất quán: 100 yêu cầu tranh cùng ghế chỉ có một phiên giữ hợp lệ; không có vé hiệu lực trùng.
   NFR-03 Bảo mật: HTTPS, JWT, RBAC, kiểm tra sở hữu, rate limit, validation, quản lý secret; không log dữ liệu nhạy cảm.
   NFR-04 Tin cậy: webhook lặp, job lặp và restart không phát hành vé hoặc hoàn tiền trùng.
   NFR-05 Khả dụng: mục tiêu 99,9% trong thời gian mở bán; giám sát lỗi, queue lag và DB.
   NFR-06 Phục hồi: mục tiêu RPO 15 phút, RTO 2 giờ; kiểm tra khả năng backup/restore theo gói hạ tầng.
   NFR-07 Trải nghiệm: responsive, trạng thái ghế có nhãn ngoài màu, thông báo lỗi rõ, đồng hồ giữ ghế theo server.
   NFR-08 Bảo trì: module độc lập, Swagger, migration có phiên bản, CI chạy test, log có request ID.
   8.1. Kịch bản nghiệm thu trọng yếu

- AT-01: mua online thành công, đúng số tiền, vé tải được.
- AT-02: online và quầy tranh cùng ghế, chỉ một bên thành công.
- AT-03: hold hết hạn và webhook đến muộn không làm mất vé của người mua khác.
- AT-04: gửi lại webhook 10 lần không tạo thêm vé.
- AT-05: hai máy quét cùng mã, chỉ một check-in thành công.
- AT-06: hoàn một phần, vé còn lại vẫn hợp lệ, doanh thu thuần đúng.
- AT-07: khách A không truy cập đơn/vé khách B; nhân viên không soát ngoài phân công.
- AT-08: hủy trận, dừng bán, theo dõi hoàn tiền và thông báo.

9. KẾ HOẠCH TRIỂN KHAI VÀ XÁC NHẬN
   Giai đoạn Phạm vi và điều kiện hoàn thành
1. Nền tảng Config, Prisma, Roles, Users, Auth, Settings; đăng nhập và kiểm tra quyền.
1. Danh mục Teams, Competitions, Seasons, Stadiums, Stands, Sections, Seats, Matches; công bố trận hợp lệ.
1. Bán vé MatchSeats, SeatHolds, Orders, Payments, Tickets; mua online, chống bán trùng, webhook và QR.
1. Vận hành StaffAssignments, CheckIns, Promotions, Refunds; bán quầy, soát vé và hoàn tiền.
1. Hoàn thiện Notifications, Support, News, Reports, AuditLogs; kiểm thử, giám sát, triển khai.
   9.1. Các quyết định cần xác nhận

- Sơ đồ sân Thanh Hóa thực tế, đánh số ghế, sức chứa và cổng; nếu bán theo khu không đánh số, cần mô hình kho số lượng riêng.
- Giá vé, phí, hạn mở bán, giới hạn vé và thời gian giữ ghế.
- Quy định vé trẻ em, vé VIP, vé mời, vé mùa và thông tin định danh người vào sân.
- Chính sách hoàn tiền, hoãn/hủy trận, thời hạn xử lý và khả năng hoàn tiền của PayOS.
- Quyền chi tiết của quản lý/admin, quy trình đối soát tiền mặt, bảo mật và lưu trữ dữ liệu.
- Chỉ tiêu tải, hạ tầng, thời gian lưu log và phương án mất mạng tại cổng.
  Tài liệu này chưa được đối chiếu với mã nguồn, migration SQL thực tế hoặc chính sách chính thức của CLB. Các tiêu chí định lượng là mục tiêu thiết kế, chưa phải kết quả kiểm thử.
