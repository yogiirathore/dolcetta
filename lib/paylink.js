// Settle a UPI payment-link order by asking Razorpay directly (no customer input trusted).
import { rzp, mailCustomer, notify, orderText } from './shop.js';
import { storeReady, getOrder, putOrder } from './store.js';
export async function settleLink(env, ref, by = 'razorpay', paymentId) {
  if (!storeReady() || !ref) return { paid: false, status: 'unknown' };
  const o = await getOrder(String(ref).slice(0, 40));
  if (!o || !o.rzpLink) return { paid: false, status: 'unknown' };
  if (o.status !== 'PAYMENT_PENDING') return { paid: o.status !== 'PAYMENT_FAILED', status: o.status, ref: o.id };
  const link = await rzp(env, `/payment_links/${o.rzpLink}`);
  const paid = link.status === 'paid' && link.amount_paid === link.amount && link.reference_id === o.id;
  if (!paid) return { paid: false, status: link.status, ref: o.id };
  const fresh = await getOrder(o.id); // re-read to avoid double alerts from parallel checks
  if (fresh.status !== 'PAYMENT_PENDING') return { paid: true, status: fresh.status, ref: o.id };
  fresh.status = 'PAID'; fresh.paymentId = paymentId || (link.payments || [])[0]?.payment_id || fresh.paymentId;
  fresh.history.push({ s: 'PAID', at: Date.now(), by }); await putOrder(fresh);
  await mailCustomer(env, fresh);
  await notify(env, `New PAID order ${fresh.id} · ₹${link.amount / 100}`, orderText(fresh, 'NEW PAID ORDER (UPI)'));
  return { paid: true, status: 'PAID', ref: o.id, amount: link.amount / 100 };
}
