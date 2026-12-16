import services from '../../scripts/booking-services.json' with {type:'json'};

export const config = {
  path: '/api/booking',
  rateLimit: {windowLimit: 2, windowSize: 60, aggregateBy: ['ip', 'domain']}
};
const origin = 'https://kscustomworks-stability.netlify.app';
// One dedicated static site, configured only after the owner has claimed its hostname.
function approvedSite(source) {
  const site = process.env.KS_SITE_ORIGIN;
  return !!site && source === site &&
    /^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:gitlab\.io|web\.app)$/.test(site);
}

export default async function booking(request) {
  const source = request.headers.get('Origin');
  const url = new URL(request.url);
  const numberOnly = source === 'https://shzapas.github.io' && process.env.KS_PAGES_NUMBER_ONLY === 'true';
  const allowed = numberOnly || source === origin || approvedSite(source);
  const headers = {'Cache-Control':'no-store', Vary:'Origin'};
  const reply = (status, data = {delivered:false}) => Response.json(data, {status, headers});
  if (request.method !== 'POST' && request.method !== 'OPTIONS') return reply(405);
  if (!allowed || url.pathname !== config.path || url.origin !== origin) return reply(403);
  headers['Access-Control-Allow-Origin'] = source;
  if (request.method === 'OPTIONS') {
    if (request.headers.get('Access-Control-Request-Method') !== 'POST' ||
        request.headers.get('Access-Control-Request-Headers')?.toLowerCase() !== 'content-type') return reply(403);
    return new Response(null, {status:204, headers:{...headers,
      'Access-Control-Allow-Methods':'POST', 'Access-Control-Allow-Headers':'Content-Type',
      'Access-Control-Max-Age':'600'}});
  }
  if (request.headers.get('Content-Type') !== 'application/json' ||
      Number(request.headers.get('Content-Length')) > 512) return reply(400);
  // Netlify may omit content-length when forwarding a request.
  const body = await request.arrayBuffer();
  if (body.byteLength > 512) return reply(400);
  let input;
  try {
    input = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return reply(400);
  }
  if (numberOnly) {
    // No customer fields, identifiers or message text are accepted from Pages.
    if (new TextDecoder().decode(body) !== '{}') return reply(400);
  } else if (!input || Object.keys(input).some(k => !['vehicle','slot','service','test'].includes(k)) ||
      typeof input.service !== 'string' || !Object.hasOwn(services, input.service) ||
      !['Легковой','Внедорожник','Минивэн','Другой'].includes(input.vehicle) ||
      !['В любое время','Утром','Днём','Вечером'].includes(input.slot) ||
      ('test' in input && input.test !== true)) return reply(400);

  let stage = 'configuration';
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chat = process.env.TELEGRAM_CHAT_ID;
    if (!token || !/^-[0-9]+$/.test(chat) || !Number.isSafeInteger(Number(chat))) return reply(503);

    stage = 'message';
    const id = crypto.randomUUID().replaceAll('-', '').slice(0,10).toUpperCase();
    const text = numberOnly ? '№' + id : [input.test ? 'ТЕСТ — без клиента' : 'Заявка на осмотр', '№' + id,
      services[input.service], input.vehicle, input.slot].join('\n');
    stage = 'transport';
    const response = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method:'POST', redirect:'manual', signal:AbortSignal.timeout(10000), headers:{'Content-Type':'application/json'},
      body:JSON.stringify({chat_id:Number(chat), text})
    });
    stage = 'telegram';
    if (!response.ok) return reply(502, {delivered:false, stage, status:response.status});
    const {ok, result} = await response.json();
    if (ok !== true || String(result?.chat?.id) !== String(chat) ||
        result.chat.title !== 'KS Custom Works | Заявки' ||
        result.from?.username?.toLowerCase() !== 'ks_custom_works_leads_bot' ||
        !Number.isSafeInteger(result.message_id) || result.message_id <= 0) return reply(502, {delivered:false, stage:'receipt'});
    return reply(200, {delivered:true, id});
  } catch (error) {
    if (stage === 'transport' && error instanceof TypeError) stage = 'request';
    return reply(502, {delivered:false, stage});
  }
}
