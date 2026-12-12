import { Logger } from '@nestjs/common';
import type { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma/client';
import { BookingExceptions } from '../exceptions/booking.exceptions';
import { isPrismaError } from './prisma-error';

const logger = new Logger('CheckoutTransaction');

export async function checkoutTransaction<T>(prisma: PrismaService, work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  try {
    return await prisma.$transaction(work, { maxWait: 5_000, timeout: 20_000 });
  } catch (error) {
    if (isPrismaError(error, 'P2028') || isPrismaError(error, 'P2024')) {
      logger.warn('Ticket checkout transaction exceeded its wait or execution limit.');
      throw BookingExceptions.checkoutTimeout();
    }
    throw error;
  }
}
