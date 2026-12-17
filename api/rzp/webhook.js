// Optional Razorpay webhook (event payment.captured). Sends the shop alert even if the customer closed the page
// before the site could verify. Set RAZORPAY_WEBHOOK_SECRET to the secret you type in Razorpay > Webhooks.
import { json, hmacHex, safeEq, notify, alertText, keyId, mailCustomer, orderText } from '../../lib/shop.js';
import { storeReady, getOrder, putOrder } from '../../lib/store.js';
import { settleLink } from '../../lib/paylink.js';
export async function POST(req) {
  const env = process.env, raw = await req.text();
  if (!env.RAZORPAY_WEBHOOK_SECRET || !safeEq(hmacHex(env.RAZORPAY_WEBHOOK_SECRET, raw), req.headers.get('x-razorpay-signature') || '')) return json({ ok: false }, 401);
  let e; try { e = JSON.parse(raw); } catch { return json({ ok: false }, 400); }
  if (e.event === 'order.paid' && storeReady()) { try { const ord = e.payload.order.entity, ref = ord.notes?.ref || ord.receipt, o = await getOrder(ref); if (o && o.rzpOrder === ord.id && o.status === 'PAYMENT_PENDING' && ord.amount_paid === ord.amount) { o.status = 'PAID'; o.paymentId = e.payload.payment?.entity?.id; o.history.push({ s: 'PAID', at: Date.now(), by: 'webhook' }); await putOrder(o); await mailCustomer(env, o); } } catch (x) { console.error(x); } }
  if (e.event === 'order.paid' && storeReady()) { try { const ord = e.payload.order.entity, ref = ord.notes?.ref || ord.receipt || ord.notes?.reference_id; if (ref) { const o = await getOrder(ref); if (o?.rzpLink) await settleLink(env, ref, 'webhook', e.payload.payment?.entity?.id); } } catch (x) { console.error(x); } }
  if (e.event === 'payment_link.paid' && storeReady()) { try { await settleLink(env, e.payload.payment_link.entity.reference_id, 'webhook', e.payload.payment?.entity?.id); } catch (x) { console.error(x); } }
  if (e.event === 'order.paid' && e.payload?.order?.entity && e.payload?.payment?.entity && (e.payload.order.entity.notes?.ref) && !(storeReady() && (await getOrder(e.payload.order.entity.notes.ref).catch(() => null))?.rzpLink)) { const ord = e.payload.order.entity; await notify(env, `New PAID order ${ord.notes?.ref || ord.receipt} · ₹${ord.amount / 100}${keyId(env).startsWith('rzp_test') ? ' (TEST)' : ''}`, alertText(ord, e.payload.payment.entity) + '\n(via webhook)'); }
  return json({ ok: true });
}
