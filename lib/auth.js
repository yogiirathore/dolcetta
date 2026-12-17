// Shop CRM login. Users come from the Vercel env var CRM_USERS, e.g. "owner:StrongPass1,staff:OtherPass2".
// Login returns a signed token (30 days). Removing a user from CRM_USERS or changing their password logs them out.
// The old single ADMIN_KEY still works as a header (x-admin-key) for compatibility.
import { createHmac, timingSafeEqual } from 'node:crypto';
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export function users(env = process.env) {
  const m = new Map();
  String(env.CRM_USERS || '').trim().replace(/^["']|["']$/g, '').split(/[,\n]/).map(s => s.trim()).filter(Boolean).forEach(p => { const i = p.indexOf(':'); if (i < 0) { m.set('admin', p); return; } if (i > 0) m.set(p.slice(0, i).trim().toLowerCase(), p.slice(i + 1).trim()); });
  return m;
}
const secret = env => (env.CRM_SECRET || '') + '|' + (env.ADMIN_KEY || '') + '|' + (env.CRM_USERS || '');
const b64 = s => Buffer.from(s).toString('base64url');
const sign = (env, body) => createHmac('sha256', secret(env)).update(body).digest('base64url');
export function login(env, user, pass) {
  const u = String(user || '').trim().toLowerCase(), p = users(env).get(u);
  if (!p || !eq(p, String(pass || '').trim())) return null;
  // token is tied to the password, so changing it in Vercel ends old sessions
  const body = b64(JSON.stringify({ u, exp: Date.now() + 30 * 864e5, ph: createHmac('sha256', 'pw').update(p).digest('base64url').slice(0, 10) }));
  return body + '.' + sign(env, body);
}
export function whoami(req, env = process.env) {
  const k = req.headers.get('x-admin-key') || '';
  if (env.ADMIN_KEY && k && eq(k, env.ADMIN_KEY)) return 'admin';
  const t = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const [body, sig] = t.split('.');
  if (!body || !sig || !eq(sig, sign(env, body))) return null;
  try {
    const d = JSON.parse(Buffer.from(body, 'base64url').toString());
    const p = users(env).get(d.u);
    if (!p || d.exp < Date.now() || d.ph !== createHmac('sha256', 'pw').update(p).digest('base64url').slice(0, 10)) return null;
    return d.u;
  } catch { return null; }
}
