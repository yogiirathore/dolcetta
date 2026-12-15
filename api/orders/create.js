// POST: saves a WhatsApp/UPI order so the customer can track it and the shop can update its status.
import { json, notify, orderText, mailCustomer } from '../../lib/shop.js';
import { storeReady, getOrder, putOrder } from '../../lib/store.js';
import { buildOrder } from '../../lib/neworder.js';
export async function POST(req) {
  if (!storeReady()) return json({ error: 'not set up' }, 503);
  let body; try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  let o; try { o = buildOrder(body, 'PLACED'); } catch (e) { return json({ error: e.user ? e.message : 'Could not read the cart.' }, 400); }
  o.upiClaimed = !!body.upiClaimed; o.channel = 'whatsapp';
  const old = await getOrder(o.id);
  if (old && old.phone !== o.phone) o.id = 'DLC-' + String(Date.now()).slice(-8);   // never overwrite someone else's order
  else if (old) return json({ ok: true, id: old.id });
  await putOrder(o, true);
  await notify(process.env, `New WhatsApp order ${o.id} · ₹${o.grand} · ${o.name}`, orderText(o, 'NEW ORDER (sent on WhatsApp)'));
  await mailCustomer(process.env, o);
  return json({ ok: true, id: o.id });
}
