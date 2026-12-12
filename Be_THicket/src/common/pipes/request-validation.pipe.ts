import { Injectable, ValidationPipe } from '@nestjs/common';

@Injectable()
export class RequestValidationPipe extends ValidationPipe {
  constructor() {
    super({ transform: true, whitelist: true, forbidNonWhitelisted: true });
  }
}
