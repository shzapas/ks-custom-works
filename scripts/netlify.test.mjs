import test from 'node:test';
import assert from 'node:assert/strict';
import booking, {config} from '../netlify/functions/booking.mjs';

const origin = 'https://kscustomworks-stability.netlify.app';
const input = {service:'body', vehicle:'Легковой', slot:'Утром'};
const group = {id:-42, title:'KS Custom Works | Заявки'};
const receipt = {chat:group, message_id:7, from:{username:'KS_Custom_Works_Leads_bot'}};
function send(data=input, source=origin, path='/api/booking') {
  return booking(new Request(origin+path, {method:'POST',
    headers:{origin:source,'content-type':'application/json'}, body:JSON.stringify(data)}));
}
process.env.TELEGRAM_BOT_TOKEN = 'fake';
delete process.env.TELEGRAM_CHAT_ID;
let calls = 0;
globalThis.fetch = async () => { calls++; throw Error('unexpected network call'); };
test('fail closed without the destination',async()=>{
  assert.equal((await send()).status,503);
  process.env.TELEGRAM_CHAT_ID = '-42';
});
test('reject other origins, alternate routes, personal data and oversized bodies',async()=>{
  assert.equal(config.path,'/api/booking');
  assert.equal((await send(input,'https://example.org')).status,403);
  assert.equal((await send(input,origin,'/.netlify/functions/booking')).status,403);
  assert.equal((await send({...input,phone:'123'})).status,400);
  assert.equal((await send({...input,service:'x'.repeat(513)})).status,400);
  assert.equal(calls,0);
});
test('reject incorrect receipts and Telegram errors',async()=>{
  for (const change of [{message_id:0},{from:{}},{chat:{...group,id:-1}},{chat:{...group,title:'wrong'}}]) {
    globalThis.fetch = async () => Response.json({ok:true,result:{...receipt,...change}});
    assert.equal((await send()).status,502);
  }
  globalThis.fetch = async () => {throw Error('sensitive');};
  assert.deepEqual(await (await send()).json(),{delivered:false,stage:'transport'});
});
test('verify the exact group and synthetic message',async()=>{
  let posted;
  globalThis.fetch = async (url,options) => {
    posted = JSON.parse(options.body);
    return Response.json({ok:true,result:receipt});
  };
  const data = await (await send({...input,test:true})).json();
  assert.equal(data.delivered,true);
  assert.match(data.id,/^[A-F0-9]{10}$/);
  assert.equal(posted.chat_id,group.id);
  assert.match(posted.text,/ТЕСТ — без клиента/);
  assert.ok(posted.text.includes(data.id));
});
test('Only the configured HTTPS site may preflight and submit',async()=>{
  const pages = 'https://example-lite.gitlab.io';
  const options = (source, name='content-type') => booking(new Request(origin+'/api/booking',{
    method:'OPTIONS',headers:{Origin:source,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':name}}));
  delete process.env.KS_SITE_ORIGIN;
  assert.equal((await options(pages)).status,403);
  for (const invalid of ['null','*','https://shzapas.github.io','https://*.gitlab.io',pages+'/x','http://example.web.app']) {
    process.env.KS_SITE_ORIGIN=invalid;
    assert.equal((await options(invalid)).status,403);
  }
  process.env.KS_SITE_ORIGIN=pages;
  assert.equal((await options('https://another.gitlab.io')).status,403);
  assert.equal((await options(pages+'.example.org')).status,403);
  assert.equal((await options(pages,'authorization')).status,403);
  const response=await options(pages);
  assert.equal(response.status,204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),pages);
  assert.equal((await send({...input,phone:'123'},pages)).status,400);
  globalThis.fetch = async () => Response.json({ok:true,result:receipt});
  const sent=await send(input,pages);
  assert.equal(sent.status,200);
  assert.equal(sent.headers.get('Access-Control-Allow-Origin'),pages);
  assert.equal(sent.headers.has('Access-Control-Allow-Credentials'),false);
  process.env.KS_SITE_ORIGIN='https://example.web.app';
  assert.equal((await options(pages)).status,403);
  assert.equal((await options(process.env.KS_SITE_ORIGIN)).status,204);
  delete process.env.KS_SITE_ORIGIN;
});
test('Pages accepts only an empty object, emits only a server-generated number', async () => {
  const pages = 'https://shzapas.github.io';
  delete process.env.KS_PAGES_NUMBER_ONLY;
  assert.equal((await send({},pages)).status,403);
  process.env.KS_PAGES_NUMBER_ONLY='true';
  const messages=[];
  globalThis.fetch=async (_,options)=>{
    messages.push(JSON.parse(options.body).text);
    return Response.json({ok:true,result:receipt});
  };
  assert.equal((await send({},pages+'.example.org')).status,403);
  for (const body of [input,{name:'test'},{phone:'123'},{notes:'test'},{test:true},[],null])
    assert.equal((await send(body,pages)).status,400);
  const response=await send({},pages);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),pages);
  const data=await response.json();
  assert.equal(data.delivered,true);
  assert.match(data.id,/^[A-F0-9]{10}$/);
  assert.deepEqual(messages,['№'+data.id]);
  delete process.env.KS_PAGES_NUMBER_ONLY;
});
