import type { Prisma } from '../../../../generated/prisma/client';

export const publicUserSelect = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  avatarUrl: true,
  emailVerifiedAt: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

export class UserResponseDto {
  static from({ id, email, fullName, phone, avatarUrl, emailVerifiedAt, status, createdAt, updatedAt }: PublicUser) {
    return { id, email, fullName, phone, avatarUrl, emailVerifiedAt, status, createdAt, updatedAt };
  }
}
