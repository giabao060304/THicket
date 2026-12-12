import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

export const UserExceptions = {
  userNotFound: () => new NotFoundException('User not found.'),
  staffRoleNotConfigured: () => new BadRequestException('This staff role has not been set up.'),
  roleGrantForbidden: () =>
    new ForbiddenException('You can only grant roles with permissions you already hold.'),
  profileFieldsRequired: () => new BadRequestException('Provide at least one profile field.'),
  invalidAvatarUrl: () =>
    new BadRequestException('Avatar must be a public image URL from the configured Cloudinary account.'),
  selfDisableForbidden: () => new ForbiddenException('You cannot disable your own account.'),
  rolesChanged: () => new ConflictException('Roles changed during the update.'),
  rolesNotFound: () => new BadRequestException('One or more roles do not exist.'),
  lastActiveAdministrator: () =>
    new ConflictException('The last active administrator must be retained.'),
};
