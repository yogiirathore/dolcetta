import { json, rzpReady } from '../../lib/shop.js';
export function GET() {
  const env = process.env;
  return json({ enabled: rzpReady(env), key_id: rzpReady(env) ? env.RAZORPAY_KEY_ID : '', test: String(env.RAZORPAY_KEY_ID || '').startsWith('rzp_test') });
}
