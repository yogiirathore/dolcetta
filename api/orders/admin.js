// Shop: GET lists recent orders, POST {id, status} updates one. Needs header x-admin-key = ADMIN_KEY env var.
import { json, safeEq, mailCustomer } from '../../lib/shop.js';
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
  try { const o = await setStatus(String(b.id), String(b.status)); if (o) await mailCustomer(process.env, o); return o ? json({ ok: true, order: o, emailed: !!(o.email && process.env.RESEND_API_KEY) }) : json({ error: 'Not found' }, 404); }
  catch { return json({ error: 'Bad status' }, 400); }
}
