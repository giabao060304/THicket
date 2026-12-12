import { BadRequestException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';

export const ImageExceptions = {
  invalid: () => new BadRequestException('Ảnh không hợp lệ hoặc vượt quá dung lượng cho phép.'),
  notFound: () => new NotFoundException('Không tìm thấy ảnh.'),
  storageNotConfigured: () => new ServiceUnavailableException('Chưa cấu hình dịch vụ lưu ảnh Cloudinary.'),
  storageUnavailable: () => new ServiceUnavailableException('Dịch vụ lưu ảnh tạm thời không khả dụng. Vui lòng thử lại.'),
};
