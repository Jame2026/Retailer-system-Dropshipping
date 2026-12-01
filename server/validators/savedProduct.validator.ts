import { z } from 'zod';

export const saveProductSchema = z.object({
  id: z.string().min(1).max(191),
  sku: z.string().min(1).max(191),
  title: z.string().min(1).max(500),
  price: z.coerce.number().min(0),
  originalPrice: z.coerce.number().min(0).optional().nullable(),
  image: z.string().min(1).max(1000),
  category: z.string().max(200).optional().nullable(),
  tag: z.string().max(100).optional().nullable(),
  rating: z.coerce.number().min(0).max(5).optional().nullable(),
});

export const syncSavedProductsSchema = z.object({
  items: z.array(saveProductSchema).max(50),
});

export type SaveProductInput = z.infer<typeof saveProductSchema>;
