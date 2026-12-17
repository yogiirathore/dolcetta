// POST: prices the cart on the server and creates a Razorpay order. Customer details go into the order notes,
// so every paid order shows them in the Razorpay dashboard too.
import { json, rzpReady, keyId, priceCart, rzp, clean, TYPES, shopOpen, CLOSED_MSG, notify, orderText, mailCustomer } from '../../lib/shop.js';
export const TEST_ITEM = 'savoury-test-item-testing-only-'; // remove with the Test item before launch
import { storeReady, putOrder, getOrder } from '../../lib/store.js';
import { buildOrder } from '../../lib/neworder.js';
export async function POST(req) {
  const env = process.env;
  if (!rzpReady(env)) return json({ error: 'Online payment is not set up yet.' }, 503);
  if (!shopOpen()) return json({ error: CLOSED_MSG, closed: true }, 403);
  let body; try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  let c; try { c = priceCart(body); } catch { return json({ error: 'Your cart has an item we could not price. Please refresh and try again.' }, 400); }
  const name = clean(body.customer?.name, 60), phone = clean(body.customer?.phone, 15).replace(/\D/g, '').slice(-10);
  if (!name || phone.length !== 10) return json({ error: 'Please add your name and 10-digit mobile number.' }, 400);
  if ((c.type === 'pilani' || c.type === 'bits' || c.type === 'out') && !clean(body.address)) return json({ error: 'Please add your delivery address.' }, 400);
  const ref = /^DLC-\d{4}-\d{4}$/.test(body.ref) ? body.ref : 'DLC-' + Date.now().toString().slice(-8);
  if (c.lines.every(l => l.id === TEST_ITEM)) { // FREE TEST ORDER: no payment, clearly marked TEST
    if (!storeReady()) return json({ error: 'Storage not ready' }, 503);
    const rec = buildOrder({ ...body, ref }, 'PLACED'); rec.id = ref; rec.channel = 'test'; rec.test = true; rec.freeTest = true; rec.grand = 0;
    await putOrder(rec, true);
    try { await mailCustomer(env, rec); await notify(env, 'TEST order ' + ref, orderText(rec, 'TEST ORDER (free, do not prepare)')); } catch (e) { console.error(e); }
    return json({ free: true, ref, grand: 0, lines: c.lines, fee: 0, name, phone });
  }
  const items = c.lines.map(l => `${l.q} x ${l.n} = ₹${l.t}`).join('\n') + (c.fee ? `\nDelivery ₹${c.fee}` : '');
  if (body.mode === 'upilink') { // UPI-only payment link: one Razorpay call, one store write (faster on phones)
    let link; try { link = await rzp(env, '/payment_links', { method: 'POST', body: JSON.stringify({
      amount: c.grand * 100, currency: 'INR', upi_link: true, reference_id: ref, description: 'The Dolcetta order ' + ref,
      customer: { name, contact: '+91' + phone }, notify: { sms: false, email: false }, reminder_enable: false,
      callback_url: 'https://thedolcetta.com/', callback_method: 'get', notes: { ref, name, phone, type: TYPES[c.type] }
    }) }); } catch (e) { console.error(e); return json({ error: 'UPI payment could not start right now. Please try again in a minute or call the shop.' }, 502); }
    if (storeReady()) { try { const rec = buildOrder({ ...body, ref }, 'PAYMENT_PENDING'); rec.id = ref; rec.rzpLink = link.id; rec.channel = 'razorpay'; rec.test = keyId(env).startsWith('rzp_test'); await putOrder(rec, true); } catch (e) { console.error(e); } }
    return json({ link: link.short_url, amount: c.grand * 100, key_id: keyId(env), ref, grand: c.grand, lines: c.lines, fee: c.fee, name, phone });
  }
  let order; try { order = await rzp(env, '/orders', { method: 'POST', body: JSON.stringify({
    amount: c.grand * 100, currency: 'INR', receipt: ref,
    notes: { ref, name, phone, type: TYPES[c.type], when: clean(body.when, 40), address: clean(body.address, 240), note: clean(body.note, 240), items: items.slice(0, 250) }
  }) }); } catch (e) { console.error(e); return json({ error: 'Payment could not start right now. Please try again in a minute or call the shop.' }, 502); }
  if (storeReady()) { try { const rec = buildOrder({ ...body, ref }, 'PAYMENT_PENDING'); rec.id = ref; rec.rzpOrder = order.id; rec.channel = 'razorpay'; rec.test = keyId(env).startsWith('rzp_test'); await putOrder(rec, true); } catch (e) { console.error(e); } }
  return json({ order_id: order.id, amount: order.amount, key_id: keyId(env), ref, grand: c.grand, lines: c.lines, fee: c.fee, name, phone });
}
