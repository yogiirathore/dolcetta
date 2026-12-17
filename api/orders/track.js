// POST {phone, id}: customer tracking. Needs the mobile number AND one of their order numbers.
// Returns that order plus the customer's other recent orders.
import { json } from '../../lib/shop.js';
import { storeReady, getOrder, listIds, getMany, publicView, limited } from '../../lib/store.js';
export async function POST(req) {
  if (!storeReady()) return json({ error: 'Order tracking is not set up yet. Please ask us on WhatsApp.' }, 503);
  let b; try { b = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (await limited(req, 'track', 300, 600)) return json({ error: 'Too many tries. Please wait a few minutes.' }, 429);
  const phone = String(b.phone || '').replace(/\D/g, '').slice(-10), id = String(b.id || '').trim().toUpperCase();
  const o = phone.length === 10 && /^DLC-[\d-]{4,12}$/.test(id) ? await getOrder(id) : null;
  if (!o || o.phone !== phone) return json({ error: 'No order found for this mobile number and order number.' }, 404);
  const others = (await getMany((await listIds('phone:' + phone, 20)).filter(x => x !== id))).map(publicView);
  return json({ order: publicView(o), others });
}
