/* Climatize 3.3 — private handwritten electronic signature, SQL11. */
(function(){
'use strict';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function validate(strokes){
 if(!Array.isArray(strokes)||strokes.length<1||strokes.length>64)return false;
 let n=0,minX=1000,maxX=0,minY=1000,maxY=0;
 for(const s of strokes){
  if(!Array.isArray(s)||s.length<2||s.length>1200)return false;
  for(const p of s){
   if(!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isInteger(v)||v<0||v>1000)||++n>2400)return false;
   minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);
  }
 }
 return n>=6&&maxX-minX>=50&&maxY-minY>=20;
}
function parseCurrent(r,uid){
 if(r?.status==='none'&&r.version_id===null)return {status:'none',version_id:null};
 if(!r||r.user_id!==uid||!UUID.test(r.version_id||'')||!Number.isInteger(r.version)||r.version<1||r.format!=='strokes-v1'||!Number.isFinite(Date.parse(r.created_at)))throw Error('Versão de assinatura indisponível.');
 if(r.status==='disabled'&&r.strokes===null&&r.sha256===null)return r;
 if(r.status==='active'&&validate(r.strokes)&&/^[a-f0-9]{64}$/.test(r.sha256||''))return r;
 throw Error('Assinatura inválida.');
}
async function loadSignature(db,uid){
 const r=await db.rpc('climatize_v33_signature_current');
 if(r.error)throw Error('Consulta indisponível.');
 return parseCurrent(r.data,uid);
}
async function storeSignature(db,uid,previous,strokes,confirmed){
 if(!uid||confirmed!==true||!previous||!['active','disabled','none'].includes(previous.status)||(previous.status==='none'?previous.version_id!==null:(!UUID.test(previous.version_id||'')||previous.user_id!==uid)))throw Error('Confirmação ou versão inválida.');
 if(strokes===null?previous.status!=='active':!validate(strokes))throw Error('Confira a assinatura.');
 const r=await db.rpc('climatize_v33_signature_save',{p_strokes:strokes,p_expected_version:previous.version_id,p_confirm:true});
 const d=r.data;if(r.error||!d||d.user_id!==uid||!UUID.test(d.version_id||'')||!Number.isInteger(d.version)||d.version<1)throw Error('Gravação não confirmada.');
 if(d.status==='unchanged'&&strokes!==null&&previous.status==='active'&&d.version_id===previous.version_id&&d.version===previous.version)return d;
 if(d.status!==(strokes===null?'disabled':'active')||d.version_id===previous.version_id||d.version!==(previous.version||0)+1)throw Error('Versão retornada divergente.');
 return d;
}
const api=Object.freeze({validate,parseCurrent,loadSignature,storeSignature});
if(typeof module==='object'&&module.exports){module.exports=api;return;}
window.ClimatizeSignature=api;
const $=id=>document.getElementById(id),db=typeof supabase10==='undefined'?null:supabase10;
const dialog=$('cl33-signature-dialog'),open=$('cl33-signature-open'),canvas=$('cl33-signature-canvas');
if(!db||!dialog||!open||!canvas)return;
const ctx=canvas.getContext('2d');if(!ctx){open.disabled=true;return;}
const ui={status:$('cl33-signature-status'),edit:$('cl33-signature-edit'),clear:$('cl33-signature-clear'),disable:$('cl33-signature-disable'),confirm:$('cl33-signature-confirm'),label:$('cl33-signature-label'),save:$('cl33-signature-save'),retry:$('cl33-signature-retry'),close:$('cl33-signature-close')};
let epoch=0,owner=null,sessionId=null,stored=null,draft=[],pointer=null,mode='view',busy=false;
const visible=()=>!$('app-dashboard').classList.contains('hidden')&&!window.ClimatizeAuthFlow?.isBlockingDashboard()&&!!$('clim-central-lock')&&$('clim-central-lock').hidden;
const current=r=>r===epoch&&dialog.open&&visible();
const say=s=>{ui.status.textContent=s;};
function draw(){
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.strokeStyle='#d1e1e4';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(10,canvas.height*.83);ctx.lineTo(canvas.width-10,canvas.height*.83);ctx.stroke();
 ctx.strokeStyle='#123b45';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';
 const strokes=mode==='draw'?draft:stored?.status==='active'?stored.strokes:[];
 for(const s of strokes){if(!s.length)continue;ctx.beginPath();ctx.moveTo(s[0][0]*canvas.width/1000,s[0][1]*canvas.height/1000);for(const p of s.slice(1))ctx.lineTo(p[0]*canvas.width/1000,p[1]*canvas.height/1000);ctx.stroke();}
}
function update(){
 const ready=!!stored&&!!owner&&!busy&&visible(),editing=mode==='draw';
 ui.edit.disabled=!ready||editing;ui.clear.disabled=!ready||!editing;
 ui.disable.disabled=!ready||stored.status!=='active'||mode==='disable';
 ui.confirm.disabled=!ready||mode==='view';
 ui.save.disabled=!ready||!ui.confirm.checked||(editing?!validate(draft):mode!=='disable');
 ui.retry.disabled=busy;canvas.dataset.drawing=String(ready&&editing);
 ui.label.textContent=mode==='disable'?'Confirmo a desativação para documentos futuros.':mode==='draw'?'Confirmo que desenhei minha assinatura e quero cadastrá-la.':'Escolha cadastrar, substituir ou desativar.';
 ui.save.textContent=mode==='disable'?'Confirmar desativação':'Salvar assinatura';
}
function clearState(){
 epoch++;owner=null;stored=null;draft=[];pointer=null;mode='view';busy=false;ui.confirm.checked=false;say('');draw();update();
}
function close(focus=false){clearState();if(dialog.open)dialog.close();if(focus&&visible())$('cl33-menu').querySelector('summary').focus();}
async function authOwner(){const r=await db.auth.getUser();if(r.error||!r.data?.user?.id)throw Error('Sessão indisponível.');return r.data.user.id;}
async function load(message){
 clearState();const run=epoch;busy=true;update();say('Consultando assinatura da sua conta…');
 try{
  const uid=await authOwner();if(!current(run))return;
  owner=uid;const row=await loadSignature(db,uid);if(!current(run))return;
  const verify=await authOwner();if(!current(run))return;if(verify!==uid){close();return;}
  stored=row;busy=false;draw();update();
  say(message||(row.status==='active'?'Assinatura cadastrada · versão '+row.version:row.status==='disabled'?'Assinatura desativada. Cadastre outra se desejar.':'Nenhuma assinatura cadastrada.'));
 }catch{if(current(run)){owner=null;stored=null;busy=false;draw();update();say('Não foi possível consultar a assinatura. Consulte novamente.');}}
}
open.addEventListener('click',()=>{if(!visible())return;if(typeof dialog.showModal!=='function'){const f=$('app-flash');f.textContent='Atualize o navegador para cadastrar a assinatura.';f.classList.remove('hidden');return;}if(!dialog.open)dialog.showModal();load();});
ui.close.addEventListener('click',()=>close(true));
dialog.addEventListener('cancel',e=>{e.preventDefault();close(true);});
dialog.addEventListener('close',()=>{if(!dialog.open)clearState();});
ui.retry.addEventListener('click',()=>{if(!busy)load();});
ui.edit.addEventListener('click',()=>{if(!owner||!stored||busy||!visible())return;mode='draw';draft=[];pointer=null;ui.confirm.checked=false;draw();update();say('Desenhe sua assinatura. O cadastro não assina nenhum documento.');});
ui.clear.addEventListener('click',()=>{if(mode!=='draw'||busy)return;draft=[];pointer=null;ui.confirm.checked=false;draw();update();});
ui.disable.addEventListener('click',()=>{if(stored?.status!=='active'||busy)return;mode='disable';draft=[];pointer=null;ui.confirm.checked=false;draw();update();say('Desativar não modifica assinaturas já usadas em documentos. Confirme abaixo.');});
ui.confirm.addEventListener('change',update);
const point=e=>{const r=canvas.getBoundingClientRect();return [Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*1000),Math.round(Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))*1000)];};
function add(p){const s=draft[draft.length-1];if(!s||s.length>=1200||draft.reduce((n,x)=>n+x.length,0)>=2400)return;const last=s[s.length-1];if(last[0]!==p[0]||last[1]!==p[1])s.push(p);}
canvas.addEventListener('pointerdown',e=>{if(mode!=='draw'||busy||!owner||!visible()||pointer!==null||draft.length>=64||draft.reduce((n,x)=>n+x.length,0)>=2399||e.button!==0)return;e.preventDefault();pointer=e.pointerId;draft.push([point(e)]);ui.confirm.checked=false;try{canvas.setPointerCapture(e.pointerId);}catch{}draw();update();});
canvas.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;e.preventDefault();add(point(e));draw();});
function end(e,cancel=false){if(e.pointerId!==pointer)return;if(!cancel)add(point(e));const s=draft[draft.length-1];if(cancel||s?.length<2)draft.pop();pointer=null;draw();update();}
canvas.addEventListener('pointerup',e=>end(e));
canvas.addEventListener('pointercancel',e=>end(e,true));
canvas.addEventListener('lostpointercapture',e=>end(e,true));
ui.save.addEventListener('click',async()=>{
 if(ui.save.disabled||!stored||!owner||busy||!visible()||pointer!==null)return;
 const run=epoch,uid=owner,previous=stored,data=mode==='disable'?null:draft.map(s=>s.map(p=>p.slice()));
 busy=true;update();say('Salvando…');
 try{
  const verified=await authOwner();if(!current(run))return;if(verified!==uid){close();return;}
  const saved=await storeSignature(db,uid,previous,data,ui.confirm.checked);
  if(!current(run))return;
  const after=await authOwner();if(!current(run))return;if(after!==uid){close();return;}
  await load(saved.status==='disabled'?'Assinatura desativada.':'Assinatura salva. Cada documento exigirá confirmação própria.');
 }catch{if(current(run)){busy=false;owner=null;stored=null;draft=[];pointer=null;mode='view';ui.confirm.checked=false;draw();update();say('Não foi possível confirmar a gravação. Consulte novamente antes de tentar.');}}
});
$('btn-logout').addEventListener('click',()=>close());
db.auth.onAuthStateChange((event,session)=>{const next=session?.user?.id??null;if(event==='SIGNED_OUT'||(owner&&owner!==next)||(sessionId&&sessionId!==next))close();sessionId=next;});
new MutationObserver(()=>{if(dialog.open&&!visible())close();}).observe($('app-dashboard'),{attributes:true,attributeFilter:['class']});
const lock=$('clim-central-lock');if(lock)new MutationObserver(()=>{if(dialog.open&&!visible())close();}).observe(lock,{attributes:true,attributeFilter:['hidden']});
window.addEventListener('pagehide',()=>close());
})();
