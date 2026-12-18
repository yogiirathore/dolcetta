// Quick status check: which features are configured (no secrets shown). Also tests that storage answers.
import { sendMail, tgToken, tgChat, json, rzpReady, rzpKeyOk, keyId, keySecret, keysSwapped, rzp, mailReady } from '../lib/shop.js';
import { storeReady, listIds, limited } from '../lib/store.js';
import { users } from '../lib/auth.js';
export async function GET(req) {
  let store = storeReady() ? 'configured' : 'missing';
  if (store === 'configured') { try { await listIds('orders:all', 1); store = 'ok'; } catch (e) { store = 'error'; } }
  let rzpAuth = 'skipped';
  if (rzpReady(process.env)) { try { await rzp(process.env, '/orders?count=1'); rzpAuth = 'ok'; } catch (e) { rzpAuth = String(e.message || '').includes(' 401') ? 'wrong_secret' : 'error'; } }
  let methods = 'skipped';
  if (rzpAuth === 'ok') { try { const m = await rzp(process.env, '/methods?key_id=' + keyId(process.env)); methods = { upi: !!m.upi, upi_intent: !!m.upi_intent || (m.upi_intent_apps||[]).length>0 || undefined, card: !!m.card, netbanking: !!m.netbanking, wallet: !!m.wallet, upi_config: m.upi_config, upi_type: m.upi_type, app: m.app, keys: Object.keys(m).filter(k => m[k] === true || (typeof m[k]==='object' && m[k] && Object.keys(m[k]).length)).slice(0, 30) }; } catch (e) { methods = 'error ' + String(e.message || '').slice(0, 80); } }
  // ?mailtest=1 sends one email to Resend's own test inbox (no customer data) and reports Resend's answer.
  let mailtest;
  if (req && new URL(req.url).searchParams.get('mailtest') === '1') {
    if (await limited(req, 'mailtest', 5, 3600)) mailtest = 'rate limited';
    else { const ok = await sendMail({ ...process.env, ORDER_EMAIL_TO: 'delivered@resend.dev' }, 'Dolcetta mail test', 'Test from /api/health');
      mailtest = { ok, keyShape: (() => { const r = String(process.env.RESEND_API_KEY || ''); return { startsRe: /^\s*re_/.test(r), len: r.length, cleanedLen: (r.match(/re_[A-Za-z0-9_]+/) || [''])[0].length }; })(), from: process.env.ORDER_EMAIL_FROM ? 'custom: ' + String(process.env.ORDER_EMAIL_FROM).replace(/^[^<]*</, '<').replace(/<[^@>]*@/, '<…@') : 'default <orders@thedolcetta.com>', resend: ok ? '' : String(sendMail.last || '').replace(/[^\s"@]+@[^\s"]+/g, '[email]').slice(0, 300) }; }
  }
  let telegram = tgToken(process.env) ? 'waiting: add the bot to the staff group and send hi' : (Object.keys(process.env).some(k => /TELEGRAM|TG_|BOT/i.test(k)) ? 'token_wrong' : 'missing');
  let tgInfo;
  if (tgToken(process.env)) { try { if (await tgChat(process.env)) telegram = 'connected'; } catch {}
    if (telegram !== 'connected') { try { const t = tgToken(process.env); const me = await (await fetch(`https://api.telegram.org/bot${t}/getMe`)).json();
      const up = await (await fetch(`https://api.telegram.org/bot${t}/getUpdates`)).json();
      tgInfo = { botOk: !!me.ok, bot: me.result?.username || me.description || '', updatesOk: !!up.ok, updatesError: up.ok ? '' : String(up.description || ''), updates: (up.result || []).length,
        chats: (up.result || []).map(u => (u.my_chat_member || u.message || u.channel_post || {}).chat?.type).filter(Boolean) };
      if (!up.ok && /webhook/i.test(up.description || '')) { await fetch(`https://api.telegram.org/bot${t}/deleteWebhook`); tgInfo.fixed = 'removed old webhook, open this page again'; }
    } catch (e) { tgInfo = { error: String(e).slice(0, 120) }; } } }
  const id = keyId(process.env); const raw = String(process.env.RAZORPAY_KEY_ID || '');
  return json({ razorpay: rzpReady(process.env) ? (id.startsWith('rzp_live') ? 'live' : 'test') : (raw && !id ? 'key_id_wrong' : 'missing'), storage: store, adminKey: process.env.ADMIN_KEY ? 'set' : 'missing', orderEmail: mailReady(process.env) ? 'set' : 'missing', crmLogins: users().size, rzpAuth, keysSwapped: keysSwapped(process.env), secretSet: !!keySecret(process.env), methods, mailtest, telegram, tgInfo });
}
