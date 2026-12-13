import { Request, Response, NextFunction } from 'express';
import { mappingService } from '../services/mapping.service.js';
import { pricingService } from '../services/pricing.service.js';
import { catalogService } from '../services/catalog.service.js';
import { trendingService } from '../services/trending.service.js';
import {
  createSkuMappingSchema,
  pricingFormulaSchema,
  savePricingRulesSchema,
} from '../validators/catalog.validator.js';
import { prisma } from '../database/client.js';
import { env } from '../config/env.js';

const asString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

const asParamId = (value: string | string[] | undefined): string =>
  typeof value === 'string' ? value : (value?.[0] ?? '');

export class CatalogController {

  async getTrending(req: Request, res: Response, next: NextFunction) {
    try {
      const geo = (asString(req.query.geo) ?? 'US').toUpperCase();
      const data = await trendingService.getTrending(geo);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getStorefrontProducts(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        category,
        tag,
        search,
        minPrice,
        maxPrice,
        brand,
        sortBy,
        page,
        limit,
      } = req.query;

      const data = await catalogService.getStorefrontProducts({
        category: asString(category),
        tag: asString(tag),
        search: asString(search),
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        brand: asString(brand),
        sortBy: (asString(sortBy) as any) || 'featured',
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 12,
      });

      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getStorefrontProductById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = asParamId(req.params.id);
      const product = await catalogService.getStorefrontProductById(id);

      if (!product) {
        return res.status(404).json({ success: false, error: 'Product not found' });
      }

      return res.status(200).json({ success: true, data: product });
    } catch (error) {
      return next(error);
    }
  }

  async getStorefrontMeta(req: Request, res: Response, next: NextFunction) {
    try {
      const meta = await catalogService.getStorefrontMeta();
      return res.status(200).json({ success: true, data: meta });
    } catch (error) {
      return next(error);
    }
  }

  async getMappings(req: Request, res: Response, next: NextFunction) {
    try {
      const { page, limit, search, filter } = req.query;
      const data = await mappingService.listMappings(
        page ? Number(page) : 1,
        limit ? Number(limit) : 50,
        asString(search),
        asString(filter)
      );
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async saveMapping(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = createSkuMappingSchema.parse(req.body);
      const mapping = await mappingService.upsertMapping(validated as any);

      return res.status(200).json({ success: true, message: 'SKU mapping saved successfully', data: mapping });
    } catch (error) {
      return next(error);
    }
  }

  async deleteMapping(req: Request, res: Response, next: NextFunction) {
    try {
      const id = asParamId(req.params.id);
      await prisma.skuMapping.delete({ where: { id } });

      return res.status(200).json({ success: true, message: 'SKU mapping deleted successfully' });
    } catch (error) {
      return next(error);
    }
  }

  async getPricingRules(_req: Request, res: Response, next: NextFunction) {
    try {
      const rows = await prisma.appSetting.findMany();
      const m: Record<string, unknown> = {};
      rows.forEach((s) => { try { m[s.key] = JSON.parse(s.value); } catch { m[s.key] = s.value; } });
      const rawCjKey = (asString(m['cj.apiKey']) ?? env.CJ_API_KEY ?? '').trim();
      const rawZendropKey = (asString(m['zendrop.apiKey']) ?? env.ZENDROP_API_KEY ?? '').trim();
      const mask = (v: string) => (v ? `••••${v.slice(-4)}` : '');

      return res.status(200).json({
        success: true,
        data: {
          globalMultiplier: Number(m['pricing.globalMultiplier']) || 2.5,
          shippingBuffer: Number(m['pricing.shippingBuffer']) || 3.0,
          charmPricingEnabled: m['pricing.charmPricingEnabled'] !== undefined ? Boolean(m['pricing.charmPricingEnabled']) : true,
          charmCents: Number(m['pricing.charmCents']) || 0.99,
          minMarginPercent: Number(m['pricing.minMarginPercent']) || 40.0,
          holdDurationMinutes: Number(m['orders.holdDurationMinutes']) || 360,
          autoDispatchEnabled: m['orders.autoDispatchEnabled'] !== undefined ? Boolean(m['orders.autoDispatchEnabled']) : true,
          maxAutoFulfillAmount: Number(m['orders.maxAutoFulfillAmount']) || 300.0,
          lowBalanceThreshold: Number(m['billing.lowBalanceThreshold']) || 100.0,
          currencySymbol: asString(m['system.currencySymbol']) ?? '$',
          cjApiKeyConfigured: Boolean(rawCjKey),
          cjApiKeyMasked: mask(rawCjKey),
          cjEmail: asString(m['cj.email']) ?? env.CJ_API_EMAIL ?? '',
          zendropKeyConfigured: Boolean(rawZendropKey),
          zendropKeyMasked: mask(rawZendropKey),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async savePricingRules(req: Request, res: Response, next: NextFunction) {
    try {
      const v = savePricingRulesSchema.parse(req.body);
      const entries: Record<string, any> = {
        'pricing.globalMultiplier': v.globalMultiplier, 'pricing.shippingBuffer': v.shippingBuffer,
        'pricing.charmPricingEnabled': v.charmPricingEnabled, 'pricing.charmCents': v.charmCents ?? 0.99,
        'pricing.minMarginPercent': v.minMarginPercent, 'orders.holdDurationMinutes': v.holdDurationMinutes ?? 360,
        'orders.autoDispatchEnabled': v.autoDispatchEnabled ?? true, 'orders.maxAutoFulfillAmount': v.maxAutoFulfillAmount ?? 300.0,
        'billing.lowBalanceThreshold': v.lowBalanceThreshold ?? 100.0, 'system.currencySymbol': v.currencySymbol ?? '$',
        ...(v.cjApiKey?.trim() ? { 'cj.apiKey': v.cjApiKey.trim() } : {}),
        ...(v.cjEmail !== undefined ? { 'cj.email': v.cjEmail.trim() } : {}),
        ...(v.zendropKey?.trim() ? { 'zendrop.apiKey': v.zendropKey.trim() } : {}),
      };
      await Promise.all(
        Object.entries(entries)
          .filter(([, val]) => val !== undefined)
          .map(([key, val]) =>
            prisma.appSetting.upsert({
              where: { key },
              update: { value: JSON.stringify(val) },
              create: { key, value: JSON.stringify(val) },
            })
          )
      );
      pricingService.setGlobalRules(v.globalMultiplier, v.shippingBuffer, v.charmPricingEnabled, v.charmCents ?? 0.99);
      let updatedCount = 0;
      if (v.applyToExistingMappings) {
        updatedCount = await pricingService.applyGlobalPricing(v.globalMultiplier, v.shippingBuffer, v.charmPricingEnabled, v.charmCents ?? 0.99);
      }
      return res.status(200).json({
        success: true,
        message: v.applyToExistingMappings ? `Pricing rules saved and applied to ${updatedCount} products.` : 'Settings saved successfully.',
        updatedCount,
        data: v,
      });
    } catch (error) {
      return next(error);
    }
  }

  calculatePricePreview(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = pricingFormulaSchema.parse(req.body);
      const result = pricingService.calculateSellingPrice({
        baseCost: validated.baseCost,
        shippingCost: validated.shippingCost,
        multiplier: validated.multiplier,
        buffer: validated.buffer,
        charmPricing: validated.charmPricing,
      });

      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }
}

export const catalogController = new CatalogController();
