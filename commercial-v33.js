/* Climatize 3.3 — commercial settings / SQL09. No privileged credentials. */
(function(){
'use strict';
const table='climatize_commercial_settings_v33';
const fields=[
 ['business_name','Nome comercial',160,0],['responsible_name','Responsável',160,0],
 ['cnpj','CNPJ',14,0],['phone','Telefone / WhatsApp',40,0],['email','E-mail comercial',254,0],
 ['city','Cidade',120,0],['address','Endereço',300,0],
 ['entry_percent','Entrada (%)',100,1],['cash_discount_percent','Desconto à vista (%)',100,1],
 ['quote_validity_days','Validade do orçamento (dias)',365,2],['payment_terms','Condições de pagamento',2000,0],
 ['additional_warranty_days','Garantia adicional (dias)',3650,2],['warranty_terms','Condições e cobertura da garantia',2000,0],
 ['service_exclusions','Exclusões de serviço',2000,0],['document_footer','Rodapé dos documentos',1000,0]
];
const columns=['user_id','updated_at',...fields.map(f=>f[0])].join(',');
function normalize(raw){
 const out={};
 for(const [key,label,max,kind] of fields){
  let v=String(raw[key]??'').trim();
  if(!v){out[key]=null;continue;}
  if(kind){
   const pattern=kind===1?/^\d+(?:[.,]\d{1,2})?$/:/^\d+$/;
   const n=Number(v.replace(',','.')),min=key==='quote_validity_days'?1:0;
   if(!pattern.test(v)||!Number.isFinite(n)||n<min||n>max)throw Error('Confira '+label+'.');
   out[key]=n;continue;
  }
  if(key==='cnpj'){
   if(!/^[\d./\s-]+$/.test(v))throw Error('Confira o CNPJ.');
   v=v.replace(/[./\s-]/g,'');
   if(!/^\d{14}$/.test(v))throw Error('Informe os 14 dígitos do CNPJ.');
  }
  if(key==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))throw Error('Confira o e-mail comercial.');
  if(Array.from(v).length>max)throw Error(label+': limite de '+max+' caracteres.');
  out[key]=v;
 }
 return out;
}
function changes(raw,previous){
 const next=normalize(raw),before=previous||{};
 // Compare stored values without validating old data; users can correct legacy values.
 return Object.fromEntries(fields.map(([k,, ,kind])=>[k,next[k],before[k]==null?null:kind?Number(before[k]):String(before[k])]).filter(([,v,b])=>v!==b).map(([k,v])=>[k,v]));
}
async function persist(db,uid,previous,patch){
 if(!Object.keys(patch).length)return {unchanged:true};
 if(previous&&(previous.user_id!==uid||!previous.updated_at))throw Error('Conta ou versão divergente.');
 const q=previous?db.from(table).update(patch).eq('user_id',uid).eq('updated_at',previous.updated_at):db.from(table).insert({user_id:uid,...patch});
 const r=await q.select(columns).maybeSingle();
 if(r.error||!r.data||r.data.user_id!==uid||!r.data.updated_at)throw Error('Gravação não confirmada.');
 return r.data;
}
if(typeof module==='object'&&module.exports){module.exports={normalize,changes,persist};return;}
const $=id=>document.getElementById(id),db=typeof supabase10==='undefined'?null:supabase10;
const dialog=$('cl33-commercial-dialog'),form=$('cl33-commercial-form'),fieldSet=$('cl33-commercial-fields'),openButton=$('cl33-commercial-open'),status=$('cl33-commercial-status'),reload=$('cl33-commercial-reload'),save=$('cl33-commercial-save');
if(!dialog||!form||!fieldSet||!openButton||!status||!reload||!save)return;
const inputs=new Map();
let epoch=0,owner=null,previous=null,busy=false,sessionId=null;
const visible=()=>!$('app-dashboard').classList.contains('hidden')&&!window.ClimatizeAuthFlow?.isBlockingDashboard()&&!!$('clim-central-lock')&&$('clim-central-lock').hidden;
const current=r=>r===epoch&&dialog.open&&visible();
function say(t){status.textContent=t;}
function enable(ready){fieldSet.disabled=!ready;save.disabled=!ready;reload.disabled=busy;}
function wipe(){
 epoch++;owner=null;previous=null;busy=false;
 for(const input of inputs.values())input.value='';
 say('');enable(false);
}
function close(focus=false){wipe();if(dialog.open)dialog.close();if(focus&&visible())openButton.focus();}
for(const [i,[key,label,max,kind]] of fields.entries()){
 const group=$('cl33-commercial-group-'+(i<7?1:i<11?2:i<14?3:4));
 const wrapper=document.createElement('label'),input=document.createElement(max>=1000?'textarea':'input');
 wrapper.textContent=label;input.name=key;input.autocomplete='off';
 if(kind){input.type='text';input.inputMode=kind===1?'decimal':'numeric';input.maxLength=12;}
 else{if(input.tagName==='INPUT')input.type=key==='email'?'email':key==='phone'?'tel':'text';input.maxLength=key==='cnpj'?18:max;if(key==='cnpj')input.inputMode='numeric';}
 wrapper.append(input);group.append(wrapper);inputs.set(key,input);
}
async function authOwner(){
 const r=await db.auth.getUser();
 if(r.error||!r.data?.user?.id)throw Error('Sessão indisponível.');
 return r.data.user.id;
}
async function checkMode(){
 const r=await db.from('climatize_public_settings_v24').select('mode').eq('id','main').maybeSingle();
 if(r.error||!['normal','aviso'].includes(r.data?.mode))throw Error('Modo indisponível.');
}
async function load(){
 wipe();const r=epoch;busy=true;enable(false);say('Consultando as configurações da sua conta…');
 try{
  if(!db||!current(r))throw Error('Serviço indisponível.');
  const uid=await authOwner();if(!current(r))return;
  owner=uid;
  await checkMode();if(!current(r))return;
  const result=await db.from(table).select(columns).eq('user_id',uid).maybeSingle();
  if(result.error||result.data&&(result.data.user_id!==uid||!result.data.updated_at))throw Error('Consulta inválida.');
  const verified=await authOwner();if(!current(r))return;if(verified!==uid||owner!==uid){close();return;}
  previous=result.data??null;
  for(const [k,input] of inputs)input.value=previous?.[k]??'';
  busy=false;enable(true);
  say(previous?'Configuração consultada. Altere somente o necessário.':'Nenhum perfil comercial cadastrado. Os campos em branco ainda não têm valor definido.');
 }catch{if(current(r)){busy=false;owner=null;previous=null;enable(false);say('Não foi possível consultar ou editar agora. Confira a conexão e a disponibilidade do sistema; tente novamente.');}}
}
openButton.addEventListener('click',()=>{
 if(!visible()||!db)return;
 if(typeof dialog.showModal!=='function'){const flash=$('app-flash');flash.textContent='Atualize o navegador para abrir as configurações comerciais.';flash.classList.remove('hidden');return;}
 if(!dialog.open)dialog.showModal();load();
});
$('cl33-commercial-close').addEventListener('click',()=>close(true));
dialog.addEventListener('cancel',e=>{e.preventDefault();close(true);});
dialog.addEventListener('close',()=>{if(!dialog.open)wipe();});
reload.addEventListener('click',()=>{if(!busy)load();});
$('cl33-commercial-pix').addEventListener('click',()=>{close();document.querySelector('[data-modulo="pix"]')?.click();});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(!owner||busy||fieldSet.disabled||!visible()||!dialog.open)return;
 let patch;
 try{patch=changes(Object.fromEntries([...inputs].map(([k,i])=>[k,i.value])),previous);}catch(err){say(err.message);return;}
 if(!Object.keys(patch).length){say('Nenhuma alteração para salvar.');return;}
 const uid=owner,r=epoch;busy=true;enable(false);say('Salvando…');
 try{
  await checkMode();if(!current(r)||owner!==uid)return;
  const verified=await authOwner();if(!current(r))return;if(verified!==uid||owner!==uid){close();return;}
  const result=await persist(db,uid,previous,patch);
  if(!current(r)||owner!==uid)return;
  const after=await authOwner();if(!current(r))return;if(after!==uid||owner!==uid){close();return;}
  previous=result;
  for(const [k,input] of inputs)input.value=result[k]??'';
  busy=false;enable(true);say('Configurações salvas. Documentos anteriores não foram alterados.');
 }catch{if(current(r)){busy=false;enable(false);say('Não foi possível confirmar a gravação. Pode haver alteração simultânea, manutenção ou falha de conexão. Consulte novamente antes de salvar.');}}
});
$('btn-logout').addEventListener('click',()=>close());
if(db)db.auth.onAuthStateChange((event,session)=>{
 const next=session?.user?.id??null;
 if(event==='SIGNED_OUT'||(owner&&next!==owner)||(sessionId&&sessionId!==next))close();
 sessionId=next;
});
new MutationObserver(()=>{if(!visible()&&dialog.open)close();}).observe($('app-dashboard'),{attributes:true,attributeFilter:['class']});
const lock=$('clim-central-lock');if(lock)new MutationObserver(()=>{if(!visible()&&dialog.open)close();}).observe(lock,{attributes:true,attributeFilter:['hidden']});
window.addEventListener('pagehide',()=>close());
})();
