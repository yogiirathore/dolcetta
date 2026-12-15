// Quick status check: which features are configured (no secrets shown). Also tests that storage answers.
import { json, rzpReady, rzpKeyOk, keyId, keySecret, keysSwapped, rzp, mailReady } from '../lib/shop.js';
import { storeReady, listIds } from '../lib/store.js';
import { users } from '../lib/auth.js';
export async function GET() {
  let store = storeReady() ? 'configured' : 'missing';
  if (store === 'configured') { try { await listIds('orders:all', 1); store = 'ok'; } catch (e) { store = 'error'; } }
  let rzpAuth = 'skipped';
  if (rzpReady(process.env)) { try { await rzp(process.env, '/orders?count=1'); rzpAuth = 'ok'; } catch (e) { rzpAuth = String(e.message || '').includes(' 401') ? 'wrong_secret' : 'error'; } }
  const id = keyId(process.env); const raw = String(process.env.RAZORPAY_KEY_ID || '');
  return json({ razorpay: rzpReady(process.env) ? (id.startsWith('rzp_live') ? 'live' : 'test') : (raw && !id ? 'key_id_wrong' : 'missing'), storage: store, adminKey: process.env.ADMIN_KEY ? 'set' : 'missing', orderEmail: mailReady(process.env) ? 'set' : 'missing', crmLogins: users().size, rzpAuth, keysSwapped: keysSwapped(process.env), secretSet: !!keySecret(process.env) });
}
