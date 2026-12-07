import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

function ensureDatabaseUrl() {
  if ((process.env.DATABASE_URL || '').trim()) return;
  const user = encodeURIComponent(process.env.DB_USER || 'postgres');
  const pass = process.env.DB_PASSWORD ? `:${encodeURIComponent(process.env.DB_PASSWORD)}` : '';
  const host = process.env.DB_HOST || 'localhost';
  const port = process.env.DB_PORT || '5432';
  const name = process.env.DB_NAME || 'retailer_dropshipping';
  process.env.DATABASE_URL = `postgresql://${user}${pass}@${host}:${port}/${name}?schema=public`;
  if (!process.env.DIRECT_URL) process.env.DIRECT_URL = process.env.DATABASE_URL;
}

ensureDatabaseUrl();

import { PrismaClient, SupplierType, OrderStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  const defaultAdminPass = bcrypt.hashSync('admin123', 10);
  const operatorPassHash = bcrypt.hashSync('operator123', 10);
  const supportPassHash = bcrypt.hashSync('support123', 10);

  const primaryAdmin = await (prisma as any).adminUser.upsert({
    where: { email: 'battambangprogrammer@gmail.com' },
    update: { passwordHash: defaultAdminPass, role: 'superadmin', isActive: true },
    create: {
      email: 'battambangprogrammer@gmail.com',
      passwordHash: defaultAdminPass,
      name: 'James Admin',
      role: 'superadmin',
      isActive: true,
    },
  });

  const superAdmin = await (prisma as any).adminUser.upsert({
    where: { email: 'admin@retailer-system.com' },
    update: { passwordHash: defaultAdminPass, role: 'superadmin', isActive: true },
    create: {
      email: 'admin@retailer-system.com',
      passwordHash: defaultAdminPass,
      name: 'Lead Superadmin',
      role: 'superadmin',
      isActive: true,
    },
  });

  const operatorUser = await (prisma as any).adminUser.upsert({
    where: { email: 'operator@retailer-system.com' },
    update: { passwordHash: operatorPassHash, role: 'operator', isActive: true },
    create: {
      email: 'operator@retailer-system.com',
      passwordHash: operatorPassHash,
      name: 'Fulfillment Operator',
      role: 'operator',
      isActive: true,
    },
  });

  const supportUser = await (prisma as any).adminUser.upsert({
    where: { email: 'support@retailer-system.com' },
    update: { passwordHash: supportPassHash, role: 'support', isActive: true },
    create: {
      email: 'support@retailer-system.com',
      passwordHash: supportPassHash,
      name: 'Support Specialist',
      role: 'support',
      isActive: true,
    },
  });

  console.log(`- Seeded Primary Superadmin in Supabase: ${primaryAdmin.email} (Role: ${primaryAdmin.role})`);
  console.log(`- Seeded Other Admins in Supabase: ${superAdmin.email}, ${operatorUser.email}, ${supportUser.email}`);

  const mapping1 = await prisma.skuMapping.upsert({
    where: { storeSku: 'RET-WATCH-001-SLV' },
    update: {},
    create: {
      storeSku: 'RET-WATCH-001-SLV',
      productName: 'Minimalist Stainless Steel Watch - Silver',
      primarySupplier: SupplierType.CJ,
      primarySupplierSku: 'CJ-WATCH-SLV-9921',
      primarySupplierPid: 'CJ-P-100234',
      primarySupplierVid: 'CJ-V-9921',
      primaryCostPrice: 12.5,
      primaryShippingCost: 4.2,
      backupSupplier: SupplierType.ZENDROP,
      backupSupplierSku: 'ZD-WATCH-SLV-01',
      backupSupplierPid: 'ZD-P-8821',
      backupSupplierVid: 'ZD-V-01',
      backupCostPrice: 13.8,
      backupShippingCost: 4.5,
      markupMultiplier: 2.5,
      shippingBufferUsd: 3.0,
      calculatedSellingPrice: 44.75,
      isActive: true,
    },
  });

  const mapping2 = await prisma.skuMapping.upsert({
    where: { storeSku: 'RET-BAG-002-BLK' },
    update: {},
    create: {
      storeSku: 'RET-BAG-002-BLK',
      productName: 'Waterproof Travel Crossbody Bag - Black',
      primarySupplier: SupplierType.CJ,
      primarySupplierSku: 'CJ-BAG-BLK-4412',
      primarySupplierPid: 'CJ-P-55412',
      primarySupplierVid: 'CJ-V-4412',
      primaryCostPrice: 8.0,
      primaryShippingCost: 3.5,
      backupSupplier: SupplierType.ZENDROP,
      backupSupplierSku: 'ZD-BAG-BLK-02',
      backupCostPrice: 9.0,
      backupShippingCost: 3.8,
      markupMultiplier: 2.5,
      shippingBufferUsd: 3.0,
      calculatedSellingPrice: 31.75,
      isActive: true,
    },
  });

  const sampleOrder = await prisma.order.upsert({
    where: { externalOrderId: 'sample-order-9900112233' },
    update: {},
    create: {
      externalOrderId: 'sample-order-9900112233',
      orderNumber: '#1001',
      orderCreatedAt: new Date(),
      customerEmail: 'customer@example.com',
      customerPhone: '+1 555-0199',
      shippingName: 'John Doe',
      shippingAddress1: '742 Evergreen Terrace',
      shippingAddress2: 'Apt 4B',
      shippingCity: 'Springfield',
      shippingProvince: 'Oregon',
      shippingProvinceCode: 'OR',
      shippingZip: '97477',
      shippingCountry: 'United States',
      shippingCountryCode: 'US',
      currency: 'USD',
      totalPrice: 76.5,
      subtotalPrice: 76.5,
      totalShipping: 0.0,
      totalTax: 0.0,
      financialStatus: 'paid',
      status: OrderStatus.PENDING_HOLD,
      holdExpiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000),
      items: {
        create: [
          {
            externalLineItemId: 'sample-line-item-101',
            externalProductId: 'sample-product-501',
            externalVariantId: 'sample-variant-601',
            title: 'Minimalist Stainless Steel Watch - Silver',
            storeSku: 'RET-WATCH-001-SLV',
            quantity: 1,
            price: 44.75,
            skuMappingId: mapping1.id,
          },
          {
            externalLineItemId: 'sample-line-item-102',
            externalProductId: 'sample-product-502',
            externalVariantId: 'sample-variant-602',
            title: 'Waterproof Travel Crossbody Bag - Black',
            storeSku: 'RET-BAG-002-BLK',
            quantity: 1,
            price: 31.75,
            skuMappingId: mapping2.id,
          },
        ],
      },
    },
  });

  console.log('✅ Seeding complete!');
  console.log(`- Created/Verified SKU Mappings: ${mapping1.storeSku}, ${mapping2.storeSku}`);
  console.log(`- Created/Verified Sample Order: ${sampleOrder.orderNumber}`);
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
