import { Injectable } from '@nestjs/common';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import type { Prisma } from '../../../generated/prisma/client';
import { SettingsRepository } from '../repositories/settings.repository';
import { settingDefinitions } from '../setting-definitions';
import { SettingExceptions } from '../../../common/exceptions/settings.exceptions';

@Injectable()
export class SettingsService {
  constructor(private readonly settings: SettingsRepository) {}

  async list(limit: number, cursor?: string) {
    return toCursorPage(await this.settings.list(limit, cursor), limit);
  }

  async get(key: string) {
    if (!settingDefinitions.has(key)) throw SettingExceptions.settingNotFound();
    const setting = await this.settings.findByKey(key);
    if (!setting) throw SettingExceptions.settingNotFound();
    return setting;
  }

  save(key: string, value: Prisma.JsonValue, actorId: string) {
    const definition = settingDefinitions.get(key);
    if (!definition || !definition.validate(value)) {
      throw SettingExceptions.invalidSetting();
    }
    if (Buffer.byteLength(JSON.stringify(value), 'utf8') > 16 * 1024) {
      throw SettingExceptions.settingValueTooLarge();
    }
    return this.settings.save(key, value, actorId);
  }

  restoreDefault(key: string, actorId: string) {
    const value = settingDefinitions.get(key)?.defaultValue;
    if (value === undefined) throw SettingExceptions.noDefaultSetting();
    return this.settings.save(key, value, actorId, 'SETTING_DEFAULT_RESTORED');
  }

  async remove(key: string, actorId: string): Promise<void> {
    try {
      await this.settings.remove(key, actorId);
    } catch (error) {
      if (isPrismaError(error, 'P2025')) throw SettingExceptions.settingNotFound();
      throw error;
    }
  }
}
