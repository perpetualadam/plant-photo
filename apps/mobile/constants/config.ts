/** BFF base URL (no trailing slash). Override in .env with EXPO_PUBLIC_BFF_URL */
export const BFF_BASE_URL =
  process.env.EXPO_PUBLIC_BFF_URL?.replace(/\/$/, '') ?? 'http://127.0.0.1:3000';
