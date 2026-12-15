const services={body:'Кузовной ремонт',paint:'Покраска',polish:'Полировка',weld:'Сварочные работы',tuning:'Тюнинг',other:'Консультация'};
export function validate(x){
 if(!x||typeof x!=='object'||x.consent!==true||typeof x.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x.id)) throw Error('invalid');
 const field=(k,min,max)=>{if(typeof x[k]!=='string')throw Error('invalid');const v=x[k].trim();if(v.length<min||v.length>max)throw Error('invalid');return v;};
 const phone=field('phone',10,16);if(!/^\+?[0-9]{10,15}$/.test(phone)||!Object.hasOwn(services,x.service))throw Error('invalid');
 return {id:x.id.toLowerCase(),name:field('name',2,90),phone,vehicle:field('vehicle',2,90),service:x.service,notes:field('notes',0,1000),consent:true};
}
export async function accept(request,env){
 const reply=(body,status)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(env.ACCEPT_LEADS!=='true')return reply({error:'disabled'},503);
 if(request.method!=='POST')return reply({error:'method'},405);
 if(request.headers.get('Origin')!==new URL(request.url).origin)return reply({error:'origin'},403);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return reply({error:'type'},415);
 let x;try{const raw=await request.text();if(raw.length>8192)return reply({error:'size'},413);x=validate(JSON.parse(raw));}catch{return reply({error:'invalid'},400);}
 const payload=JSON.stringify(x);
 try{
 await env.DB.prepare('INSERT INTO appointments(id,payload,created_at) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING').bind(x.id,payload,Date.now()).run();
 const row=await env.DB.prepare('SELECT payload FROM appointments WHERE id=?').bind(x.id).first();
 if(row?.payload!==payload)return reply({error:'conflict'},409);
 return reply({accepted:true,id:x.id},202);
 }catch{return reply({error:'storage'},503);}
}
export async function deliver(env,send=fetch,now=Date.now()){
 if(env.ACCEPT_LEADS!=='true'||!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_CHAT_ID)return false;
 const lease=crypto.randomUUID();
 const row=await env.DB.prepare("UPDATE appointments SET status='sending',lease=?,next_attempt=?,attempts=attempts+1 WHERE id=(SELECT id FROM appointments WHERE status IN ('pending','sending') AND next_attempt<=? ORDER BY created_at LIMIT 1) RETURNING id,payload,attempts").bind(lease,now+120000,now).first();
 if(!row)return false;
 try{
 const x=JSON.parse(row.payload);
 const message=['Новая заявка №'+x.id,'Имя: '+x.name,'Телефон: '+x.phone,'Автомобиль: '+x.vehicle,'Услуга: '+services[x.service],'Комментарий: '+x.notes].join('\n');
 const res=await send('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:env.TELEGRAM_CHAT_ID,text:message}),signal:AbortSignal.timeout(15000)});
 const data=await res.json();if(!res.ok||!data.ok||String(data.result?.chat?.id)!==String(env.TELEGRAM_CHAT_ID))throw Error('delivery');
 await env.DB.prepare("UPDATE appointments SET status='sent',lease=NULL,telegram_message_id=? WHERE id=? AND lease=?").bind(String(data.result.message_id),row.id,lease).run();
 return true;
 }catch{
 await env.DB.prepare("UPDATE appointments SET status='pending',lease=NULL,next_attempt=? WHERE id=? AND lease=?").bind(now+Math.min(3600000,30000*2**Math.min(row.attempts,7)),row.id,lease).run();return false;
 }
}
