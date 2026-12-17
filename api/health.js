// Quick status check: which features are configured (no secrets shown). Also tests that storage answers.
import { json, rzpReady, rzpKeyOk, keyId, keySecret, keysSwapped, rzp, mailReady } from '../lib/shop.js';
import { storeReady, listIds } from '../lib/store.js';
import { users } from '../lib/auth.js';
export async function GET(req) {
  const diagOn = new URL(req.url).searchParams.get('diag') === '1';
  let store = storeReady() ? 'configured' : 'missing';
  if (store === 'configured') { try { await listIds('orders:all', 1); store = 'ok'; } catch (e) { store = 'error'; } }
  let rzpAuth = 'skipped';
  if (rzpReady(process.env)) { try { await rzp(process.env, '/orders?count=1'); rzpAuth = 'ok'; } catch (e) { rzpAuth = String(e.message || '').includes(' 401') ? 'wrong_secret' : 'error'; } }
  let methods = 'skipped';
  if (rzpAuth === 'ok') { try { const m = await rzp(process.env, '/methods?key_id=' + keyId(process.env)); methods = { upi: !!m.upi, upi_intent: !!m.upi_intent || (m.upi_intent_apps||[]).length>0 || undefined, card: !!m.card, netbanking: !!m.netbanking, wallet: !!m.wallet, upi_config: m.upi_config, upi_type: m.upi_type, app: m.app, keys: Object.keys(m).filter(k => m[k] === true || (typeof m[k]==='object' && m[k] && Object.keys(m[k]).length)).slice(0, 30) }; } catch (e) { methods = 'error ' + String(e.message || '').slice(0, 80); } }
  let diag;
  if (diagOn && rzpAuth === 'ok') {
    diag = {};
    try { const r = await fetch('https://api.razorpay.com/v1/preferences?key_id=' + keyId(process.env) + '&currency=INR'); const p = await r.json(); const m = p.methods || {};
      diag.checkoutPrefs = { status: r.status, upi: m.upi, upi_intent: m.upi_intent, upi_type: m.upi_type, card: m.card, netbanking: !!m.netbanking, wallet: !!m.wallet, mode: p.mode, features: p.features, options_keys: Object.keys(p).slice(0, 40), error: p.error?.description }; } catch (e) { diag.checkoutPrefs = 'error ' + String(e.message).slice(0, 80); }
    try { const l = await rzp(process.env, '/payment_links?count=3'); diag.links = (l.payment_links || []).map(x => ({ id: x.id, status: x.status, upi_link: x.upi_link, amount: x.amount, paid: x.amount_paid, created: x.created_at, payments: (x.payments || []).length })); } catch (e) { diag.links = 'error ' + String(e.message).slice(0, 120); }
    try { const ps = await rzp(process.env, '/payments?count=8'); diag.payments = (ps.items || []).map(x => ({ status: x.status, method: x.method, amount: x.amount, upi_flow: x.upi?.flow, err: x.error_code, reason: x.error_reason, desc: x.error_description, step: x.error_step, src: x.error_source, created: x.created_at })); } catch (e) { diag.payments = 'error ' + String(e.message).slice(0, 120); }
  }
  const id = keyId(process.env); const raw = String(process.env.RAZORPAY_KEY_ID || '');
  return json({ razorpay: rzpReady(process.env) ? (id.startsWith('rzp_live') ? 'live' : 'test') : (raw && !id ? 'key_id_wrong' : 'missing'), storage: store, adminKey: process.env.ADMIN_KEY ? 'set' : 'missing', orderEmail: mailReady(process.env) ? 'set' : 'missing', crmLogins: users().size, rzpAuth, keysSwapped: keysSwapped(process.env), secretSet: !!keySecret(process.env), methods, diag });
}
