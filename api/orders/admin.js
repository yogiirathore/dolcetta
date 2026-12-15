// Shop: GET lists recent orders, POST {id, status} updates one. Needs header x-admin-key = ADMIN_KEY env var.
import { json, safeEq, mailCustomer, sendMail, mailReady } from '../../lib/shop.js';
import { storeReady, listIds, getMany, setStatus, STATUSES } from '../../lib/store.js';
const ok = req => process.env.ADMIN_KEY && safeEq(req.headers.get('x-admin-key') || '', process.env.ADMIN_KEY);
export async function GET(req) {
  if (!ok(req)) return json({ error: 'Wrong password' }, 401);
  if (!storeReady()) return json({ error: 'Storage not set up' }, 503);
  return json({ orders: await getMany(await listIds('orders:all', 100)), statuses: STATUSES, mail: !!process.env.RESEND_API_KEY });
}
export async function POST(req) {
  if (!ok(req)) return json({ error: 'Wrong password' }, 401);
  let b; try { b = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (b.action === 'testmail') {
    if (!mailReady(process.env)) return json({ ok: false, error: 'RESEND_API_KEY or ORDER_EMAIL_TO missing in Vercel' });
    const ok = await sendMail(process.env, 'Test email from thedolcetta.com', `This is a test from your website.\nOrder emails will arrive here at ${process.env.ORDER_EMAIL_TO}.\nSent ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`);
    return json({ ok, to: process.env.ORDER_EMAIL_TO, error: ok ? '' : sendMail.last || 'send failed' });
  }
  try { const o = await setStatus(String(b.id), String(b.status)); if (o) await mailCustomer(process.env, o); return o ? json({ ok: true, order: o, emailed: !!(o.email && process.env.RESEND_API_KEY) }) : json({ error: 'Not found' }, 404); }
  catch { return json({ error: 'Bad status' }, 400); }
}
