import { BadRequestException, NotFoundException } from '@nestjs/common';

export const SettingExceptions = {
  settingNotFound: () => new NotFoundException('Setting not found.'),
  invalidSetting: () => new BadRequestException('Unknown setting key or invalid value.'),
  settingValueTooLarge: () => new BadRequestException('Setting value must be at most 16 KiB.'),
  noDefaultSetting: () => new BadRequestException('No default is defined for this setting.'),
};
