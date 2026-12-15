export async function admin(request,env){
 const reply=(data,status)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 if(env.ACCEPT_LEADS!=='true'||env.ADMIN_ENABLED!=='true'||!env.ADMIN_TOKEN||env.ADMIN_TOKEN.length<32)return reply({error:'disabled'},503);
 if(request.method!=='GET')return reply({error:'method'},405);
 const supplied=request.headers.get('Authorization')||'';
 const hash=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
 const a=await hash(supplied),b=await hash('Bearer '+env.ADMIN_TOKEN);
 let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];
 if(diff)return reply({error:'unauthorized'},401);
 try{
 const rows=await env.DB.prepare('SELECT id,payload,created_at,status FROM appointments ORDER BY created_at DESC LIMIT 100').all();
 return reply({appointments:rows.results.map(r=>({id:r.id,created_at:r.created_at,status:r.status,details:JSON.parse(r.payload)}))},200);
 }catch{return reply({error:'storage'},503);}
}
