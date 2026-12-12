import { resolve } from 'node:path';
import { loadEnvFile } from 'node:process';

export function loadEnvironment(): void {
  try {
    loadEnvFile(resolve(__dirname, '..', '..', '.env'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error;
    }
  }
}
