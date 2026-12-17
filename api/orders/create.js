// POST: saves a WhatsApp/UPI order so the customer can track it and the shop can update its status.
import { json, notify, orderText, mailCustomer, clean, shopOpen, CLOSED_MSG } from '../../lib/shop.js';
import { storeReady, getOrder, putOrder, putEnq, kv, limited } from '../../lib/store.js';
import { buildOrder } from '../../lib/neworder.js';
export async function POST(req) {
  if (!storeReady()) return json({ error: 'not set up' }, 503);
  let body; try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (body.kind === 'enquiry') return enquiry(body, req);
  if (!shopOpen()) return json({ error: CLOSED_MSG, closed: true }, 403);
  if (await limited(req, 'order', 100, 3600)) return json({ error: 'Too many orders from this network. Please call or WhatsApp us.' }, 429);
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

// Party hall / event stall enquiry, saved for the shop CRM (the customer also sends it on WhatsApp or email).
async function enquiry(b, req) {
  const name = clean(b.name, 60), phone = clean(b.phone, 20).replace(/\D/g, '').slice(-10);
  if (!name || phone.length !== 10) return json({ error: 'Name and 10-digit phone needed' }, 400);
  const ipk = 'enqip:' + ((req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x');
  try { const n = await kv('INCR', ipk); if (n === 1) await kv('EXPIRE', ipk, 3600); if (n > 20) return json({ error: 'Too many enquiries' }, 429); } catch {}
  const kind = b.type === 'stall' ? 'stall' : 'party';
  const text = String(b.text || '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').slice(0, 1500);
  const e = { id: 'ENQ-' + Date.now().toString(36).toUpperCase(), kind, name, phone, text, via: b.via === 'email' ? 'email' : 'whatsapp', at: Date.now(), status: 'NEW', history: [{ s: 'NEW', at: Date.now(), by: 'customer' }] };
  await putEnq(e, true);
  await notify(process.env, `New ${kind === 'stall' ? 'event stall' : 'party hall'} enquiry · ${name}`, `NEW ${kind === 'stall' ? 'EVENT STALL' : 'PARTY HALL'} ENQUIRY (${e.via})\n\n${text}\n\nCRM: https://thedolcetta.com/crm/`);
  return json({ ok: true, id: e.id });
}
