// Customer login for "My orders": a 6-digit code sent to the email they ordered with. Token lasts 30 days.
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
const key = env => 'cust|' + (env.CRM_SECRET || '') + '|' + (env.ADMIN_KEY || '') + '|' + (env.RAZORPAY_KEY_SECRET || '');
const sig = (env, s) => createHmac('sha256', key(env)).update(s).digest('base64url');
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export const newCode = () => String(randomInt(0, 1e6)).padStart(6, '0');
export const codeHash = (env, email, code) => sig(env, 'otp|' + email + '|' + code);
export function custToken(env, who) { const b = Buffer.from(JSON.stringify({ e: who, exp: Date.now() + 30 * 864e5 })).toString('base64url'); return b + '.' + sig(env, b); }
export function custEmail(env, t) {
  const [b, s] = String(t || '').split('.'); if (!b || !s || !eq(s, sig(env, b))) return null;
  try { const d = JSON.parse(Buffer.from(b, 'base64url').toString()); return d.exp > Date.now() ? d.e : null; } catch { return null; }
}
export const maskEmail = e => { const [u, d] = String(e).split('@'); return (u.length <= 2 ? u[0] + '*' : u.slice(0, 2) + '*'.repeat(Math.min(6, u.length - 2))) + '@' + d; };
// WhatsApp OTP through Meta WhatsApp Cloud API (paid per message). Env: WA_TOKEN, WA_PHONE_ID, optional WA_OTP_TEMPLATE (default login_code), WA_OTP_LANG (default en).
export const waReady = env => !!(env.WA_TOKEN && env.WA_PHONE_ID);
export async function waSendCode(env, phone, code) {
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${env.WA_PHONE_ID}/messages`, { method: 'POST', headers: { authorization: `Bearer ${env.WA_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: '91' + phone, type: 'template', template: { name: env.WA_OTP_TEMPLATE || 'login_code', language: { code: env.WA_OTP_LANG || 'en' },
        components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }, { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] }] } }) });
    if (!r.ok) console.error('whatsapp', r.status, (await r.text().catch(() => '')).slice(0, 300));
    return r.ok;
  } catch (e) { console.error(e); return false; }
}
export const maskPhone = p => '******' + String(p).slice(-4);
