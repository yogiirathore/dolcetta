// POST after the Razorpay popup succeeds. Paid only if the signature matches AND Razorpay itself says the payment
// for this order is captured/authorized for the exact order amount.
import { json, rzpReady, rzp, checkoutSig, keySecret, notify, alertText, keyId, mailCustomer, hmacHex, safeEq, orderText } from '../../lib/shop.js';
import { storeReady, getOrder, putOrder } from '../../lib/store.js';
import { settleLink } from '../../lib/paylink.js';
// GET ?check=REF: customer came back from the UPI app; ask Razorpay if the link was paid.
export async function GET(req) {
  if (!rzpReady(process.env)) return json({ error: 'not set up' }, 503);
  const ref = new URL(req.url).searchParams.get('check');
  try { return json(await settleLink(process.env, ref, 'return-check'), 200, { 'cache-control': 'no-store' }); } catch (e) { return json({ paid: false, status: 'error' }); }
}
export async function POST(req) {
  const env = process.env;
  if (!rzpReady(env)) return json({ error: 'not set up' }, 503);
  let b; try { b = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (b?.check) { try { return json(await settleLink(env, b.check, 'return-check')); } catch { return json({ paid: false, status: 'error' }); } }
  if (b?.razorpay_payment_link_id) {
    const { razorpay_payment_link_id: lid, razorpay_payment_link_reference_id: lref = '', razorpay_payment_link_status: lst = '', razorpay_payment_id: lpid, razorpay_signature: lsig } = b;
    if (!lpid || !safeEq(hmacHex(keySecret(env), `${lid}|${lref}|${lst}|${lpid}`), lsig || '')) return json({ paid: false, error: 'Payment could not be verified.' }, 400);
    const link = await rzp(env, `/payment_links/${lid}`);
    const paid = link.status === 'paid' && link.amount_paid === link.amount && link.reference_id === lref;
    if (storeReady()) { try { const o = await getOrder(lref); if (o && o.rzpLink === lid && o.status === 'PAYMENT_PENDING') { o.status = paid ? 'PAID' : 'PAYMENT_FAILED'; o.paymentId = lpid; o.history.push({ s: o.status, at: Date.now(), by: 'razorpay' }); await putOrder(o); if (paid) { await mailCustomer(env, o); await notify(env, `New PAID order ${lref} · ₹${link.amount / 100}${keyId(env).startsWith('rzp_test') ? ' (TEST)' : ''}`, orderText(o, 'NEW PAID ORDER (UPI)')); } } } catch (e) { console.error(e); } }
    return json({ paid, ref: lref, payment_id: lpid, amount: link.amount / 100, status: link.status });
  }
  const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = b || {};
  if (!oid || !pid || !checkoutSig(keySecret(env), oid, pid, sig)) return json({ paid: false, error: 'Payment could not be verified.' }, 400);
  const [order, pay] = await Promise.all([rzp(env, `/orders/${oid}`), rzp(env, `/payments/${pid}`)]);
  const paid = pay.order_id === oid && pay.amount === order.amount && (pay.status === 'captured' || pay.status === 'authorized');
  const ref = order.notes?.ref || order.receipt;
  if (storeReady()) { try { const o = await getOrder(ref); if (o && o.rzpOrder === oid && o.status === 'PAYMENT_PENDING') { o.status = paid ? 'PAID' : 'PAYMENT_FAILED'; o.paymentId = pid; o.history.push({ s: o.status, at: Date.now(), by: 'razorpay' }); await putOrder(o); if (paid) await mailCustomer(env, o); } } catch (e) { console.error(e); } }
  if (paid && !env.RAZORPAY_WEBHOOK_SECRET) await notify(env, `New PAID order ${ref} · ₹${order.amount / 100}${keyId(env).startsWith('rzp_test') ? ' (TEST)' : ''}`, alertText(order, pay)); // with a webhook set, the webhook sends the alert (avoids duplicates)
  return json({ paid, ref: order.notes?.ref || order.receipt, payment_id: pid, amount: order.amount / 100, status: pay.status });
}
