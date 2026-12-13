import { prisma } from '../database/client.js';

export interface CreateCouponInput {
  [key: string]: any;
}

export interface UpdateCouponInput {
  [key: string]: any;
}

export class CouponService {
  async getAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      prisma.coupon.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.coupon.count(),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  getById(id: string) {
    return prisma.coupon.findUnique({ where: { id } });
  }

  create(data: CreateCouponInput) {
    return prisma.coupon.create({ data });
  }

  update(id: string, data: UpdateCouponInput) {
    return prisma.coupon.update({
      where: { id },
      data,
    });
  }

  delete(id: string) {
    return prisma.coupon.delete({ where: { id } });
  }
}

export const couponService = new CouponService();
