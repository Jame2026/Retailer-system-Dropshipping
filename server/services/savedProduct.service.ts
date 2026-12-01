import { prisma } from '../database/client.js';
import { SaveProductInput } from '../validators/savedProduct.validator.js';

function toClientItem(row: {
  productId: string;
  sku: string;
  title: string;
  price: number;
  originalPrice: number | null;
  image: string;
  category: string | null;
  tag: string | null;
  rating: number | null;
}) {
  return {
    id: row.productId,
    sku: row.sku,
    title: row.title,
    price: row.price,
    originalPrice: row.originalPrice ?? undefined,
    image: row.image,
    category: row.category || 'General',
    tag: row.tag ?? undefined,
    rating: row.rating ?? undefined,
  };
}

export class SavedProductService {
  async listForUser(userId: string) {
    const rows = await prisma.savedProduct.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map(toClientItem);
  }

  async saveForUser(userId: string, input: SaveProductInput) {
    const row = await prisma.savedProduct.upsert({
      where: {
        userId_productId: { userId, productId: input.id },
      },
      update: {
        sku: input.sku,
        title: input.title,
        price: input.price,
        originalPrice: input.originalPrice ?? null,
        image: input.image,
        category: input.category ?? null,
        tag: input.tag ?? null,
        rating: input.rating ?? null,
      },
      create: {
        userId,
        productId: input.id,
        sku: input.sku,
        title: input.title,
        price: input.price,
        originalPrice: input.originalPrice ?? null,
        image: input.image,
        category: input.category ?? null,
        tag: input.tag ?? null,
        rating: input.rating ?? null,
      },
    });
    return toClientItem(row);
  }

  async syncForUser(userId: string, items: SaveProductInput[]) {
    for (const item of items) {
      await this.saveForUser(userId, item);
    }
    return this.listForUser(userId);
  }

  async removeForUser(userId: string, idOrSku: string) {
    await prisma.savedProduct.deleteMany({
      where: {
        userId,
        OR: [{ productId: idOrSku }, { sku: idOrSku }],
      },
    });
  }

  async clearForUser(userId: string) {
    await prisma.savedProduct.deleteMany({ where: { userId } });
  }
}

export const savedProductService = new SavedProductService();
