import { ConfigurationExceptions } from '../common/exceptions/configuration.exceptions';

export function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  const folder = process.env.CLOUDINARY_FOLDER?.trim() || 'thicket';

  if (!cloudName && !apiKey && !apiSecret) return undefined;
  if (!cloudName || !/^[a-zA-Z0-9_-]+$/.test(cloudName) || !apiKey || !apiSecret ||
      !/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(folder)) {
    throw ConfigurationExceptions.invalidCloudinarySettings();
  }
  return { cloudName, apiKey, apiSecret, folder };
}
