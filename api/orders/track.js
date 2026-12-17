// Customer "My orders". Per-IP limits are high on purpose: BITS campus students share one IP; per-email/per-code limits stop guessing.
//  POST {phone, id}                 -> that one order only (mobile number AND order number must match)
//  POST {action:'otp', who}         -> who = email or 10-digit mobile. Mobile: code on WhatsApp (if set up), else on the email saved
//                                      with that mobile's orders. Email: code on that email.
//  POST {action:'login', who, code} -> {token, orders}
//  POST {action:'mine', token}      -> {orders}
import { json, sendMail, mailCustomer, telegram } from '../../lib/shop.js';
import { setStatus, storeReady, getOrder, listIds, getMany, publicView, limited, kv } from '../../lib/store.js';
import { newCode, codeHash, custToken, custEmail, maskEmail, maskPhone, waReady, waSendCode } from '../../lib/custauth.js';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Where the code goes: {key:'email:x' | 'phone:9..', via:'email'|'whatsapp', to}
async function target(env, who) {
  const w = String(who || '').trim().toLowerCase();
  if (EMAIL.test(w)) return { key: 'email:' + w.slice(0, 100), via: 'email', to: w.slice(0, 100) };
  const phone = w.replace(/\D/g, '').slice(-10); if (phone.length !== 10) return null;
  if (waReady(env)) return { key: 'phone:' + phone, via: 'whatsapp', to: phone };
  const os = await getMany(await listIds('phone:' + phone, 20)), email = (os.find(o => o.email) || {}).email;
  return email ? { key: 'email:' + email, via: 'email', to: email } : { key: '', via: 'none' };
}
const myOrders = async key => (await getMany(await listIds(key, 30))).map(publicView);
const shown = k => k.startsWith('email:') ? maskEmail(k.slice(6)) : maskPhone(k.slice(6));
export async function POST(req) {
  const env = process.env;
  if (!storeReady()) return json({ error: 'Order tracking is not set up yet. Please ask us on WhatsApp.' }, 503);
  let b; try { b = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (b.action === 'testnext') { // only for free TEST orders (Test item); lets anyone walk the status flow end to end
    if (await limited(req, 'testnext', 30, 600)) return json({ error: 'Too many tries.' }, 429);
    const o = await getOrder(String(b.id || '')); if (!o || !o.freeTest) return json({ error: 'Only TEST orders can be moved here.' }, 403);
    const deliv = /Delivery|outside/i.test(o.typeLabel || '');
    const flow = ['PLACED', 'CONFIRMED', 'PREPARING', deliv ? 'OUT_FOR_DELIVERY' : 'READY', 'DELIVERED'];
    const i = flow.indexOf(o.status); if (i < 0 || i === flow.length - 1) return json({ order: publicView(o), done: true });
    const n = await setStatus(o.id, flow[i + 1], 'test');
    const emailed = await mailCustomer(env, n).catch(() => false);
    try { await telegram(env, `TEST order ${o.id} → ${flow[i + 1]}`); } catch {}
    return json({ order: publicView(n), emailed });
  }
  if (b.action === 'otp') {
    if (await limited(req, 'otp', 40, 900)) return json({ error: 'Too many tries. Please wait 15 minutes.' }, 429);
    const t = await target(env, b.who);
    if (!t) return json({ error: 'Enter your email or 10-digit mobile number.' }, 400);
    if (t.via === 'none') return json({ error: 'No email is saved with this mobile number. Enter the email you ordered with, or use your order number below.' }, 404);
    const where = t.via === 'whatsapp' ? 'WhatsApp ' + maskPhone(t.to) : maskEmail(t.to);
    if (!(await listIds(t.key, 1)).length) return json({ ok: true, sentTo: where }); // don't reveal who has orders
    const n = await kv('INCR', 'otpn:' + t.key); if (n === 1) await kv('EXPIRE', 'otpn:' + t.key, 900);
    if (n > 3) return json({ error: 'Code already sent. Please check and try again, or wait 15 minutes.' }, 429);
    const code = newCode();
    await kv('SET', 'otp:' + t.key, JSON.stringify({ h: codeHash(env, t.key, code), t: 0 }), 'EX', 600);
    const ok = t.via === 'whatsapp' ? await waSendCode(env, t.to, code) : await sendMail({ ...env, ORDER_EMAIL_TO: t.to }, `${code} is your The Dolcetta login code`,
      `Your code to see your orders at The Dolcetta: ${code}\n\nIt works for 10 minutes. If you did not ask for it, ignore this email.\n\nThe Dolcetta – A Bake House, Pilani`);
    if (!ok) { // reason helps the shop fix setup; email addresses are stripped from it
      const reason = t.via === 'email' ? String(sendMail.last || (env.RESEND_API_KEY ? '' : 'RESEND_API_KEY missing')).replace(/[^\s"@]+@[^\s"]+/g, '[email]').slice(0, 220) : 'whatsapp';
      return json({ error: 'Could not send the code right now. Please try again in a minute, or track with your order number below.', reason }, 502);
    }
    return json({ ok: true, sentTo: where });
  }
  if (b.action === 'login') {
    if (await limited(req, 'otplogin', 100, 900)) return json({ error: 'Too many tries. Please wait 15 minutes.' }, 429);
    const t = await target(env, b.who), code = String(b.code || '').replace(/\D/g, '');
    const raw = t?.key ? await kv('GET', 'otp:' + t.key) : null;
    if (!raw) return json({ error: 'Code expired. Please ask for a new code.' }, 400);
    const st = JSON.parse(raw);
    if (st.t >= 5) { await kv('DEL', 'otp:' + t.key); return json({ error: 'Too many wrong codes. Please ask for a new code.' }, 400); }
    if (code.length !== 6 || codeHash(env, t.key, code) !== st.h) { st.t++; await kv('SET', 'otp:' + t.key, JSON.stringify(st), 'EX', 600); return json({ error: 'Wrong code. Please check and try again.' }, 400); }
    await kv('DEL', 'otp:' + t.key);
    return json({ token: custToken(env, t.key), email: shown(t.key), orders: await myOrders(t.key) });
  }
  if (b.action === 'mine') {
    const key = custEmail(env, b.token); if (!key || !/^(email|phone):/.test(key)) return json({ error: 'Please log in again.' }, 401);
    return json({ email: shown(key), orders: await myOrders(key) });
  }
  if (await limited(req, 'track', 300, 600)) return json({ error: 'Too many tries. Please wait a few minutes.' }, 429);
  const phone = String(b.phone || '').replace(/\D/g, '').slice(-10), id = String(b.id || '').trim().toUpperCase();
  const o = phone.length === 10 && /^DLC-[\d-]{4,12}$/.test(id) ? await getOrder(id) : null;
  if (!o || o.phone !== phone) return json({ error: 'No order found for this mobile number and order number.' }, 404);
  return json({ order: publicView(o), others: [] });
}
