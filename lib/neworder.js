import { priceCart, clean, TYPES } from './shop.js';
// Builds a server-side order record from the browser's cart (prices from lib/menu.js only).
export function buildOrder(body, status) {
  const c = priceCart(body);
  const name = clean(body.customer?.name, 60), phone = clean(body.customer?.phone, 15).replace(/\D/g, '').slice(-10);
  if (!name || phone.length !== 10) throw Object.assign(new Error('Please add your name and 10-digit mobile number.'), { user: true });
  if ((c.type === 'pilani' || c.type === 'bits' || c.type === 'out') && !clean(body.address)) throw Object.assign(new Error('Please add your delivery address.'), { user: true });
  const id = /^DLC-\d{4}-\d{4}$/.test(body.ref) ? body.ref : 'DLC-' + String(Date.now()).slice(-8);
  const em = clean(body.customer?.email, 100).toLowerCase(), email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) ? em : '';
  const now = Date.now();
  return { id, at: now, status, name, phone, email, ...c, typeLabel: TYPES[c.type], when: clean(body.when, 40), address: clean(body.address, 240), note: clean(body.note, 240), history: [{ s: status, at: now, by: 'customer' }] };
}
