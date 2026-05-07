require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const rounds = Number(process.env.BCRYPT_ROUNDS || 12);
  const adminHash = await bcrypt.hash('admin123', rounds);
  const accountsHash = await bcrypt.hash('accounts123', rounds);

  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: { username: 'admin', passwordHash: adminHash, displayName: 'System Admin', role: 'Admin' },
  });
  await prisma.user.upsert({
    where: { username: 'accounts' },
    update: {},
    create: { username: 'accounts', passwordHash: accountsHash, displayName: 'Accounts User', role: 'Accounts' },
  });

  const drs = await prisma.product.upsert({
    where: { code: 'DRS-001' },
    update: {},
    create: {
      code: 'DRS-001', name: 'فستان كتان', category: 'فساتين', color: 'أسود', size: 'L', location: 'المحل', currentQty: 18, salePrice: 450, discountPct: 10,
      costComponents: { create: [
        { component: 'قماش كتان أسود', usageQty: 2.5, unit: 'متر', unitCost: 40 },
        { component: 'زراير ذهبي', usageQty: 6, unit: 'قطعة', unitCost: 1.25 },
        { component: 'مصنعية وخياطة', usageQty: 1, unit: 'قطعة', unitCost: 55 },
        { component: 'تغليف', usageQty: 1, unit: 'قطعة', unitCost: 8 },
      ]},
      stockMoves: { create: { movementType: 'رصيد افتتاحي', inQty: 20, outQty: 0, balanceAfter: 20, location: 'المحل', source: 'Seed', createdById: admin.id } },
    },
  });

  const aby = await prisma.product.upsert({
    where: { code: 'ABY-001' },
    update: {},
    create: {
      code: 'ABY-001', name: 'عباية مطرزة', category: 'عبايات', color: 'بيج', size: 'M', location: 'التجمع الخامس', currentQty: 9, salePrice: 650, discountPct: 5,
      costComponents: { create: [
        { component: 'قماش كتان أسود', usageQty: 3.2, unit: 'متر', unitCost: 40 },
        { component: 'سوستة 30 سم', usageQty: 1, unit: 'قطعة', unitCost: 3 },
        { component: 'تطريز يدوي', usageQty: 1, unit: 'خدمة', unitCost: 35 },
        { component: 'مصنعية وخياطة', usageQty: 1, unit: 'قطعة', unitCost: 85 },
      ]},
      stockMoves: { create: { movementType: 'رصيد افتتاحي', inQty: 11, outQty: 0, balanceAfter: 11, location: 'التجمع الخامس', source: 'Seed', createdById: admin.id } },
    },
  });

  const bls = await prisma.product.upsert({
    where: { code: 'BLS-001' },
    update: {},
    create: {
      code: 'BLS-001', name: 'بلوزة كاجوال', category: 'بلوزات', color: 'أبيض', size: 'XL', location: 'أكتوبر', currentQty: 25, salePrice: 280, discountPct: 0,
      costComponents: { create: [
        { component: 'قماش خفيف', usageQty: 1.6, unit: 'متر', unitCost: 35 },
        { component: 'زراير أبيض', usageQty: 4, unit: 'قطعة', unitCost: 1 },
        { component: 'مصنعية وخياطة', usageQty: 1, unit: 'قطعة', unitCost: 45 },
      ]},
      stockMoves: { create: { movementType: 'رصيد افتتاحي', inQty: 25, outQty: 0, balanceAfter: 25, location: 'أكتوبر', source: 'Seed', createdById: admin.id } },
    },
  });

  const supplier = await prisma.supplier.upsert({ where: { name: 'مورد أحمد' }, update: {}, create: { name: 'مورد أحمد' } });
  const material = await prisma.rawMaterial.upsert({
    where: { name_type_unit: { name: 'قماش كتان أسود', type: 'أقمشة', unit: 'متر' } },
    update: {},
    create: { name: 'قماش كتان أسود', type: 'أقمشة', unit: 'متر', currentQty: 100, avgUnitCost: 40 },
  });
  const existingPurchase = await prisma.materialPurchase.findFirst({ where: { materialId: material.id, supplierId: supplier.id } });
  if (!existingPurchase) {
    await prisma.materialPurchase.create({ data: { date: new Date('2026-05-01'), materialId: material.id, supplierId: supplier.id, qty: 100, unitCost: 40, totalAmount: 4000, paidAmount: 2500, linkedProductId: drs.id } });
  }

  const existingSales = await prisma.sale.count();
  if (existingSales === 0) {
    const samples = [
      { date: '2026-01-12', productId: drs.id, customerName: 'عميلة نقدي', channel: 'المحل', qty: 2, unitPrice: 450, discountPct: 10, collectedAmount: 810, paymentMethod: 'كاش' },
      { date: '2026-02-18', productId: aby.id, customerName: 'طلب موقع #1021', channel: 'الموقع', qty: 1, unitPrice: 650, discountPct: 5, collectedAmount: 300, paymentMethod: 'تحويل' },
      { date: '2026-03-07', productId: bls.id, customerName: 'طلب موقع #1040', channel: 'الموقع', qty: 4, unitPrice: 280, discountPct: 0, collectedAmount: 1120, paymentMethod: 'مدى' },
    ];
    for (const s of samples) {
      const totalAmount = s.qty * s.unitPrice * (1 - s.discountPct / 100);
      await prisma.sale.create({ data: { ...s, date: new Date(s.date), totalAmount } });
    }
  }

  console.log('Seed complete. Demo users: admin/admin123 and accounts/accounts123');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => prisma.$disconnect());
