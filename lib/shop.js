// Server-side pricing and Razorpay helpers. Prices always come from lib/menu.js, never from the browser.
import MENU from './menu.js';
import { createHmac, timingSafeEqual } from 'node:crypto';

export const DELIVERY_FEE = 50, FREE_ABOVE = 500;
// Online orders only while the shop is open, 9 AM to 11 PM India time (Jerry, Dec 17).
export const OPEN_HOUR = 9, CLOSE_HOUR = 23;
export const CLOSED_MSG = 'We are closed right now. Online orders are open daily from 9 AM to 11 PM. Please order after 9 AM.';
export function shopOpen(now = Date.now()) { const h = new Date(now + 330 * 60000).getUTCHours(); return h >= OPEN_HOUR && h < CLOSE_HOUR; }
export const TYPES = { pickup: 'Pickup from shop', dine: 'Dine-in', pilani: 'Delivery in Pilani', bits: 'Delivery to BITS Pilani campus', out: 'Cake order outside Pilani' };
export const clean = (s, max = 200) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
export const rupee = n => '₹' + Number(n).toLocaleString('en-IN');
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export function priceCart(body) {
  const lines = [];
  for (const row of Array.isArray(body.items) ? body.items.slice(0, 60) : []) {
    const it = MENU[row.id]; const q = Math.floor(Number(row.q));
    if (!it || !(q >= 1 && q <= 50)) throw new Error('bad item');
    const sized = it.p === undefined, sz = sized ? (row.sz === 'L' ? 'L' : 'R') : '-';
    const unit = sized ? (sz === 'L' ? it.l : it.r) : it.p;
    lines.push({ id: row.id, n: it.n + (sized ? (sz === 'L' ? ' (Large)' : ' (Regular)') : ''), q, unit, t: unit * q });
  }
  if (!lines.length) throw new Error('empty cart');
  const type = TYPES[body.type] ? body.type : 'pickup';
  const subtotal = lines.reduce((a, l) => a + l.t, 0);
  const fee = (type === 'pilani' || type === 'bits') && subtotal < FREE_ABOVE ? DELIVERY_FEE : 0;
  return { lines, type, subtotal, fee, grand: subtotal + fee };
}

// Key ID must look like rzp_test_/rzp_live_; otherwise (e.g. secret pasted into the ID field) stay off so nothing secret is ever sent to the browser.
// Pull the real key id out of whatever was pasted (quotes, spaces, "Key Id:" label, newlines).
// If the two values were entered the other way round in Vercel, use them swapped.
const ID_RE = /rzp_(test|live)_[A-Za-z0-9]+/;
const swapped = env => !ID_RE.test(String(env.RAZORPAY_KEY_ID || '')) && ID_RE.test(String(env.RAZORPAY_KEY_SECRET || ''));
export const keyId = env => (String(swapped(env) ? env.RAZORPAY_KEY_SECRET : env.RAZORPAY_KEY_ID || '').match(ID_RE) || [''])[0];
export const keySecret = env => String((swapped(env) ? env.RAZORPAY_KEY_ID : env.RAZORPAY_KEY_SECRET) || '').replace(/[\s"']/g, '');
export const keysSwapped = swapped;
export const rzpKeyOk = env => !!keyId(env);
export const rzpReady = env => !!(rzpKeyOk(env) && keySecret(env));
const auth = env => 'Basic ' + Buffer.from(`${keyId(env)}:${keySecret(env)}`).toString('base64');
export async function rzp(env, path, init = {}) {
  const r = await fetch('https://api.razorpay.com/v1' + path, { ...init, headers: { authorization: auth(env), 'content-type': 'application/json', ...(init.headers || {}) } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('razorpay ' + r.status + ' ' + (d.error?.description || ''));
  return d;
}
export function hmacHex(secret, data) { return createHmac('sha256', secret).update(data).digest('hex'); }
export function safeEq(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); }
export const checkoutSig = (secret, orderId, paymentId, sig) => safeEq(hmacHex(secret, `${orderId}|${paymentId}`), sig || '');

// Telegram shop alerts. Only TELEGRAM_BOT_TOKEN is needed: add the bot to the staff group and the group's
// chat id is found automatically (saved in storage). TELEGRAM_CHAT_ID still wins if it is set.
// Accepts TELEGRAM_BOT_TOKEN, or any env var whose name mentions TELEGRAM / BOT (e.g. a slightly different name typed in Vercel)
const TG_RE = /\d{5,}:[A-Za-z0-9_-]{30,}/;
export const tgToken = env => { const keys = ['TELEGRAM_BOT_TOKEN', ...Object.keys(env).filter(k => /TELEGRAM|TG_|BOT/i.test(k))];
  for (const k of keys) { const m = String(env[k] || '').match(TG_RE); if (m) return m[0]; } return ''; };
export async function tgChat(env, { detect = true } = {}) {
  if (env.TELEGRAM_CHAT_ID) return String(env.TELEGRAM_CHAT_ID).trim();
  const tok = tgToken(env); if (!tok) return '';
  const { kv, storeReady } = await import('./store.js'); if (!storeReady()) return '';
  const saved = await kv('GET', 'tg:chat:' + tok.split(':')[0]).catch(() => null); if (saved || !detect) return saved || '';
  try {
    const d = await (await fetch(`https://api.telegram.org/bot${tok}/getUpdates?allowed_updates=${encodeURIComponent('["message","my_chat_member","channel_post"]')}`)).json();
    const chats = (d.result || []).map(u => (u.my_chat_member || u.message || u.channel_post || {}).chat).filter(Boolean);
    const pickC = chats.filter(c => c.type !== 'private').pop() || chats.pop(); if (!pickC) return '';
    await kv('SET', 'tg:chat:' + tok.split(':')[0], String(pickC.id));
    await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: pickC.id, text: '✅ The Dolcetta order alerts are connected. Every new paid order will ring here.' }) });
    return String(pickC.id);
  } catch { return ''; }
}
export async function telegram(env, text) {
  const tok = tgToken(env); if (!tok) return false;
  try { const chat = await tgChat(env); if (!chat) return false;
    const r = await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text }) }); return r.ok; } catch { return false; }
}
// Order emails through Resend (free plan). Env: RESEND_API_KEY, ORDER_EMAIL_TO (one or more, comma separated),
// optional ORDER_EMAIL_FROM (needs thedolcetta.com verified in Resend; default below).
// tolerate spaces, quotes, 'Bearer ' or 'RESEND_API_KEY=' pasted with the key
export const resendKey = env => (String(env.RESEND_API_KEY || '').match(/re_[A-Za-z0-9_]+/) || [''])[0];
export const mailReady = env => !!(resendKey(env) && env.ORDER_EMAIL_TO);
export async function sendMail(env, subject, text) {
  if (!mailReady(env)) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${resendKey(env)}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.ORDER_EMAIL_FROM || 'The Dolcetta Orders <orders@thedolcetta.com>', to: env.ORDER_EMAIL_TO.split(',').map(x => x.trim()).filter(Boolean), reply_to: 'support@thedolcetta.com', subject, text }) });
    if (!r.ok) { const t = await r.text().catch(() => ''); console.error('resend', r.status, t); sendMail.last = `${r.status} ${t}`.slice(0, 300); } else sendMail.last = '';
    return r.ok;
  } catch (e) { console.error(e); sendMail.last = 'network ' + String(e.message || '').slice(0, 80); return false; }
}
// Shop alert on every channel that is set up (Telegram, email).
export async function notify(env, subject, text) { await Promise.all([telegram(env, text), sendMail(env, subject, text)]); }
// Customer-facing update texts, used for emails and the shop's "Tell customer on WhatsApp" button.
export const CUST_MSG = {
  PLACED: 'We have received your order. We will confirm it shortly.',
  PAID: 'Payment received. Your order is confirmed.',
  CONFIRMED: 'Your order is confirmed.',
  PREPARING: 'Your order is being prepared.',
  READY: 'Your order is ready for pickup at The Dolcetta, Nearest Bus Stand, Main Rajgarh Road, Pilani.',
  OUT_FOR_DELIVERY: 'Your order is out for delivery and will reach you soon.',
  DELIVERED: 'Your order has been delivered. Enjoy! Loved it? Rate us: https://maps.app.goo.gl/knKJwtKL2GEm1oda9',
  CANCELLED: 'Your order has been cancelled. Please call us on 073001 82627 if you have any questions.',
};
export const trackLink = o => `https://thedolcetta.com/#track/${o.phone}/${o.id}`;
export async function mailCustomer(env, o) {
  const m = CUST_MSG[o.status]; if (!m || !o.email || !env.RESEND_API_KEY) return false;
  return sendMail({ ...env, ORDER_EMAIL_TO: o.email }, `The Dolcetta · Order ${o.id}: ${m.split('.')[0]}`,
    `Hello ${o.name || ''},\n\n${m}\n\nOrder ${o.id} · Total ${rupee(o.grand)}\n${(o.lines || []).map(l => `${l.q} x ${l.n}`).join('\n')}\n\nTrack your order: ${trackLink(o)}\n\nThe Dolcetta – A Bake House, Pilani · 073001 82627 · support@thedolcetta.com`);
}
// Plain-text order summary from a stored order record (lib/neworder.js shape).
export function orderText(o, head) {
  return `${head} ${o.id}${o.test ? ' (TEST, no real money)' : ''}\n\n${(o.lines || []).map(l => `${l.q} x ${l.n} = ${rupee(l.t)}`).join('\n')}${o.fee ? `\nDelivery ${rupee(o.fee)}` : ''}\nTotal: ${rupee(o.grand)}${o.paymentId ? ` · Paid online, Razorpay ${o.paymentId}` : ' · Pay at counter / on delivery'}\n\n${o.typeLabel || ''} · ${o.when || ''}${o.address ? `\nAddress: ${o.address}` : ''}${o.note ? `\nNotes: ${o.note}` : ''}\nCustomer: ${o.name || ''} ${o.phone || ''}\n\nUpdate status: https://thedolcetta.com/crm/`;
}
export function alertText(order, pay) {
  const n = order.notes || {};
  return `NEW PAID ORDER ${n.ref || order.receipt}${keyId(process.env).startsWith('rzp_test') ? ' (TEST)' : ''}\n${n.items || ''}\nPaid: ${rupee(order.amount / 100)} · Razorpay ${pay.id}\n${n.type || ''} · ${n.when || ''}${n.address ? `\nAddress: ${n.address}` : ''}${n.note ? `\nNotes: ${n.note}` : ''}\nCustomer: ${n.name || ''} ${n.phone || ''}`;
}
