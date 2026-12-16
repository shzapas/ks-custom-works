import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/api/booking.js';
const origin = 'https://final-release.ks-custom-works-cinema.pages.dev';
const booking = {service:'body',vehicle:'Легковой',slot:'Утром'};
const result = {chat:{id:-1,title:'KS Custom Works | Заявки'},from:{username:'KS_Custom_Works_Leads_bot'},message_id:1};
function send(input=booking, source=origin) {
  const body = JSON.stringify(input);
  const request = new Request(origin+'/api/booking',{method:'POST',body,headers:{
    Origin:source,'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(body)),
    'CF-Connecting-IP':'192.0.2.1'}});
  return onRequest({request,env:{KS_BOOKING:JSON.stringify({chat:'-1',token:'fake'})}});
}
globalThis.caches = {default:{match:async()=>false,put:async()=>{}}};
test('reject arbitrary text, contact data and other origins',async()=>{
  assert.equal((await send({...booking,phone:'123'})).status,400);
  assert.equal((await send({...booking,service:'constructor'})).status,400);
  assert.equal((await send(booking,'https://example.com')).status,403);
});
test('only confirm delivery to the expected group',async()=>{
  for (const change of [{chat:{id:123}}, {message_id:0}, {from:{}}]) {
    globalThis.fetch=async()=>Response.json({ok:true,result:{...result,...change}});
    assert.equal((await send()).status,502);
  }
  globalThis.fetch=async()=>Response.json({ok:true,result});
  assert.equal((await (await send()).json()).delivered,true);
});
test('no false success or error details on network failure',async()=>{
  globalThis.fetch=async()=>{throw Error('fake')};
  assert.deepEqual(await (await send()).json(),{delivered:false,stage:'transport'});
});
test('edge cooldown',async()=>{
  caches.default.match=async()=>true;
  assert.equal((await send()).status,429);
});
