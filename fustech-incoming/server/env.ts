export interface Env {
  // Static website assets (dist/) bound by the Workers [assets] config.
  ASSETS?: Fetcher;

  OAUTH_CLIENT_ID: string;
  OAUTH_ISSUER_BASE: string;
  SESSION_SECRET: string;
  DEV_AUTH_TEST?: string;
  // Email (Resend). RESEND_API_KEY is a secret. EMAIL_FROM is set in wrangler.toml.
  RESEND_API_KEY?: string;
  EMAIL_FROM: string;
  EMAIL_REPLY_TO?: string;
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  // One-time setup token for the first admin. A secret, never stored in the code.
  ADMIN_SETUP_TOKEN?: string;
  // Where admin alerts (such as seller link requests) are sent.
  ADMIN_NOTIFY_EMAIL?: string;
  // Contact page support channels. Exposed publicly (no secrets). Leave unset to use
  // clearly identifiable placeholders until the team provides real values.
  SUPPORT_WHATSAPP?: string;
  SUPPORT_EMAIL?: string;
  // Photo uploads (Cloudinary). The API secret is a secret.
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
}
