export const ConfigurationExceptions = {
  invalidJwtSecret: () => new Error('JWT_SECRET must contain at least 32 bytes.'),
  invalidSmtpSettings: () =>
    new Error('Configure SMTP_URL and MAIL_FROM together with a valid SMTP URL.'),
  invalidFrontendUrl: () => new Error('THICKET_FRONTEND_URL must be a valid HTTP or HTTPS origin.'),
  invalidCloudinarySettings: () => new Error('Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET together, with a valid CLOUDINARY_FOLDER.'),
  invalidDatabaseUrl: () => new Error('DATABASE_URL must be a valid PostgreSQL URL.'),
  invalidDatabaseTarget: () =>
    new Error('DATABASE_URL must specify a PostgreSQL host and database.'),
  invalidInteger: (name: string, min: number, max: number) =>
    new Error(`${name} must be an integer between ${min} and ${max}.`),
};
