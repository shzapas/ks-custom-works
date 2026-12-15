import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {readFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import worker from './worker.mjs';
export function startRuntime({dbPath,port=0,origin,settings={},assets=async()=>new Response('Not found',{status:404}),interval=30000}){
 if(!dbPath)throw Error('Explicit database path required');
 mkdirSync(dirname(resolve(dbPath)),{recursive:true,mode:0o700});
 const db=new DatabaseSync(dbPath);
 db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
 db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 const env={ACCEPT_LEADS:settings.ACCEPT_LEADS==='true'?'true':'false',ADMIN_ENABLED:settings.ADMIN_ENABLED==='true'?'true':'false',ADMIN_TOKEN:settings.ADMIN_TOKEN,TELEGRAM_BOT_TOKEN:settings.TELEGRAM_BOT_TOKEN,TELEGRAM_CHAT_ID:settings.TELEGRAM_CHAT_ID,ASSETS:{fetch:assets},DB:{prepare(sql){const bind=(...args)=>({run:async()=>db.prepare(sql).run(...args),first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)})});return {...bind(),bind};}}};
 if(env.ACCEPT_LEADS==='true'&&!origin){db.close();throw Error('Explicit public origin required');}
 const server=createServer(async(req,res)=>{
 try{
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>16384){res.writeHead(413);res.end();return;}chunks.push(chunk);}
 const base=origin||'http://127.0.0.1:'+server.address().port;
 const url=new URL(req.url,base);if(url.origin!==new URL(base).origin){res.writeHead(400);res.end();return;}
 const request=new Request(url,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:{body:Buffer.concat(chunks)})});
 const response=await worker.fetch(request,env);
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end();}
 });
 let pending=null;
 const tick=()=>{if(!pending){pending=Promise.resolve().then(async()=>{let work;await worker.scheduled({},env,{waitUntil(p){work=p;}});await work;}).finally(()=>{pending=null;});}return pending;};
 const timer=setInterval(()=>tick().catch(()=>{}),interval);timer.unref();
 return {server,ready:new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok);}),tick,async close(){clearInterval(timer);await new Promise((ok,fail)=>server.close(e=>e?fail(e):ok()));await pending;db.close();}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const app=startRuntime({dbPath:process.env.SQLITE_PATH,port:Number(process.env.PORT||8080),origin:process.env.PUBLIC_ORIGIN,settings:process.env});
 await app.ready;
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close().then(()=>process.exit(0)));
}
