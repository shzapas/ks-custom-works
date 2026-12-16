import services from '../../scripts/booking-services.json' with {type:'json'};

const origin = 'https://final-release.ks-custom-works-cinema.pages.dev';
const reply = (status, data = {delivered:false}) =>
  Response.json(data, {status, headers:{'Cache-Control':'no-store'}});

export async function onRequest({request, env}) {
  if (request.method !== 'POST') return reply(405);
  if (new URL(request.url).origin !== origin || request.headers.get('Origin') !== origin)
    return reply(403);
  if (request.headers.get('Content-Type') !== 'application/json' ||
      !(Number(request.headers.get('Content-Length') ?? Infinity) <= 512)) return reply(400);
  const input = await request.json().catch(() => null);
  if (!input || Object.keys(input).some(k => !['vehicle','slot','service','test'].includes(k)) ||
      typeof input.service !== 'string' || !Object.hasOwn(services, input.service) ||
      !['Легковой','Внедорожник','Минивэн','Другой'].includes(input.vehicle) ||
      !['В любое время','Утром','Днём','Вечером'].includes(input.slot) ||
      ('test' in input && input.test !== true)) return reply(400);

  let stage = 'configuration';
  try {
    const binding = env.KS_BOOKING;
    const {token, chat} = typeof binding === 'string' ? JSON.parse(binding) : binding;
    stage = 'cooldown';
    if (!token || !chat) return reply(503);
    // Best-effort cooldown per edge location. Never retain raw network addresses.
    const ip = request.headers.get('CF-Connecting-IP');
    if (!ip) return reply(403);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token + ':' + ip));
    const key = origin + '/_cooldown/' + [...new Uint8Array(digest)].join('-');
    const cache = caches.default;
    if (await cache.match(key)) return reply(429);
    await cache.put(key, new Response('1', {headers:{'Cache-Control':'public,max-age=60'}}));

    stage = 'message';
    const id = crypto.randomUUID().replaceAll('-', '').slice(0,10).toUpperCase();
    const text = [input.test ? 'ТЕСТ — без клиента' : 'Заявка на осмотр', '№' + id,
      services[input.service], input.vehicle, input.slot].join('\n');
    stage = 'transport';
    const response = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method:'POST', redirect:'manual', headers:{'Content-Type':'application/json'},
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
