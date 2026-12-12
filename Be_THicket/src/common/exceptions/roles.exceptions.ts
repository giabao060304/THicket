import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

export const RoleExceptions = {
  systemRoleCannotBeRenamed: () => new ConflictException('System roles cannot be renamed.'),
  systemRoleCannotBeDeleted: () => new ConflictException('System roles cannot be deleted.'),
  adminPermissionsRequired: () =>
    new ConflictException('The ADMIN role must retain account and role administration permissions.'),
  roleNotFound: () => new NotFoundException('Role not found.'),
  canonicalRoleCodeRequired: () =>
    new BadRequestException('Use the canonical code for a system role.'),
  duplicateRoleCode: () => new ConflictException('Role code already exists.'),
  assignedRoleCannotBeDeleted: () =>
    new ConflictException('Role is assigned and cannot be deleted.'),
  permissionsChanged: () =>
    new ConflictException('Permissions changed during the update. Retry with the current permissions.'),
  permissionsNotFound: () => new BadRequestException('One or more permissions do not exist.'),
  permissionGrantForbidden: () =>
    new ForbiddenException('You can only grant permissions you already hold.'),
};
