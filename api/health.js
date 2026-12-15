// Quick status check: which features are configured (no secrets shown). Also tests that storage answers.
import { json, rzpReady } from '../lib/shop.js';
import { storeReady, listIds } from '../lib/store.js';
export async function GET() {
  let store = storeReady() ? 'configured' : 'missing';
  if (store === 'configured') { try { await listIds('orders:all', 1); store = 'ok'; } catch (e) { store = 'error'; } }
  const id = process.env.RAZORPAY_KEY_ID || '';
  return json({ razorpay: rzpReady(process.env) ? (id.startsWith('rzp_live') ? 'live' : 'test') : 'missing', storage: store, adminKey: process.env.ADMIN_KEY ? 'set' : 'missing' });
}
