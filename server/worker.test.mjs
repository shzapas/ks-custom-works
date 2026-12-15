import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from './worker.mjs';
test('worker routes, disabled mode, persistent queue and scheduled delivery',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 const env={ACCEPT_LEADS:'false',TELEGRAM_BOT_TOKEN:'fake',TELEGRAM_CHAT_ID:'-123',ASSETS:{fetch:()=>new Response('site')},DB:{prepare(sql){return {bind(...args){return {run:async()=>db.prepare(sql).run(...args),first:async()=>db.prepare(sql).get(...args)}}}}}};
 const x={id:crypto.randomUUID(),name:'Synthetic',phone:'+70000000000',vehicle:'Test car',service:'body',notes:'Synthetic only',consent:true};
 const req=()=>new Request('https://example.test/api/appointments',{method:'POST',headers:{Origin:'https://example.test','Content-Type':'application/json'},body:JSON.stringify(x)});
 const original=globalThis.fetch;
 try{
 assert.equal(await (await worker.fetch(new Request('https://example.test/'),env)).text(),'site');
 assert.equal((await worker.fetch(req(),env)).status,503);
 env.ACCEPT_LEADS='true';
 assert.equal((await worker.fetch(req(),env)).status,202);
 assert.equal((await worker.fetch(req(),env)).status,202);
 let calls=0;
 globalThis.fetch=async(url,opts)=>{calls++;assert.ok(!JSON.parse(opts.body).text.includes(x.phone));return Response.json({ok:true,result:{chat:{id:-123},message_id:1}});};
 const tick=async()=>{let p;await worker.scheduled({},env,{waitUntil(v){p=v;}});await p;};
 await tick();await tick();
 assert.equal(calls,1);
 assert.equal(db.prepare('SELECT status FROM appointments').get().status,'sent');
 }finally{globalThis.fetch=original;db.close();}
});
