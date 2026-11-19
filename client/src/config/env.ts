import { z } from 'zod';
const clientEnvSchema = z.object({
  VITE_API_BASE_URL: z.string().url().default('http://localhost:4000'),
  VITE_APP_NAME: z.string().default('Retailer Dropshipping Admin'),
  VITE_GOOGLE_CLIENT_ID: z.string().default('')
});
export const env = clientEnvSchema.parse({
  VITE_API_BASE_URL: __VITE_API_BASE_URL__ || 'http://localhost:4000',
  VITE_APP_NAME: __VITE_APP_NAME__ || 'Retailer Dropshipping Admin',
  VITE_GOOGLE_CLIENT_ID: __VITE_GOOGLE_CLIENT_ID__ || ''
});
