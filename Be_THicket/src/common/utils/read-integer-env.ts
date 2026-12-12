import { ConfigurationExceptions } from '../exceptions/configuration.exceptions';

interface IntegerEnvOptions {
  defaultValue: number;
  min: number;
  max?: number;
}

export function readIntegerEnv(name: string, options: IntegerEnvOptions): number {
  const { defaultValue, min, max = Number.MAX_SAFE_INTEGER } = options;
  const raw = process.env[name] ?? String(defaultValue);
  const value = Number(raw);

  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < min || value > max) {
    throw ConfigurationExceptions.invalidInteger(name, min, max);
  }

  return value;
}
