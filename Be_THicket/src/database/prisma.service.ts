import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { getDatabaseOptions } from '../config/database.config';
import { PrismaClient } from '../generated/prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    const logger = new Logger(PrismaService.name);
    const adapter = new PrismaPg(getDatabaseOptions(), {
      onPoolError: () => logger.error('An idle PostgreSQL connection failed.'),
    });

    super({ adapter });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
