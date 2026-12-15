import {admin} from './admin.mjs';
import {accept,deliver} from './appointments.mjs';
export default {
 async fetch(request,env){
  if(new URL(request.url).pathname==='/api/admin/appointments')return admin(request,env);
  if(new URL(request.url).pathname==='/api/appointments')return accept(request,env);
  return env.ASSETS.fetch(request);
 },
 async scheduled(event,env,ctx){
  ctx.waitUntil((async()=>{for(let i=0;i<10;i++){if(!await deliver(env))break;}})());
 }
};
