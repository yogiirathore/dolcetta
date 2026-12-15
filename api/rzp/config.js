// Tells the page whether Razorpay checkout is usable. Only "enabled" when Razorpay actually accepts the keys
// (checked against the API and cached for a few minutes), so a wrong secret never leaves customers stuck on a failing Pay button.
import { json, rzpReady, keyId, rzp } from '../../lib/shop.js';
let cache = { at: 0, ok: false, sig: '' };
export async function rzpWorks(env) {
  if (!rzpReady(env)) return false;
  const sig = keyId(env) + ':' + String(env.RAZORPAY_KEY_SECRET || '').length;
  if (cache.sig === sig && Date.now() - cache.at < (cache.ok ? 600000 : 60000)) return cache.ok;
  let ok = false; try { await rzp(env, '/orders?count=1'); ok = true; } catch (e) { ok = !/ 40[13]/.test(String(e.message)); }
  cache = { at: Date.now(), ok, sig };
  return ok;
}
export async function GET() {
  const env = process.env, on = await rzpWorks(env);
  return json({ enabled: on, key_id: on ? keyId(env) : '', test: keyId(env).startsWith('rzp_test') });
}
