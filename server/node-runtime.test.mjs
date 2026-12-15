import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {startRuntime} from './node-runtime.mjs';
test('HTTP runtime persists synthetic records across restart and defaults closed',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'ks-test-')),dbPath=join(dir,'test.sqlite'),origin='https://synthetic.invalid',token='synthetic-test-token-not-a-real-secret-123';
 const x={id:crypto.randomUUID(),name:'Synthetic',phone:'+70000000000',vehicle:'Test car',service:'body',notes:'Synthetic only',consent:true};
 let app;
 const start=async settings=>{app=startRuntime({dbPath,origin,settings});await app.ready;};
 const call=(path,options)=>fetch('http://127.0.0.1:'+app.server.address().port+path,options);
 const post=()=>call('/api/appointments',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(x)});
 const read=()=>call('/api/admin/appointments',{headers:{Authorization:'Bearer '+token}});
 const enabled={ACCEPT_LEADS:'true',ADMIN_ENABLED:'true',ADMIN_TOKEN:token};
 try{
 await start({});assert.equal((await post()).status,503);assert.equal((await read()).status,503);await app.close();app=null;
 await start(enabled);assert.equal((await post()).status,202);await app.tick();await app.close();app=null;
 await start(enabled);assert.equal((await post()).status,202);const response=await read();assert.equal(response.status,200);const data=await response.json();assert.equal(data.appointments.length,1);assert.equal(data.appointments[0].id,x.id);
 }finally{if(app)await app.close();rmSync(dir,{recursive:true,force:true});}
});
