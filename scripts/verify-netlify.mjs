// Run only for an explicitly requested synthetic Telegram check in GitHub Actions.
import booking from '../netlify/functions/booking.mjs';

const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
const title = 'KS Custom Works | Заявки';
const original = globalThis.fetch;
const base = 'https://api.telegram.org/bot' + token + '/';
async function telegram(method, body) {
  const response = await original(base + method, {method:'POST', redirect:'error',
    headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal:AbortSignal.timeout(10000)});
  const data = await response.json();
  if (!data.ok) throw Error();
  return data.result;
}

async function verify() {
  if (!token || !/^-\d+$/.test(process.env.TELEGRAM_CHAT_ID)) throw Error();
  process.env.TELEGRAM_BOT_TOKEN = token;
  const bot = await telegram('getMe',{});
  if (bot.username.toLowerCase() !== 'ks_custom_works_leads_bot') throw Error();
  let migration;
  // Only retry a rejected send if Telegram explicitly signals a chat migration.
  globalThis.fetch = async (url, opts) => {
    const response = await original(url, opts);
    if (response.status === 400) {
      migration = (await response.clone().json()).parameters?.migrate_to_chat_id;
    }
    return response;
  };
  for (let attempt=0; attempt<2; attempt++) {
    const chat = process.env.TELEGRAM_CHAT_ID;
    const group = await telegram('getChat',{chat_id:chat});
    if (String(group.id)!==chat || group.title!==title || !['group','supergroup'].includes(group.type)) throw Error();
    const origin='https://kscustomworks.netlify.app';
    const result = await booking(new Request(origin+'/api/booking',{
      method:'POST', headers:{origin,'Content-Type':'application/json'},
      body:JSON.stringify({test:true,vehicle:'Легковой',service:'service-body',slot:'Утром'})
    }));
    const data = await result.json();
    if (result.ok && data.delivered === true) {
      console.log('Verified synthetic receipt',data.id);
      return;
    }
    if (!Number.isSafeInteger(migration) || migration>=0 || attempt!==0) throw Error();
    process.env.TELEGRAM_CHAT_ID = String(migration);
    console.log('Following Telegram-confirmed migration');
  }
}
verify().catch(()=>{console.error('Telegram confirmation failed');process.exitCode=1;});
