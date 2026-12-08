/* Climatize 3.3 — SQL13 service completion. Not a certificate or payment. */
(function(){
'use strict';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,HASH=/^[a-f0-9]{64}$/;
const id=v=>{if(typeof v!=='string'||!UUID.test(v))throw Error('Identificador inválido.');return v;};
const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v)throw Error('Data inválida.');return v;};
const revision=v=>{if(typeof v!=='string'||!Number.isFinite(Date.parse(v)))throw Error('Revisão inválida.');return v;};
const text=(v,max)=>{if(typeof v!=='string'||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))throw Error('Texto inválido.');return v.trim();};
const revKey=v=>revision(v).replace(/Z$/,'+00:00').replace(/(\.\d*?)0+([+-]\d\d:\d\d)$/,'$1$2').replace(/\.([+-]\d\d:\d\d)$/,'$1');
const sameRev=(a,b)=>revKey(a)===revKey(b);
function params(expected,d,hash=null){
 id(expected.user_id);id(expected.quote_id);revision(expected.quote_revision);
 if(!Number.isInteger(d.additional_days)||d.additional_days<0||d.additional_days>3650||(hash!==null&&!HASH.test(hash)))throw Error('Confira prazo ou confirmação.');
 return {p_quote_id:expected.quote_id,p_expected_revision:expected.quote_revision,p_completed_on:date(d.completed_on),p_additional_days:d.additional_days,p_terms:text(d.terms,2000),p_exclusions:text(d.exclusions,2000),p_reason:text(d.reason,500),p_confirm_hash:hash};
}
function snapshot(s,expected,allowOld=false){
 if(!s||id(s.user_id)!==id(expected.user_id)||id(s.quote_id)!==id(expected.quote_id)||s.legal_warranty_preserved!==true||!Array.isArray(s.items_performed)||s.items_performed.length>500||(!allowOld&&!sameRev(s.quote_revision,expected.quote_revision)))throw Error('Dados divergentes.');
 const p=params({...expected,quote_revision:s.quote_revision},{completed_on:s.completed_on,additional_days:s.additional_warranty_days,terms:s.warranty_terms,exclusions:s.exclusions,reason:''});
 const customer=text(s.customer?.name,160),address=text(s.customer?.service_address??'',2000);
 if(!customer)throw Error('Cliente inválido.');
 const items=s.items_performed.map(x=>{const description=text(x.descricao,2000),quantity=Number(x.quantidade);if(!description||!Number.isFinite(quantity)||quantity<=0)throw Error('Serviço inválido.');return {description,quantity};});
 if(!items.length)throw Error('Serviços ausentes.');
 return {customer,address,items,completed_on:p.p_completed_on,additional_days:p.p_additional_days,terms:p.p_terms,exclusions:p.p_exclusions};
}
function record(r,expected,allowOld=false){
 if(!r||id(r.user_id)!==id(expected.user_id)||id(r.quote_id)!==id(expected.quote_id)||!Number.isInteger(r.version)||r.version<1||!HASH.test(r.confirmation_sha256||'')||!Number.isFinite(Date.parse(r.recorded_at))||!sameRev(r.quote_revision,r.snapshot?.quote_revision))throw Error('Registro divergente.');
 const m=snapshot(r.snapshot,expected,allowOld);id(r.id);
 if(r.completed_on!==m.completed_on||r.additional_warranty_days!==m.additional_days||r.warranty_terms!==m.terms||r.exclusions!==m.exclusions)throw Error('Registro divergente.');
 return {...m,id:r.id,version:r.version,reason:text(r.reason,500),hash:r.confirmation_sha256};
}
function preview(e,expected,p){
 if(e?.status!=='preview'||!HASH.test(e.preview_hash||'')||!Number.isInteger(e.payload?.version)||e.payload.version<1)throw Error('Prévia indisponível.');
 const m=snapshot(e.payload.snapshot,expected),reason=text(e.payload.reason,500);
 if(m.completed_on!==p.p_completed_on||m.additional_days!==p.p_additional_days||m.terms!==p.p_terms||m.exclusions!==p.p_exclusions||reason!==p.p_reason)throw Error('Prévia divergente.');
 return {...m,reason,version:e.payload.version,hash:e.preview_hash};
}
async function current(db,expected){
 const {data,error}=await db.rpc('climatize_v33_service_completion_current',{p_quote_id:id(expected.quote_id)});
 if(error||!data)throw Error('Consulta indisponível.');
 if(['invalidated','not_completed'].includes(data.status))return data;
 if(!sameRev(data.quote_revision,expected.quote_revision))throw Error('Orçamento alterado. Reabra.');
 if(data.status==='date_required')return data;
 if(['recorded','needs_review'].includes(data.status)){record(data.record,expected,data.status==='needs_review');return data;}
 throw Error('Consulta divergente.');
}
async function request(db,expected,d,hash=null){
 const p=params(expected,d,hash);
 const {data,error}=await db.rpc('climatize_v33_service_completion',p);
 if(error||!data)throw Error('Não foi possível confirmar. Consulte novamente.');
 if(data.status==='recorded'){const m=record(data.record,expected);if(m.completed_on!==p.p_completed_on||m.additional_days!==p.p_additional_days||m.terms!==p.p_terms||m.exclusions!==p.p_exclusions||(hash!==null&&m.hash!==hash))throw Error('Registro divergente.');return data;}
 if(hash===null&&data.status==='preview'){preview(data,expected,p);return data;}
 throw Error('Resposta divergente.');
}
const api=Object.freeze({params,snapshot,record,preview,current,request});
if(typeof module==='object'&&module.exports){module.exports=api;return;}
window.ClimatizeCompletion=api;
const $=id=>document.getElementById(id),db=typeof supabase10==='undefined'?null:supabase10;
const dialog=$('cl33-completion-dialog');if(!db||!dialog)return;
const ui={status:$('cl33-completion-status'),content:$('cl33-completion-content'),date:$('cl33-completion-date'),days:$('cl33-completion-days'),terms:$('cl33-completion-terms'),exclusions:$('cl33-completion-exclusions'),reason:$('cl33-completion-reason'),fields:$('cl33-completion-fields'),check:$('cl33-completion-check'),wrap:$('cl33-completion-confirm-wrap'),review:$('cl33-completion-review'),save:$('cl33-completion-save'),retry:$('cl33-completion-retry'),close:$('cl33-completion-close')};
let state=null,generation=0,busy=false,owner=null,sessionId=null;
const visible=()=>!$('app-dashboard').classList.contains('hidden')&&!window.ClimatizeAuthFlow?.isBlockingDashboard()&&!!$('clim-central-lock')&&$('clim-central-lock').hidden;
const live=s=>state===s&&s.generation===generation&&owner===s.expected.user_id&&dialog.open&&visible()&&s.guard();
function say(v){ui.status.textContent=v;}
function clearPreview(){if(state)state.preview=null;ui.wrap.hidden=true;ui.check.checked=false;ui.check.disabled=false;ui.save.hidden=true;ui.save.disabled=true;}
function reset(){clearPreview();ui.content.replaceChildren();for(const x of [ui.date,ui.days,ui.terms,ui.exclusions,ui.reason])x.value='';ui.fields.hidden=true;ui.fields.disabled=true;ui.review.hidden=true;ui.review.disabled=true;ui.retry.hidden=true;say('');}
function close(){generation++;state=null;owner=null;busy=false;reset();if(dialog.open)dialog.close();}
async function verify(s){if(!live(s))throw Error('Sessão alterada.');const r=await db.auth.getUser();if(!live(s)||r.error||r.data?.user?.id!==s.expected.user_id)throw Error('Sessão alterada.');}
function show(m,kind){ui.content.replaceChildren();const append=(tag,value)=>{const e=document.createElement(tag);e.textContent=value;ui.content.append(e);};append('h3',kind);append('p','Cliente: '+m.customer);if(m.address)append('p','Local: '+m.address);append('p','Data efetiva: '+m.completed_on.split('-').reverse().join('/'));append('p','Garantia contratual adicional: '+m.additional_days+' dia(s)');for(const x of m.items)append('p',x.quantity+' × '+x.description);if(m.terms)append('p','Condições: '+m.terms);if(m.exclusions)append('p','Exclusões contratuais: '+m.exclusions);if(m.reason)append('p','Motivo: '+m.reason);append('p','Os direitos e a garantia legal aplicáveis permanecem preservados. Não é recibo nem certificado emitido.');}
function fill(m){ui.date.value=m.completed_on;ui.days.value=String(m.additional_days);ui.terms.value=m.terms;ui.exclusions.value=m.exclusions;ui.reason.value='';}
function draft(){if(ui.days.value.trim()==='')throw Error('Informe o prazo adicional (0 se não houver).');return {completed_on:ui.date.value,additional_days:Number(ui.days.value),terms:ui.terms.value,exclusions:ui.exclusions.value,reason:ui.reason.value};}
function failure(s){if(live(s)){reset();ui.retry.hidden=false;say('Não foi possível confirmar a operação. Reabra ou consulte novamente antes de tentar.');}else if(state===s)close();}
async function load(s,message=''){
 reset();busy=true;say('Consultando conclusão do serviço…');
 try{await verify(s);const e=await current(db,s.expected);await verify(s);
  if(e.status==='invalidated'||e.status==='not_completed'){say('Serviço não elegível para registro de conclusão.');return;}
  if(e.status==='recorded'||e.status==='needs_review'){const m=record(e.record,s.expected,e.status==='needs_review');fill(m);show(m,'Última versão registrada · '+m.version+(e.status==='needs_review'?' · requer reconferência':''));}
  else{
   const r=await db.from('climatize_commercial_settings_v33').select('additional_warranty_days,warranty_terms,service_exclusions').eq('user_id',s.expected.user_id).maybeSingle();await verify(s);
   if(!r.error&&r.data){if(Number.isInteger(r.data.additional_warranty_days))ui.days.value=String(r.data.additional_warranty_days);ui.terms.value=r.data.warranty_terms||'';ui.exclusions.value=r.data.service_exclusions||'';}
  }
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));ui.date.max=parts.year+'-'+parts.month+'-'+parts.day;
  ui.fields.hidden=false;ui.fields.disabled=false;ui.review.hidden=false;ui.review.disabled=false;
  say(message||(e.status==='needs_review'?'O orçamento foi alterado; confira os fatos e informe o motivo da nova versão.':e.status==='recorded'?'Registro existente. Para corrigir, informe o motivo e confira a nova versão.':'Informe a data efetiva, sem presumir a data do pagamento ou agendamento.'));
 }catch{failure(s);}finally{if(state===s)busy=false;}
}
window.ClimatizeCompletionUI=Object.freeze({open(q,uid,guard){
 if(!visible()||q?.user_id!==uid||q.status!=='realizado'||typeof guard!=='function'||!guard()||typeof dialog.showModal!=='function')return;
 close();owner=uid;state={generation,expected:{user_id:uid,quote_id:q.id,quote_revision:q.atualizado_em},guard,preview:null};dialog.showModal();load(state);
},close});
ui.close.addEventListener('click',close);dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('close',()=>{if(!dialog.open&&state)close();});
ui.retry.addEventListener('click',()=>{if(state&&!busy)load(state);});
ui.fields.addEventListener('input',()=>{if(state&&!busy){clearPreview();ui.content.replaceChildren();say('Dados alterados. Confira a prévia novamente.');}});
ui.check.addEventListener('change',()=>{ui.save.disabled=busy||!ui.check.checked||!state?.preview;});
ui.review.addEventListener('click',async()=>{
 const s=state;if(!s||busy||!live(s))return;let d,p;try{d=draft();p=params(s.expected,d);}catch{say('Confira a data efetiva, prazo adicional e textos.');return;}
 clearPreview();busy=true;ui.fields.disabled=true;ui.review.disabled=true;
 try{await verify(s);const e=await request(db,s.expected,d);await verify(s);
  if(e.status==='recorded'){const m=record(e.record,s.expected);show(m,'Registro já existente · versão '+m.version);say('Nenhuma alteração foi registrada.');}
  else{const m=preview(e,s.expected,p);s.preview={d,hash:m.hash};show(m,'PRÉVIA · versão '+m.version);ui.wrap.hidden=false;ui.save.hidden=false;ui.save.disabled=true;say('Confira os serviços e condições e confirme o registro.');}
 }catch{failure(s);}finally{if(state===s){busy=false;if(!ui.fields.hidden){ui.fields.disabled=false;ui.review.disabled=false;}}}
});
ui.save.addEventListener('click',async()=>{
 const s=state;if(!s||busy||!live(s)||!s.preview||!ui.check.checked)return;
 const p=s.preview;busy=true;ui.fields.disabled=true;ui.review.disabled=true;ui.save.disabled=true;ui.check.disabled=true;
 try{await verify(s);const e=await request(db,s.expected,p.d,p.hash);await verify(s);const m=record(e.record,s.expected);clearPreview();show(m,'Conclusão registrada · versão '+m.version);fill(m);say('Conclusão registrada. Nenhum pagamento ou certificado foi emitido.');}
 catch{failure(s);}finally{if(state===s){busy=false;ui.check.disabled=false;if(!ui.fields.hidden){ui.fields.disabled=false;ui.review.disabled=false;}}}
});
$('btn-logout').addEventListener('click',close);db.auth.onAuthStateChange((event,session)=>{const next=session?.user?.id??null;if(event==='SIGNED_OUT'||(owner&&owner!==next)||(sessionId&&sessionId!==next))close();sessionId=next;});
new MutationObserver(()=>{if(dialog.open&&!visible())close();}).observe($('app-dashboard'),{attributes:true,attributeFilter:['class']});
const lock=$('clim-central-lock');if(lock)new MutationObserver(()=>{if(dialog.open&&!visible())close();}).observe(lock,{attributes:true,attributeFilter:['hidden']});
window.addEventListener('pagehide',close);
})();
