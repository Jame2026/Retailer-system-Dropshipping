import { z } from 'zod';

const clientEnvSchema = z.object({
  VITE_API_BASE_URL: z.string().url().default('http://localhost:4001'),
  VITE_APP_NAME: z.string().default('Retailer Dropshipping Admin'),
  VITE_GOOGLE_CLIENT_ID: z.string().default(''),
  VITE_STRIPE_PUBLISHABLE_KEY: z.string().default(''),
  VITE_APP_MODE: z.enum(['storefront', 'admin', 'all']).default('all'),
});

export const env = clientEnvSchema.parse({
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4001',
  VITE_APP_NAME: import.meta.env.VITE_APP_NAME || 'Retailer Dropshipping Admin',
  VITE_GOOGLE_CLIENT_ID: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
  VITE_STRIPE_PUBLISHABLE_KEY: import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || '',
  VITE_APP_MODE: import.meta.env.VITE_APP_MODE || 'all',
});
