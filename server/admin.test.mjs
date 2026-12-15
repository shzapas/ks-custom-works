import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
test('admin denies disabled and unauthorized access; authorized read is not cached',async()=>{
 const token='synthetic-test-token-not-a-real-secret-123';
 let reads=0;
 const env={ACCEPT_LEADS:'false',ADMIN_ENABLED:'true',ADMIN_TOKEN:token,DB:{prepare(){reads++;return {all:async()=>({results:[{id:'synthetic',payload:'{"name":"Synthetic"}',created_at:1,status:'pending'}]})}}}};
 const req=(auth)=>new Request('https://example.test/api/admin/appointments',{headers:{Authorization:auth}});
 assert.equal((await worker.fetch(req('Bearer '+token),env)).status,503);
 env.ACCEPT_LEADS='true';
 assert.equal((await worker.fetch(req('Bearer wrong'),env)).status,401);
 assert.equal(reads,0);
 const res=await worker.fetch(req('Bearer '+token),env);
 assert.equal(res.status,200);assert.equal(res.headers.get('Cache-Control'),'no-store');
 assert.equal((await res.json()).appointments[0].details.name,'Synthetic');
 assert.equal(reads,1);
});
