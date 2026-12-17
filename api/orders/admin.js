// Shop CRM API.
//  POST {action:'login', user, pass}        -> {token, user}            (no auth; rate limited)
//  GET                                       -> orders, enquiries, settings  (auth)
//  POST {id, status}                         -> update order status, emails the customer if they gave an email
//  POST {action:'note', id, note}            -> staff note on an order
//  POST {action:'enq', id, status}           -> update a party/stall enquiry
//  POST {action:'testmail'}                  -> sends a test order email
// Auth: header "authorization: Bearer <token>" from login, or legacy "x-admin-key: ADMIN_KEY".
import { json, mailCustomer, sendMail, mailReady, clean } from '../../lib/shop.js';
import { storeReady, kv, listIds, getMany, getOrder, putOrder, setStatus, STATUSES, listEnq, getEnq, putEnq, ENQ_STATUSES } from '../../lib/store.js';
import { login, whoami, users } from '../../lib/auth.js';
const ip = req => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
export async function GET(req) {
  const u = whoami(req); if (!u) return json({ error: 'Please log in again' }, 401);
  if (!storeReady()) return json({ error: 'Storage not set up' }, 503);
  const [orders, enquiries] = await Promise.all([listIds('orders:all', 500).then(getMany), listEnq(200).catch(() => [])]);
  return json({ user: u, orders, enquiries, statuses: STATUSES, enqStatuses: ENQ_STATUSES, mail: !!process.env.RESEND_API_KEY, orderEmailTo: process.env.ORDER_EMAIL_TO || '' });
}
export async function POST(req) {
  let b; try { b = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (b.action === 'login') {
    if (!users().size) return json({ error: 'No logins set up yet. Add CRM_USERS in Vercel.' }, 503);
    const k = 'login:' + ip(req);
    if (storeReady()) { try { const n = await kv('INCR', k); if (n === 1) await kv('EXPIRE', k, 900); if (n > 10) return json({ error: 'Too many tries. Wait 15 minutes.' }, 429); } catch {} }
    const token = login(process.env, b.user, b.pass);
    if (!token) return json({ error: 'Wrong username or password' }, 401);
    if (storeReady()) { try { await kv('DEL', k); } catch {} }
    return json({ token, user: String(b.user).trim().toLowerCase() });
  }
  const u = whoami(req); if (!u) return json({ error: 'Please log in again' }, 401);
  if (b.action === 'testmail') {
    if (!mailReady(process.env)) { const e = process.env; return json({ ok: false, error: !e.RESEND_API_KEY ? 'RESEND_API_KEY is missing in Vercel' : !String(e.RESEND_API_KEY).includes('re_') ? 'RESEND_API_KEY in Vercel is not a Resend key. Create a new key in Resend (it starts with re_), paste it, Save, Redeploy.' : 'ORDER_EMAIL_TO is missing in Vercel' }); }
    const ok = await sendMail(process.env, 'Test email from thedolcetta.com', `This is a test from your website.\nOrder emails will arrive here at ${process.env.ORDER_EMAIL_TO}.\nSent by ${u}, ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`);
    return json({ ok, to: process.env.ORDER_EMAIL_TO, error: ok ? '' : sendMail.last || 'send failed' });
  }
  if (!storeReady()) return json({ error: 'Storage not set up' }, 503);
  if (b.action === 'note') {
    const o = await getOrder(String(b.id)); if (!o) return json({ error: 'Not found' }, 404);
    o.staffNote = clean(b.note, 500); o.history = o.history || []; await putOrder(o); return json({ ok: true, order: o });
  }
  if (b.action === 'enq') {
    const e = await getEnq(String(b.id)); if (!e) return json({ error: 'Not found' }, 404);
    if (!ENQ_STATUSES.includes(b.status)) return json({ error: 'Bad status' }, 400);
    e.status = b.status; (e.history ||= []).push({ s: b.status, at: Date.now(), by: u }); await putEnq(e); return json({ ok: true, enquiry: e });
  }
  try {
    const o = await setStatus(String(b.id), String(b.status), u);
    if (!o) return json({ error: 'Not found' }, 404);
    const emailed = await mailCustomer(process.env, o);
    return json({ ok: true, order: o, emailed });
  } catch { return json({ error: 'Bad status' }, 400); }
}
