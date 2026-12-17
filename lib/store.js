// Order storage in Upstash Redis (Vercel Marketplace → Storage → Upstash Redis, free plan).
// Vercel adds the env vars automatically: KV_REST_API_URL/KV_REST_API_TOKEN or UPSTASH_REDIS_REST_URL/UPSTASH_REDIS_REST_TOKEN.
// Vercel may add a custom prefix (e.g. DOLCETTA_KV_REST_API_URL), so find any *KV_REST_API_URL / *REDIS_REST_URL.
const pick = (...suffixes) => { const e = process.env; for (const s of suffixes) { if (e[s]) return e[s]; const k = Object.keys(e).find(k => k.endsWith('_' + s)); if (k && e[k]) return e[k]; } return ''; };
const url = () => pick('UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL');
const tok = () => pick('UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_TOKEN');
export const storeReady = () => !!(url() && tok());
async function cmd(...args) {
  const r = await fetch(url(), { method: 'POST', headers: { authorization: `Bearer ${tok()}`, 'content-type': 'application/json' }, body: JSON.stringify(args) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error('store ' + (d.error || r.status));
  return d.result;
}
export const kv = cmd;
// Party hall / event stall enquiries
export async function putEnq(e, isNew = false) { e.updatedAt = Date.now(); await cmd('SET', 'enq:' + e.id, JSON.stringify(e), 'EX', 60 * 60 * 24 * 365); if (isNew) { await cmd('LPUSH', 'enq:all', e.id); await cmd('LTRIM', 'enq:all', 0, 299); } return e; }
export async function getEnq(id) { const v = await cmd('GET', 'enq:' + id); return v ? JSON.parse(v) : null; }
export async function listEnq(n = 200) { const ids = (await cmd('LRANGE', 'enq:all', 0, n - 1)) || []; if (!ids.length) return []; const v = await cmd('MGET', ...ids.map(i => 'enq:' + i)); return v.filter(Boolean).map(x => JSON.parse(x)); }
export const ENQ_STATUSES = ['NEW', 'CONTACTED', 'BOOKED', 'CLOSED'];
export const STATUSES = ['PAYMENT_PENDING', 'PLACED', 'PAID', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'PAYMENT_FAILED'];
export async function getOrder(id) { const v = await cmd('GET', 'order:' + id); return v ? JSON.parse(v) : null; }
export async function putOrder(o, isNew = false) {
  o.updatedAt = Date.now();
  await cmd('SET', 'order:' + o.id, JSON.stringify(o), 'EX', 60 * 60 * 24 * 180);
  if (isNew) {
    await cmd('LPUSH', 'orders:all', o.id); await cmd('LTRIM', 'orders:all', 0, 499);
    if (o.phone) { await cmd('LPUSH', 'phone:' + o.phone, o.id); await cmd('LTRIM', 'phone:' + o.phone, 0, 49); }
    if (o.email) { await cmd('LPUSH', 'email:' + o.email, o.id); await cmd('LTRIM', 'email:' + o.email, 0, 49); }
  }
  return o;
}
export async function listIds(key, n = 50) { return (await cmd('LRANGE', key, 0, n - 1)) || []; }
export async function getMany(ids) { if (!ids.length) return []; const v = await cmd('MGET', ...ids.map(i => 'order:' + i)); return v.filter(Boolean).map(x => JSON.parse(x)); }
export async function setStatus(id, status, by = 'shop') {
  const o = await getOrder(id); if (!o) return null;
  if (o.status === status) return o;
  if (!STATUSES.includes(status)) throw new Error('bad status');
  o.status = status; (o.history ||= []).push({ s: status, at: Date.now(), by });
  return putOrder(o);
}
// public view for customers: no internal fields
export const publicView = o => ({ id: o.id, status: o.status, at: o.at, items: o.lines, subtotal: o.subtotal, fee: o.fee, total: o.grand, type: o.typeLabel, when: o.when, history: (o.history || []).map(h => ({ s: h.s, at: h.at })), paidOnline: !!o.paymentId, test: !!o.freeTest });
// Simple per-IP limit (fails open if storage hiccups). Returns true when the caller is over the limit.
export async function limited(req, name, max, seconds) {
  const k = 'rl:' + name + ':' + ((req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x');
  try { const n = await cmd('INCR', k); if (n === 1) await cmd('EXPIRE', k, seconds); return n > max; } catch { return false; }
}
