import services from '../../scripts/booking-services.json' with {type:'json'};

export const config = {
  path: '/api/booking',
  rateLimit: {windowLimit: 1, windowSize: 60, aggregateBy: ['ip', 'domain']}
};
const staging = 'https://kscustomworks-stability.netlify.app';
const origin = process.env.URL === staging ? staging : 'https://kscustomworks.netlify.app';
const reply = (status, data = {delivered:false}) =>
  Response.json(data, {status, headers:{'Cache-Control':'no-store'}});

export default async function booking(request) {
  if (request.method !== 'POST') return reply(405);
  if (new URL(request.url).pathname !== config.path || new URL(request.url).origin !== origin || request.headers.get('Origin') !== origin)
    return reply(403);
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
  if (!input || Object.keys(input).some(k => !['vehicle','slot','service','test'].includes(k)) ||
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
    const text = [input.test ? 'ТЕСТ — без клиента' : 'Заявка на осмотр', '№' + id,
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
