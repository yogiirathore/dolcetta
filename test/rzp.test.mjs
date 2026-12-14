// Offline tests: pricing, signature check, and the full order -> verify flow with Razorpay mocked.
import assert from 'node:assert/strict';
import { priceCart, checkoutSig, hmacHex } from '../lib/shop.js';
import MENU from '../lib/menu.js';

const ids = Object.keys(MENU), plain = ids.find(i => MENU[i].p !== undefined), sized = ids.find(i => MENU[i].p === undefined);
let c = priceCart({ items: [{ id: plain, q: 2 }], type: 'pilani' });
assert.equal(c.subtotal, MENU[plain].p * 2);
assert.equal(c.fee, c.subtotal < 500 ? 50 : 0);
c = priceCart({ items: [{ id: sized, q: 1, sz: 'L' }], type: 'pickup' });
assert.equal(c.grand, MENU[sized].l);
assert.throws(() => priceCart({ items: [{ id: 'nope', q: 1 }] }));
assert.throws(() => priceCart({ items: [{ id: plain, q: 0 }] }));
assert.throws(() => priceCart({ items: [] }));
assert.ok(checkoutSig('sec', 'order_1', 'pay_1', hmacHex('sec', 'order_1|pay_1')));
assert.ok(!checkoutSig('sec', 'order_1', 'pay_1', hmacHex('sec', 'order_1|pay_2')));

// mocked Razorpay API
process.env.RAZORPAY_KEY_ID = 'rzp_test_x'; process.env.RAZORPAY_KEY_SECRET = 'shh';
const orders = {}, payments = {};
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.endsWith('/v1/orders') && init.method === 'POST') { const b = JSON.parse(init.body); const o = { id: 'order_T1', ...b }; orders[o.id] = o; return new Response(JSON.stringify(o)); }
  let m = url.match(/\/v1\/orders\/(\w+)$/); if (m) return new Response(JSON.stringify(orders[m[1]]));
  m = url.match(/\/v1\/payments\/(\w+)$/); if (m) return new Response(JSON.stringify(payments[m[1]]));
  throw new Error('unexpected fetch ' + url);
};
const { POST: createOrder } = await import('../api/rzp/order.js');
const { POST: verify } = await import('../api/rzp/verify.js');
const req = b => new Request('http://x/', { method: 'POST', body: JSON.stringify(b) });
let r = await createOrder(req({ ref: 'DLC-1412-1234', items: [{ id: plain, q: 1 }], type: 'pickup', customer: { name: 'Rahul', phone: '9876543210' } }));
let d = await r.json();
assert.equal(r.status, 200); assert.equal(d.amount, MENU[plain].p * 100); assert.equal(orders.order_T1.notes.phone, '9876543210');
r = await createOrder(req({ items: [{ id: plain, q: 1 }], type: 'pilani', customer: { name: 'R', phone: '9876543210' } }));
assert.equal(r.status, 400, 'delivery needs address');
payments.pay_ok = { id: 'pay_ok', order_id: 'order_T1', amount: d.amount, status: 'captured' };
payments.pay_low = { id: 'pay_low', order_id: 'order_T1', amount: d.amount - 100, status: 'captured' };
const sig = p => hmacHex('shh', 'order_T1|' + p);
d = await (await verify(req({ razorpay_order_id: 'order_T1', razorpay_payment_id: 'pay_ok', razorpay_signature: sig('pay_ok') }))).json();
assert.equal(d.paid, true); assert.equal(d.ref, 'DLC-1412-1234');
d = await (await verify(req({ razorpay_order_id: 'order_T1', razorpay_payment_id: 'pay_low', razorpay_signature: sig('pay_low') }))).json();
assert.equal(d.paid, false, 'wrong amount is not paid');
r = await verify(req({ razorpay_order_id: 'order_T1', razorpay_payment_id: 'pay_ok', razorpay_signature: 'bad' }));
assert.equal(r.status, 400, 'bad signature rejected');
console.log('All Razorpay tests passed.');
