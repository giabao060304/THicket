import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { loadEnvironment } from '../config/environment';
import { PrismaModule } from '../database/prisma.module';
import { PrismaService } from '../database/prisma.service';

async function checkConnection(): Promise<void> {
  loadEnvironment();
  const context = await NestFactory.createApplicationContext(PrismaModule, {
    abortOnError: false,
    logger: false,
  });

  try {
    await context.get(PrismaService).$queryRaw`SELECT 1`;
    console.log('Database connection OK.');
  } finally {
    await context.close();
  }
}

void checkConnection().catch((error: NodeJS.ErrnoException) => {
  const code = /^[A-Z0-9_]+$/.test(error.code ?? '') ? ` (${error.code})` : '';
  console.error(`Database connection failed${code}. Check DATABASE_URL in .env.`);
  process.exitCode = 1;
});
