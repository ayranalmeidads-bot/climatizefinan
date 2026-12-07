'use strict';
// Simulated DOM and Auth; no HTTP or database mutations.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('reset-password.js','utf8');
async function scenario(url,{reject=false,wrongUser=false,wrongBeforeSave=false}={}){
  const calls=[],nodes=new Map(); let reads=0,options;
  function element(){return {disabled:false,value:'',textContent:'',children:[],events:{},classList:{toggle(){},add(){},remove(){}},append(x){this.children.push(x)},focus(){},addEventListener(n,fn){this.events[n]=fn}}}
  const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
  const auth={verifyOtp:async arg=>{calls.push(['verify',arg.type,arg.token_hash]);return reject?{error:true}:{data:{session:{access_token:'mock'},user:{id:'invite-user'}}}},getUser:async()=>({data:{user:{id:(wrongUser||wrongBeforeSave&&++reads>1)?'other':'invite-user'}}}),updateUser:async()=>{calls.push(['password']);return {}},signOut:async()=>{calls.push(['logout']);return {}},onAuthStateChange(){}};
  const w={location:{href:url},history:{replaceState(){calls.push(['clean'])}},supabase:{createClient(_url,_key,opt){options=opt;return {auth}}}};
  vm.runInNewContext(src,{URL,URLSearchParams,window:w,document:{getElementById:get,createElement:element},console:{warn(){}}});
  await new Promise(r=>setImmediate(r));
  return {get,calls,options:()=>options,accept:async()=>{const b=get('reset-validating').children[0];if(b)await b.events.click()},save:async()=>{get('reset-password-one').value='mock-pass-123';get('reset-password-two').value='mock-pass-123';await get('reset-password-form').events.submit({preventDefault(){}})}};
}
(async()=>{
  const base='https://example.invalid/reset-password.html';
  const valid=await scenario(base+'#type=invite&token_hash=fake-token');
  assert.equal(valid.calls.some(x=>x[0]==='verify'),false,'no token consumed on load');
  await valid.save();assert.equal(valid.calls.some(x=>x[0]==='password'),false,'no save before confirmation');
  await valid.accept();assert.deepEqual(valid.calls.find(x=>x[0]==='verify'),['verify','invite','fake-token']);
  assert.equal(valid.options().auth.persistSession,false);assert.equal(valid.options().auth.detectSessionInUrl,false);
  await valid.accept();assert.equal(valid.calls.filter(x=>x[0]==='verify').length,1);
  await valid.save();assert.equal(valid.calls.filter(x=>x[0]==='password').length,1);assert.equal(valid.get('reset-result-title').textContent,'Acesso configurado!');
  for(const suffix of ['#type=invite','#type=invite&token_hash=a&token_hash=b','#type=invite&token_hash=a&access_token=x','?type=invite&token_hash=x']){
    const x=await scenario(base+suffix);await x.accept();await x.save();assert.equal(x.calls.some(c=>['verify','password'].includes(c[0])),false);
  }
  for(const opts of [{reject:true},{wrongUser:true},{wrongBeforeSave:true}]){
    const x=await scenario(base+'#type=invite&token_hash=fake-token',opts);await x.accept();await x.save();assert.equal(x.calls.some(c=>c[0]==='password'),false);
  }
  const recovery=await scenario(base+'?type=recovery&token_hash=fake-token');assert.deepEqual(recovery.calls.find(x=>x[0]==='verify'),['verify','recovery','fake-token']);await recovery.save();assert.equal(recovery.calls.some(c=>c[0]==='password'),true);
  console.log('Invite and recovery mocks passed; no real Auth or SMTP test.');
})().catch(e=>{console.error(e);process.exitCode=1});