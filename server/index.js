require('dotenv').config();

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const app = express();
const PORT = process.env.PORT || 10000;
const NODE_ENV = process.env.NODE_ENV || 'development';
const isProd = NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET;

if (isProd && !JWT_SECRET) {
  throw new Error('JWT_SECRET is required in production. Add it in Render Environment Variables.');
}

const jwtSecret = JWT_SECRET || 'local-dev-secret-change-me';
const cookieName = 'honeydew_session';

app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
app.use(morgan(isProd ? 'combined' : 'dev'));
app.use(express.json({ limit: '500kb' }));
app.use(cookieParser());
app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || (isProd ? undefined : 'http://localhost:5173'),
  credentials: true,
}));

const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again later.' },
});

function dec(n) {
  return Number(n || 0);
}

function makeToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, username: user.username }, jwtSecret, { expiresIn: '8h' });
}

function setSessionCookie(res, token) {
  res.cookie(cookieName, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: 8 * 60 * 60 * 1000,
  });
}

async function audit(userId, action, tableName, recordId, oldValue, newValue) {
  try {
    await prisma.auditLog.create({ data: { userId, action, tableName, recordId, oldValue, newValue } });
  } catch (e) {
    console.error('audit failed', e.message);
  }
}

async function auth(req, res, next) {
  try {
    const raw = req.cookies[cookieName] || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!raw) return res.status(401).json({ error: 'Unauthorized' });
    const payload = jwt.verify(raw, jwtSecret);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) return res.status(401).json({ error: 'Unauthorized' });
    req.user = user;
    next();
  } catch (_) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
}

function adminOnly(req, res, next) {
  if (req.user.role !== 'Admin') return res.status(403).json({ error: 'Admin only' });
  next();
}

const loginSchema = z.object({ username: z.string().min(1).max(80), password: z.string().min(1).max(200) });
const passwordSchema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(6).max(200), displayName: z.string().min(1).max(120).optional() });
const userSchema = z.object({ username: z.string().min(2).max(80), password: z.string().min(6).max(200).optional(), displayName: z.string().min(1).max(120), role: z.enum(['Admin', 'Accounts']), isActive: z.boolean().optional() });
const productSchema = z.object({
  code: z.string().min(1).max(40), name: z.string().min(1).max(160), category: z.string().optional().nullable(), color: z.string().optional().nullable(), size: z.string().optional().nullable(),
  location: z.string().min(1), currentQty: z.coerce.number().min(0), salePrice: z.coerce.number().min(0), discountPct: z.coerce.number().min(0).max(100),
  costComponents: z.array(z.object({ id: z.string().optional(), component: z.string().min(1), usageQty: z.coerce.number().min(0), unit: z.string().min(1), unitCost: z.coerce.number().min(0) })).optional(),
});
const purchaseSchema = z.object({
  date: z.coerce.date(), materialName: z.string().min(1), materialType: z.string().min(1), unit: z.string().min(1), supplierName: z.string().min(1),
  qty: z.coerce.number().positive(), unitCost: z.coerce.number().min(0), paidAmount: z.coerce.number().min(0), linkedProductId: z.string().optional().nullable(),
});
const saleSchema = z.object({
  date: z.coerce.date(), productId: z.string().min(1), customerName: z.string().optional().nullable(), channel: z.string().min(1), qty: z.coerce.number().positive(), unitPrice: z.coerce.number().min(0), discountPct: z.coerce.number().min(0).max(100), collectedAmount: z.coerce.number().min(0), paymentMethod: z.string().optional().nullable(),
});

app.get('/healthz', (req, res) => res.json({ ok: true }));

app.post('/api/auth/login', loginLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid data' });
  const { username, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user || !user.isActive) return res.status(401).json({ error: 'Invalid username or password' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid username or password' });
  const token = makeToken(user);
  setSessionCookie(res, token);
  await audit(user.id, 'LOGIN', 'User', user.id, null, { username: user.username });
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/logout', auth, async (req, res) => {
  await audit(req.user.id, 'LOGOUT', 'User', req.user.id, null, null);
  res.clearCookie(cookieName);
  res.json({ ok: true });
});

app.get('/api/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

function publicUser(u) {
  return { id: u.id, username: u.username, displayName: u.displayName, role: u.role, isActive: u.isActive };
}

app.get('/api/users', auth, adminOnly, async (req, res) => {
  const users = await prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
  res.json(users.map(publicUser));
});

app.post('/api/users', auth, adminOnly, async (req, res) => {
  const parsed = userSchema.required({ password: true }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid user data' });
  const { password, ...data } = parsed.data;
  const passwordHash = await bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS || 12));
  const user = await prisma.user.create({ data: { ...data, passwordHash } });
  await audit(req.user.id, 'CREATE', 'User', user.id, null, publicUser(user));
  res.status(201).json(publicUser(user));
});

app.put('/api/users/:id', auth, adminOnly, async (req, res) => {
  const parsed = userSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid user data' });
  const old = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!old) return res.status(404).json({ error: 'User not found' });
  const { password, ...data } = parsed.data;
  const patch = { ...data };
  if (password) patch.passwordHash = await bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS || 12));
  const updated = await prisma.user.update({ where: { id: req.params.id }, data: patch });
  await audit(req.user.id, 'UPDATE', 'User', updated.id, publicUser(old), publicUser(updated));
  res.json(publicUser(updated));
});

app.put('/api/users/me/password', auth, async (req, res) => {
  const parsed = passwordSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid data' });
  const ok = await bcrypt.compare(parsed.data.currentPassword, req.user.passwordHash);
  if (!ok) return res.status(400).json({ error: 'Current password is incorrect' });
  const passwordHash = await bcrypt.hash(parsed.data.newPassword, Number(process.env.BCRYPT_ROUNDS || 12));
  const updated = await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash, displayName: parsed.data.displayName || req.user.displayName } });
  await audit(req.user.id, 'PASSWORD_CHANGE', 'User', updated.id, null, { self: true });
  res.json(publicUser(updated));
});

app.get('/api/dashboard', auth, async (req, res) => {
  const [products, materials, purchases, sales] = await Promise.all([
    prisma.product.findMany({ include: { costComponents: true } }),
    prisma.rawMaterial.findMany(),
    prisma.materialPurchase.findMany(),
    prisma.sale.findMany(),
  ]);
  const storeSales = sales.filter(s => s.channel === 'المحل').reduce((a, s) => a + dec(s.totalAmount), 0);
  const onlineSales = sales.filter(s => s.channel === 'الموقع').reduce((a, s) => a + dec(s.totalAmount), 0);
  const collections = sales.reduce((a, s) => a + dec(s.collectedAmount), 0);
  const customerDue = sales.reduce((a, s) => a + dec(s.totalAmount) - dec(s.collectedAmount), 0);
  const supplierTotal = purchases.reduce((a, p) => a + dec(p.totalAmount), 0);
  const supplierPaid = purchases.reduce((a, p) => a + dec(p.paidAmount), 0);
  const stockValue = products.reduce((a, p) => a + dec(p.currentQty) * productUnitCost(p), 0);
  const grossProfit = sales.reduce((a, s) => {
    const p = products.find(x => x.id === s.productId);
    return a + dec(s.totalAmount) - dec(s.qty) * (p ? productUnitCost(p) : 0);
  }, 0);
  const monthly = Array.from({ length: 12 }, (_, i) => {
    const month = String(i + 1).padStart(2, '0');
    const rows = sales.filter(s => s.date.toISOString().slice(5, 7) === month);
    return {
      month,
      store: rows.filter(s => s.channel === 'المحل').reduce((a, s) => a + dec(s.totalAmount), 0),
      online: rows.filter(s => s.channel === 'الموقع').reduce((a, s) => a + dec(s.totalAmount), 0),
      collected: rows.reduce((a, s) => a + dec(s.collectedAmount), 0),
    };
  });
  res.json({ storeSales, onlineSales, collections, customerDue, supplierDue: supplierTotal - supplierPaid, cash: collections - supplierPaid, stockValue, grossProfit, monthly, materialsCount: materials.length, productsCount: products.length });
});

function productUnitCost(product) {
  return (product.costComponents || []).reduce((a, c) => a + dec(c.usageQty) * dec(c.unitCost), 0);
}

function productDto(p) {
  return {
    ...p,
    currentQty: dec(p.currentQty),
    salePrice: dec(p.salePrice),
    discountPct: dec(p.discountPct),
    unitCost: productUnitCost(p),
    costComponents: (p.costComponents || []).map(c => ({ ...c, usageQty: dec(c.usageQty), unitCost: dec(c.unitCost) })),
  };
}

app.get('/api/products', auth, async (req, res) => {
  const products = await prisma.product.findMany({ include: { costComponents: true }, orderBy: { createdAt: 'desc' } });
  res.json(products.map(productDto));
});

app.post('/api/products', auth, async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid product data' });
  const { costComponents = [], ...data } = parsed.data;
  const product = await prisma.product.create({
    data: {
      ...data,
      costComponents: { create: costComponents.map(c => ({ component: c.component, usageQty: c.usageQty, unit: c.unit, unitCost: c.unitCost })) },
      stockMoves: { create: { movementType: 'رصيد افتتاحي', inQty: data.currentQty, outQty: 0, balanceAfter: data.currentQty, location: data.location, source: 'Product Create', createdById: req.user.id } },
    },
    include: { costComponents: true },
  });
  await audit(req.user.id, 'CREATE', 'Product', product.id, null, productDto(product));
  res.status(201).json(productDto(product));
});

app.put('/api/products/:id', auth, async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid product data' });
  const old = await prisma.product.findUnique({ where: { id: req.params.id }, include: { costComponents: true } });
  if (!old) return res.status(404).json({ error: 'Product not found' });
  const { costComponents = [], ...data } = parsed.data;
  const product = await prisma.$transaction(async (tx) => {
    await tx.productCostComponent.deleteMany({ where: { productId: req.params.id } });
    return tx.product.update({
      where: { id: req.params.id },
      data: { ...data, costComponents: { create: costComponents.map(c => ({ component: c.component, usageQty: c.usageQty, unit: c.unit, unitCost: c.unitCost })) } },
      include: { costComponents: true },
    });
  });
  await audit(req.user.id, 'UPDATE', 'Product', product.id, productDto(old), productDto(product));
  res.json(productDto(product));
});

app.get('/api/material-purchases', auth, async (req, res) => {
  const purchases = await prisma.materialPurchase.findMany({ include: { material: true, supplier: true, linkedProduct: true }, orderBy: { date: 'desc' } });
  res.json(purchases.map(p => ({
    id: p.id,
    date: p.date.toISOString().slice(0, 10),
    materialName: p.material.name,
    materialType: p.material.type,
    supplierName: p.supplier.name,
    unit: p.material.unit,
    qty: dec(p.qty),
    unitCost: dec(p.unitCost),
    totalAmount: dec(p.totalAmount),
    paidAmount: dec(p.paidAmount),
    remainingAmount: dec(p.totalAmount) - dec(p.paidAmount),
    linkedProductId: p.linkedProductId,
    linkedProductName: p.linkedProduct?.name,
  })));
});

app.post('/api/material-purchases', auth, async (req, res) => {
  const parsed = purchaseSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid purchase data' });
  const data = parsed.data;
  const totalAmount = data.qty * data.unitCost;
  const purchase = await prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.upsert({ where: { name: data.supplierName }, update: {}, create: { name: data.supplierName } });
    const oldMaterial = await tx.rawMaterial.findUnique({ where: { name_type_unit: { name: data.materialName, type: data.materialType, unit: data.unit } } });
    const oldQty = dec(oldMaterial?.currentQty);
    const oldAvg = dec(oldMaterial?.avgUnitCost);
    const newQty = oldQty + data.qty;
    const avgUnitCost = newQty ? ((oldQty * oldAvg) + totalAmount) / newQty : data.unitCost;
    const material = await tx.rawMaterial.upsert({
      where: { name_type_unit: { name: data.materialName, type: data.materialType, unit: data.unit } },
      update: { currentQty: newQty, avgUnitCost },
      create: { name: data.materialName, type: data.materialType, unit: data.unit, currentQty: data.qty, avgUnitCost: data.unitCost },
    });
    return tx.materialPurchase.create({ data: { date: data.date, materialId: material.id, supplierId: supplier.id, qty: data.qty, unitCost: data.unitCost, totalAmount, paidAmount: data.paidAmount, linkedProductId: data.linkedProductId || null }, include: { material: true, supplier: true, linkedProduct: true } });
  });
  await audit(req.user.id, 'CREATE', 'MaterialPurchase', purchase.id, null, { totalAmount, material: data.materialName });
  res.status(201).json({ id: purchase.id });
});

app.get('/api/sales', auth, async (req, res) => {
  const sales = await prisma.sale.findMany({ include: { product: true }, orderBy: { date: 'desc' } });
  res.json(sales.map(s => ({
    id: s.id,
    date: s.date.toISOString().slice(0, 10),
    productId: s.productId,
    productCode: s.product.code,
    productName: s.product.name,
    customerName: s.customerName,
    channel: s.channel,
    qty: dec(s.qty),
    unitPrice: dec(s.unitPrice),
    discountPct: dec(s.discountPct),
    totalAmount: dec(s.totalAmount),
    collectedAmount: dec(s.collectedAmount),
    remainingAmount: dec(s.totalAmount) - dec(s.collectedAmount),
    paymentMethod: s.paymentMethod,
  })));
});

app.post('/api/sales', auth, async (req, res) => {
  const parsed = saleSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid sale data' });
  const data = parsed.data;
  const totalAmount = data.qty * data.unitPrice * (1 - data.discountPct / 100);
  const product = await prisma.product.findUnique({ where: { id: data.productId } });
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (dec(product.currentQty) < data.qty) return res.status(400).json({ error: 'Insufficient stock' });
  const sale = await prisma.$transaction(async (tx) => {
    const created = await tx.sale.create({ data: { date: data.date, productId: data.productId, customerName: data.customerName, channel: data.channel, qty: data.qty, unitPrice: data.unitPrice, discountPct: data.discountPct, totalAmount, collectedAmount: data.collectedAmount, paymentMethod: data.paymentMethod } });
    const newBalance = dec(product.currentQty) - data.qty;
    await tx.product.update({ where: { id: data.productId }, data: { currentQty: newBalance } });
    await tx.stockMovement.create({ data: { productId: data.productId, date: data.date, movementType: 'بيع', inQty: 0, outQty: data.qty, balanceAfter: newBalance, location: product.location, source: data.channel, referenceId: created.id, createdById: req.user.id } });
    return created;
  });
  await audit(req.user.id, 'CREATE', 'Sale', sale.id, null, { totalAmount, productId: data.productId });
  res.status(201).json({ id: sale.id });
});

app.get('/api/product-card/:productId', auth, async (req, res) => {
  const product = await prisma.product.findUnique({ where: { id: req.params.productId } });
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const rows = await prisma.stockMovement.findMany({ where: { productId: req.params.productId }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] });
  res.json({ product: productDto({ ...product, costComponents: [] }), rows: rows.map(r => ({ id: r.id, date: r.date.toISOString().slice(0, 10), movementType: r.movementType, inQty: dec(r.inQty), outQty: dec(r.outQty), balanceAfter: dec(r.balanceAfter), location: r.location, source: r.source, referenceId: r.referenceId })) });
});

app.get('/api/audit-logs', auth, adminOnly, async (req, res) => {
  const logs = await prisma.auditLog.findMany({ take: 200, orderBy: { createdAt: 'desc' }, include: { user: true } });
  res.json(logs.map(l => ({ id: l.id, date: l.createdAt, user: l.user?.username, action: l.action, tableName: l.tableName, recordId: l.recordId })));
});

const distPath = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(distPath));
app.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => console.log(`honeydew server running on ${PORT}`));
