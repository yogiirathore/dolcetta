import { json, rzpReady, keyId } from '../../lib/shop.js';
export function GET() {
  const env = process.env;
  return json({ enabled: rzpReady(env), key_id: rzpReady(env) ? keyId(env) : '', test: keyId(env).startsWith('rzp_test') });
}
