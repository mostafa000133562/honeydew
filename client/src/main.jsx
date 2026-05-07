import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { api, money, num } from './api';
import './styles.css';

const labels = {
  ar: {
    dir: 'rtl', login: 'دخول النظام', username: 'اسم المستخدم', password: 'كلمة المرور', signIn: 'دخول', dashboard: 'لوحة التحكم', products: 'المنتجات', materials: 'الخامات والموردين', sales: 'المبيعات والتحصيلات', card: 'كارت الصنف', settings: 'الإعدادات', logout: 'خروج', role: 'الصلاحية', storeSales: 'مبيعات المحل', onlineSales: 'مبيعات الموقع', supplierDue: 'المستحق للموردين', cash: 'النقدية المتاحة', collections: 'تحصيلات العملاء', customerDue: 'المتبقي على العملاء', stockValue: 'قيمة المخزون', grossProfit: 'مجمل الربح', save: 'حفظ', add: 'إضافة', update: 'تعديل', search: 'بحث', code: 'الكود', name: 'الاسم', category: 'التصنيف', color: 'اللون', size: 'المقاس', location: 'المكان', qty: 'الكمية', price: 'سعر البيع', discount: 'الخصم %', cost: 'التكلفة', profit: 'الربح', material: 'الخامة', type: 'النوع', supplier: 'المورد', unit: 'الوحدة', unitCost: 'تكلفة الوحدة', paid: 'المدفوع', remaining: 'المتبقي', date: 'التاريخ', customer: 'العميل / الطلب', channel: 'قناة البيع', collected: 'المحصل', payment: 'طريقة الدفع', movement: 'الحركة', incoming: 'وارد', outgoing: 'منصرف', balance: 'الرصيد', source: 'المصدر', displayName: 'الاسم الظاهر', currentPassword: 'كلمة المرور الحالية', newPassword: 'كلمة المرور الجديدة', manageUsers: 'إدارة المستخدمين', addUser: 'إضافة مستخدم', adminOnly: 'إدارة المستخدمين متاحة للمدير فقط', language: 'اللغة'
  },
  en: {
    dir: 'ltr', login: 'Login', username: 'Username', password: 'Password', signIn: 'Sign in', dashboard: 'Dashboard', products: 'Products', materials: 'Materials & Suppliers', sales: 'Sales & Collections', card: 'Product Card', settings: 'Settings', logout: 'Logout', role: 'Role', storeSales: 'Store Sales', onlineSales: 'Online Sales', supplierDue: 'Supplier Payables', cash: 'Available Cash', collections: 'Customer Collections', customerDue: 'Customer Receivable', stockValue: 'Stock Value', grossProfit: 'Gross Profit', save: 'Save', add: 'Add', update: 'Update', search: 'Search', code: 'Code', name: 'Name', category: 'Category', color: 'Color', size: 'Size', location: 'Location', qty: 'Quantity', price: 'Sale Price', discount: 'Discount %', cost: 'Cost', profit: 'Profit', material: 'Material', type: 'Type', supplier: 'Supplier', unit: 'Unit', unitCost: 'Unit Cost', paid: 'Paid', remaining: 'Remaining', date: 'Date', customer: 'Customer / Order', channel: 'Channel', collected: 'Collected', payment: 'Payment', movement: 'Movement', incoming: 'Incoming', outgoing: 'Outgoing', balance: 'Balance', source: 'Source', displayName: 'Display Name', currentPassword: 'Current Password', newPassword: 'New Password', manageUsers: 'Manage Users', addUser: 'Add User', adminOnly: 'User management is available for Admin only', language: 'Language'
  }
};

const locations = ['المحل', 'التجمع الخامس', 'أكتوبر'];
const materialTypes = ['أقمشة', 'تطريز', 'زراير', 'سوست', 'خيوط', 'إبر', 'توصيل', 'تغليف', 'مصنعية'];
const units = ['متر', 'قطعة', 'بكرة', 'خدمة', 'كيلو'];

function App() {
  const [lang, setLang] = useState('ar');
  const t = labels[lang];
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/api/auth/me').then((r) => setUser(r.user)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="center-screen">Loading...</div>;
  if (!user) return <Login t={t} setUser={setUser} />;
  return <Shell t={t} lang={lang} setLang={setLang} user={user} setUser={setUser} />;
}

function Login({ t, setUser }) {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await api('/api/auth/login', { method: 'POST', body: JSON.stringify(form) });
      setUser(res.user);
    } catch (e) { setError(e.message); }
  }
  return <main dir={t.dir} className="login-page">
    <img src="/honeydew-symbol.png" alt="" className="login-watermark" />
    <form onSubmit={submit} className="login-card">
      <label>{t.username}<input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoComplete="username" /></label>
      <label>{t.password}<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" /></label>
      {error && <div className="error-box">{error}</div>}
      <button type="submit">{t.signIn}</button>
    </form>
  </main>;
}

function Shell({ t, lang, setLang, user, setUser }) {
  const [page, setPage] = useState('dashboard');
  const nav = [['dashboard', t.dashboard], ['products', t.products], ['materials', t.materials], ['sales', t.sales], ['card', t.card], ['settings', t.settings]];
  async function logout() { await api('/api/auth/logout', { method: 'POST' }); setUser(null); }
  return <div dir={t.dir} className="app-shell">
    <aside className="sidebar">
      <div className="brand"><img src="/honeydew-symbol.png" alt="" /><div><b>honeydew.</b><span>{user.displayName}</span></div></div>
      <nav>{nav.map(([id, label]) => <button key={id} className={page === id ? 'active' : ''} onClick={() => setPage(id)}>{label}</button>)}</nav>
      <div className="sidebar-footer"><span>{t.role}: {user.role}</span><button onClick={logout}>{t.logout}</button></div>
    </aside>
    <section className="content">
      <header className="topbar"><h1>{nav.find(n => n[0] === page)?.[1]}</h1><div><select value={lang} onChange={(e) => setLang(e.target.value)}><option value="ar">العربية</option><option value="en">English</option></select></div></header>
      {page === 'dashboard' && <Dashboard t={t} />}
      {page === 'products' && <Products t={t} />}
      {page === 'materials' && <Materials t={t} />}
      {page === 'sales' && <Sales t={t} />}
      {page === 'card' && <ProductCard t={t} />}
      {page === 'settings' && <Settings t={t} user={user} setUser={setUser} />}
    </section>
  </div>;
}

function Kpi({ label, value }) { return <div className="kpi"><span>{label}</span><b>{value}</b></div>; }
function PageCard({ title, children, actions }) { return <div className="panel"><div className="panel-head"><h2>{title}</h2>{actions}</div>{children}</div>; }

function Dashboard({ t }) {
  const [data, setData] = useState(null);
  useEffect(() => { api('/api/dashboard').then(setData); }, []);
  if (!data) return <div className="panel">Loading...</div>;
  const chart = data.monthly.slice(0, 6).map(m => ({ ...m, label: m.month }));
  const pie = [{ name: t.storeSales, value: data.storeSales }, { name: t.onlineSales, value: data.onlineSales }];
  return <>
    <div className="kpi-grid"><Kpi label={t.storeSales} value={money(data.storeSales)} /><Kpi label={t.onlineSales} value={money(data.onlineSales)} /><Kpi label={t.supplierDue} value={money(data.supplierDue)} /><Kpi label={t.cash} value={money(data.cash)} /><Kpi label={t.collections} value={money(data.collections)} /><Kpi label={t.customerDue} value={money(data.customerDue)} /><Kpi label={t.stockValue} value={money(data.stockValue)} /><Kpi label={t.grossProfit} value={money(data.grossProfit)} /></div>
    <div className="chart-grid"><PageCard title="Monthly Movement"><div className="chart"><ResponsiveContainer><BarChart data={chart}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="label"/><YAxis/><Tooltip formatter={(v)=>money(v)}/><Bar dataKey="store" name={t.storeSales}/><Bar dataKey="online" name={t.onlineSales}/><Bar dataKey="collected" name={t.collections}/></BarChart></ResponsiveContainer></div></PageCard><PageCard title="Sales Mix"><div className="chart"><ResponsiveContainer><PieChart><Pie data={pie} dataKey="value" nameKey="name" outerRadius={90} label>{pie.map((_,i)=><Cell key={i}/>)}</Pie><Tooltip formatter={(v)=>money(v)}/></PieChart></ResponsiveContainer></div></PageCard></div>
  </>;
}

function Products({ t }) {
  const empty = { code: '', name: '', category: '', color: '', size: '', location: 'المحل', currentQty: 0, salePrice: 0, discountPct: 0, costComponents: [] };
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(empty);
  const [selectedId, setSelectedId] = useState(null);
  const load = () => api('/api/products').then(setRows);
  useEffect(load, []);
  function edit(p) { setSelectedId(p.id); setForm({ ...p, costComponents: p.costComponents || [] }); }
  function addCost() { setForm({ ...form, costComponents: [...(form.costComponents || []), { component: '', usageQty: 1, unit: 'قطعة', unitCost: 0 }] }); }
  async function save(e) { e.preventDefault(); const path = selectedId ? `/api/products/${selectedId}` : '/api/products'; await api(path, { method: selectedId ? 'PUT' : 'POST', body: JSON.stringify(form) }); setForm(empty); setSelectedId(null); load(); }
  return <div className="grid-two"><PageCard title={t.products}><table><thead><tr><th>{t.code}</th><th>{t.name}</th><th>{t.qty}</th><th>{t.price}</th></tr></thead><tbody>{rows.map(p => <tr key={p.id} onClick={() => edit(p)}><td>{p.code}</td><td>{p.name}</td><td>{p.currentQty}</td><td>{money(p.salePrice)}</td></tr>)}</tbody></table></PageCard><PageCard title={selectedId ? t.update : t.add}><form onSubmit={save} className="form-grid"><input placeholder={t.code} value={form.code} onChange={e=>setForm({...form, code:e.target.value})}/><input placeholder={t.name} value={form.name} onChange={e=>setForm({...form, name:e.target.value})}/><input placeholder={t.category} value={form.category || ''} onChange={e=>setForm({...form, category:e.target.value})}/><input placeholder={t.color} value={form.color || ''} onChange={e=>setForm({...form, color:e.target.value})}/><input placeholder={t.size} value={form.size || ''} onChange={e=>setForm({...form, size:e.target.value})}/><select value={form.location} onChange={e=>setForm({...form, location:e.target.value})}>{locations.map(x=><option key={x}>{x}</option>)}</select><input type="number" placeholder={t.qty} value={form.currentQty} onChange={e=>setForm({...form, currentQty:num(e.target.value)})}/><input type="number" placeholder={t.price} value={form.salePrice} onChange={e=>setForm({...form, salePrice:num(e.target.value)})}/><input type="number" placeholder={t.discount} value={form.discountPct} onChange={e=>setForm({...form, discountPct:num(e.target.value)})}/><div className="span"><button type="button" onClick={addCost}>{t.add} {t.cost}</button></div>{(form.costComponents||[]).map((c,i)=><div className="cost-row span" key={i}><input placeholder={t.material} value={c.component} onChange={e=>setForm({...form, costComponents: form.costComponents.map((x,idx)=>idx===i?{...x, component:e.target.value}:x)})}/><input type="number" value={c.usageQty} onChange={e=>setForm({...form, costComponents: form.costComponents.map((x,idx)=>idx===i?{...x, usageQty:num(e.target.value)}:x)})}/><select value={c.unit} onChange={e=>setForm({...form, costComponents: form.costComponents.map((x,idx)=>idx===i?{...x, unit:e.target.value}:x)})}>{units.map(u=><option key={u}>{u}</option>)}</select><input type="number" value={c.unitCost} onChange={e=>setForm({...form, costComponents: form.costComponents.map((x,idx)=>idx===i?{...x, unitCost:num(e.target.value)}:x)})}/></div>)}<button className="span" type="submit">{t.save}</button></form></PageCard></div>;
}

function Materials({ t }) {
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ date: new Date().toISOString().slice(0,10), materialName: '', materialType: 'أقمشة', unit: 'متر', supplierName: '', qty: 0, unitCost: 0, paidAmount: 0, linkedProductId: '' });
  const load = () => { api('/api/material-purchases').then(setRows); api('/api/products').then(setProducts); };
  useEffect(load, []);
  async function save(e) { e.preventDefault(); await api('/api/material-purchases', { method: 'POST', body: JSON.stringify(form) }); setForm({ ...form, materialName: '', supplierName: '', qty: 0, unitCost: 0, paidAmount: 0 }); load(); }
  return <div className="grid-two"><PageCard title={t.add}><form onSubmit={save} className="form-grid"><input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/><select value={form.materialType} onChange={e=>setForm({...form,materialType:e.target.value})}>{materialTypes.map(x=><option key={x}>{x}</option>)}</select><input placeholder={t.material} value={form.materialName} onChange={e=>setForm({...form,materialName:e.target.value})}/><input placeholder={t.supplier} value={form.supplierName} onChange={e=>setForm({...form,supplierName:e.target.value})}/><select value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})}>{units.map(x=><option key={x}>{x}</option>)}</select><input type="number" placeholder={t.qty} value={form.qty} onChange={e=>setForm({...form,qty:num(e.target.value)})}/><input type="number" placeholder={t.unitCost} value={form.unitCost} onChange={e=>setForm({...form,unitCost:num(e.target.value)})}/><input type="number" placeholder={t.paid} value={form.paidAmount} onChange={e=>setForm({...form,paidAmount:num(e.target.value)})}/><select value={form.linkedProductId || ''} onChange={e=>setForm({...form,linkedProductId:e.target.value || null})}><option value="">-</option>{products.map(p=><option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}</select><button className="span" type="submit">{t.save}</button></form></PageCard><PageCard title={t.materials}><table><thead><tr><th>{t.date}</th><th>{t.material}</th><th>{t.supplier}</th><th>{t.total}</th><th>{t.remaining}</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.date}</td><td>{r.materialName}</td><td>{r.supplierName}</td><td>{money(r.totalAmount)}</td><td>{money(r.remainingAmount)}</td></tr>)}</tbody></table></PageCard></div>;
}

function Sales({ t }) {
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ date: new Date().toISOString().slice(0,10), productId: '', customerName: '', channel: 'المحل', qty: 1, unitPrice: 0, discountPct: 0, collectedAmount: 0, paymentMethod: 'كاش' });
  const load = () => { api('/api/sales').then(setRows); api('/api/products').then(setProducts); };
  useEffect(load, []);
  function selectProduct(id) { const p = products.find(x=>x.id===id); setForm({...form, productId:id, unitPrice:p?.salePrice||0, discountPct:p?.discountPct||0}); }
  async function save(e) { e.preventDefault(); await api('/api/sales', { method:'POST', body:JSON.stringify(form) }); setForm({ ...form, customerName:'', qty:1, collectedAmount:0 }); load(); }
  return <div className="grid-two"><PageCard title={t.add}><form onSubmit={save} className="form-grid"><input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/><select value={form.productId} onChange={e=>selectProduct(e.target.value)}><option value="">{t.products}</option>{products.map(p=><option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}</select><input placeholder={t.customer} value={form.customerName} onChange={e=>setForm({...form,customerName:e.target.value})}/><select value={form.channel} onChange={e=>setForm({...form,channel:e.target.value})}><option>المحل</option><option>الموقع</option></select><input type="number" placeholder={t.qty} value={form.qty} onChange={e=>setForm({...form,qty:num(e.target.value)})}/><input type="number" placeholder={t.price} value={form.unitPrice} onChange={e=>setForm({...form,unitPrice:num(e.target.value)})}/><input type="number" placeholder={t.discount} value={form.discountPct} onChange={e=>setForm({...form,discountPct:num(e.target.value)})}/><input type="number" placeholder={t.collected} value={form.collectedAmount} onChange={e=>setForm({...form,collectedAmount:num(e.target.value)})}/><select value={form.paymentMethod} onChange={e=>setForm({...form,paymentMethod:e.target.value})}><option>كاش</option><option>تحويل</option><option>مدى</option><option>فيزا</option></select><button className="span" type="submit">{t.save}</button></form></PageCard><PageCard title={t.sales}><table><thead><tr><th>{t.date}</th><th>{t.products}</th><th>{t.channel}</th><th>{t.total}</th><th>{t.remaining}</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.date}</td><td>{r.productName}</td><td>{r.channel}</td><td>{money(r.totalAmount)}</td><td>{money(r.remainingAmount)}</td></tr>)}</tbody></table></PageCard></div>;
}

function ProductCard({ t }) {
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState('');
  const [data, setData] = useState(null);
  useEffect(() => { api('/api/products').then((p) => { setProducts(p); if (p[0]) setSelected(p[0].id); }); }, []);
  useEffect(() => { if (selected) api(`/api/product-card/${selected}`).then(setData); }, [selected]);
  return <PageCard title={t.card} actions={<select value={selected} onChange={e=>setSelected(e.target.value)}>{products.map(p=><option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}</select>}><table><thead><tr><th>{t.date}</th><th>{t.movement}</th><th>{t.incoming}</th><th>{t.outgoing}</th><th>{t.balance}</th><th>{t.location}</th><th>{t.source}</th></tr></thead><tbody>{(data?.rows||[]).map(r=><tr key={r.id}><td>{r.date}</td><td>{r.movementType}</td><td>{r.inQty || '-'}</td><td>{r.outQty || '-'}</td><td>{r.balanceAfter}</td><td>{r.location}</td><td>{r.source}</td></tr>)}</tbody></table></PageCard>;
}

function Settings({ t, user, setUser }) {
  const [message, setMessage] = useState('');
  const [account, setAccount] = useState({ displayName: user.displayName, currentPassword: '', newPassword: '' });
  const [users, setUsers] = useState([]);
  const [edit, setEdit] = useState({ username: '', password: '', displayName: '', role: 'Accounts', isActive: true });
  const loadUsers = () => user.role === 'Admin' && api('/api/users').then(setUsers).catch(()=>{});
  useEffect(loadUsers, [user.role]);
  async function saveAccount(e) { e.preventDefault(); const res = await api('/api/users/me/password', { method:'PUT', body:JSON.stringify(account) }); setUser(res); setMessage('Saved'); }
  async function addUser(e) { e.preventDefault(); await api('/api/users', { method:'POST', body:JSON.stringify(edit) }); setEdit({ username: '', password: '', displayName: '', role: 'Accounts', isActive: true }); loadUsers(); }
  return <div className="grid-two"><PageCard title={t.displayName}><form className="form-grid" onSubmit={saveAccount}><input value={account.displayName} onChange={e=>setAccount({...account,displayName:e.target.value})}/><input type="password" placeholder={t.currentPassword} value={account.currentPassword} onChange={e=>setAccount({...account,currentPassword:e.target.value})}/><input type="password" placeholder={t.newPassword} value={account.newPassword} onChange={e=>setAccount({...account,newPassword:e.target.value})}/><button className="span" type="submit">{t.save}</button>{message && <p>{message}</p>}</form></PageCard><PageCard title={t.manageUsers}>{user.role !== 'Admin' ? <div className="error-box">{t.adminOnly}</div> : <><form className="form-grid" onSubmit={addUser}><input placeholder={t.username} value={edit.username} onChange={e=>setEdit({...edit,username:e.target.value})}/><input placeholder={t.displayName} value={edit.displayName} onChange={e=>setEdit({...edit,displayName:e.target.value})}/><input type="password" placeholder={t.password} value={edit.password} onChange={e=>setEdit({...edit,password:e.target.value})}/><select value={edit.role} onChange={e=>setEdit({...edit,role:e.target.value})}><option>Accounts</option><option>Admin</option></select><button className="span" type="submit">{t.addUser}</button></form><table><tbody>{users.map(u=><tr key={u.id}><td>{u.username}</td><td>{u.displayName}</td><td>{u.role}</td></tr>)}</tbody></table></>}</PageCard></div>;
}

createRoot(document.getElementById('root')).render(<App />);
