import { z } from 'zod';

const clientEnvSchema = z.object({
  VITE_API_BASE_URL: z.string().url().default('http://localhost:4001'),
  VITE_APP_NAME: z.string().default('Retailer Dropshipping Admin'),
  VITE_GOOGLE_CLIENT_ID: z.string().default(''),
  VITE_STRIPE_PUBLISHABLE_KEY: z.string().default(''),
  VITE_APP_MODE: z.enum(['storefront', 'admin', 'all']).default('all'),
  /** Where shoppers reach the store; the admin app links there when it runs on its own address. */
  VITE_STOREFRONT_URL: z.string().url().default('http://localhost:5173'),
});

export const env = clientEnvSchema.parse({
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4001',
  VITE_APP_NAME: import.meta.env.VITE_APP_NAME || 'Retailer Dropshipping Admin',
  VITE_GOOGLE_CLIENT_ID: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
  VITE_STRIPE_PUBLISHABLE_KEY: import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || '',
  VITE_APP_MODE: import.meta.env.VITE_APP_MODE || 'all',
  VITE_STOREFRONT_URL: import.meta.env.VITE_STOREFRONT_URL || 'http://localhost:5173',
});

/** A store page's address: relative when admin and store are one app, absolute otherwise. */
export function storefrontHref(path: string): string {
  return env.VITE_APP_MODE === 'admin' ? `${env.VITE_STOREFRONT_URL.replace(/\/$/, '')}${path}` : path;
}
