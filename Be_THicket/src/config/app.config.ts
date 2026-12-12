import { readIntegerEnv } from '../common/utils/read-integer-env';

export function getAppPort(): number {
  return readIntegerEnv('PORT', { defaultValue: 3000, min: 0, max: 65535 });
}
