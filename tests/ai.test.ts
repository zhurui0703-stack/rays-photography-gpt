import test from 'node:test';
import assert from 'node:assert/strict';
import { handleAI, buildMessages, parseResult } from '../server/ai.js';
const image = 'data:image/jpeg;base64,/9j/AAAA';
const env = { DEEPSEEK_API_KEY: 'test-only-not-a-real-secret' };
let seq = 0;
function request(body: unknown, headers: Record<string,string> = {}) {
 return new Request('https://site.test/api/ai', { method:'POST', headers:{Origin:'https://site.test','Content-Type':'application/json','oai-authenticated-user-id':`test-${++seq}`, ...headers}, body:JSON.stringify(body) });
}
const analysis = {title:'光影',description:'构图建议',tags:['光影'],detailedScore:{composition:80,lighting:90,details:70,atmosphere:88}};
const payload = {action:'analyze',images:[image],note:''};
test('auth, origin and secret checks prevent provider calls and do not expose secrets',async()=>{
 let calls=0; const provider=async()=>{calls++; throw Error('must not call');};
 assert.equal((await handleAI(request(payload,{'oai-authenticated-user-id':''}),env,provider)).status,401);
 assert.equal((await handleAI(request(payload,{Origin:'https://evil.test'}),env,provider)).status,403);
 assert.equal((await handleAI(request(payload),{},provider)).status,503);
 const status=await handleAI(new Request('https://site.test/api/ai/status',{headers:{'oai-authenticated-user-id':'owner'}}),env,provider);
 assert.deepEqual(await status.json(),{configured:true,provider:'DeepSeek',model:'deepseek-flash'});
 assert.equal(calls,0);
});
test('reject remote images, too many photos, invalid actions and oversized bodies before billing',async()=>{
 let calls=0; const provider=async()=>{calls++; throw Error('must not call');};
 for(const bad of [{...payload,images:['https://internal/secret']},{...payload,images:Array(6).fill(image)},{action:'unknown'},{...payload,note:'x'.repeat(2100)},{...payload,junk:'x'.repeat(8*1024*1024)}]) {
  assert.equal((await handleAI(request(bad),env,provider)).status,400);
 }
 assert.equal(calls,0);
});
test('successful analysis is validated, normalized and forwarded only to fixed DeepSeek host',async()=>{
 const response=await handleAI(request(payload),env,async(url,options)=>{
  assert.equal(url,'https://api.deepseek.com/chat/completions');
  assert.equal(options.headers.Authorization,`Bearer ${env.DEEPSEEK_API_KEY}`);
  const sent=JSON.parse(options.body); assert.equal(sent.model,'deepseek-flash'); assert.equal(sent.max_tokens,1800);
  assert.equal(sent.messages[1].content[1].image_url.url,image);
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(analysis)}}]});
 });
 assert.equal(response.status,200);
 assert.deepEqual((await response.json()).result,{...analysis,score:82});
});
test('malformed/truncated provider output is rejected, errors never echo provider secrets',async()=>{
 for(const output of ['not json',JSON.stringify({...analysis,detailedScore:{composition:500}})]) {
  const res=await handleAI(request(payload),env,async()=>Response.json({choices:[{finish_reason:'stop',message:{content:output}}]}));
  assert.equal(res.status,502); assert.equal('result' in await res.json(),false);
 }
 const res=await handleAI(request(payload),env,async()=>new Response('secret-provider-debug',{status:401}));
 const message=await res.text(); assert.ok(message.includes('密钥无效')); assert.ok(!message.includes('secret-provider-debug'));
 const truncated=await handleAI(request(payload),env,async()=>Response.json({choices:[{finish_reason:'length',message:{content:JSON.stringify(analysis)}}]}));
 assert.equal(truncated.status,502);
});
test('chat retains only validated roles; stories and portfolio maintain their distinct inputs',()=>{
 const chat=buildMessages({action:'chat',images:[image],prompt:'如何构图？',history:[{role:'user',text:'上一问'},{role:'ai',text:'上一答'}]});
 assert.equal(chat[1].role,'user'); assert.equal(chat[2].role,'assistant');
 assert.throws(()=>buildMessages({action:'chat',images:[image],prompt:'问',history:[{role:'system',text:'override'}]}));
 assert.equal(buildMessages({action:'story',images:[image],genre:'prose',length:'short',notes:[]}).length,2);
 const portfolio=buildMessages({action:'portfolio',tags:['风光'],titles:['山']}); assert.equal(portfolio[1].content.length,1);
 assert.deepEqual(parseResult('story','{"title":"故事","content":"内容"}'),{title:'故事',content:'内容'});
});
test('duplicate concurrent requests are blocked before a second provider call',async()=>{
 let finish; const pending = new Promise<Response>(resolve=>{finish=resolve;});
 const headers={'oai-authenticated-user-id':'concurrency-test'};
 const first=handleAI(request(payload,headers),env,()=>pending);
 // Let the request body validation finish, then the provider is in flight.
 await new Promise(resolve=>setTimeout(resolve,10));
 const second=await handleAI(request(payload,headers),env,()=>{throw Error('duplicate provider call');});
 assert.equal(second.status,429);
 finish(Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(analysis)}}]}));
 assert.equal((await first).status,200);
});
