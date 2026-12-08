/* Climatize v33 — warranty-v33.1 / SQL14. No financial mutation. */
(function(){
'use strict';
const sig=typeof module==='object'&&module.exports?require('./receipt-document-v33.js'):window.ClimatizeReceiptDocument;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,HASH=/^[a-f0-9]{64}$/;
const requireThat=v=>{if(!v)throw Error('Documento indisponível ou divergente.');};
const id=v=>{requireThat(typeof v==='string'&&UUID.test(v));return v;};
const hash=v=>{requireThat(typeof v==='string'&&HASH.test(v));return v;};
const txt=(v,max=2000)=>{if(v==null)return '';requireThat(typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v));return v.trim();};
const day=v=>{requireThat(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v);return v;};
const stamp=v=>{requireThat(typeof v==='string'&&Number.isFinite(Date.parse(v)));return v;};
function snapshot(s,e){
 requireThat(s&&e&&s.template_version==='warranty-v33.1'&&id(s.user_id)===id(e.user_id)&&id(s.quote_id)===id(e.quote_id)&&id(s.completion_id)===id(e.completion_id)&&s.completion_version===e.completion_version&&Number.isInteger(s.completion_version)&&s.completion_version>0&&hash(s.completion_sha256)===hash(e.completion_sha256)&&s.legal_warranty_preserved===true);
 requireThat(Number.isInteger(s.additional_warranty_days)&&s.additional_warranty_days>=0&&s.additional_warranty_days<=3650&&Array.isArray(s.items)&&s.items.length>0&&s.items.length<=500);
 const customer=txt(s.customer?.name,160),p=s.commercial_data||{},responsible=txt(p.responsible_name,160);requireThat(customer&&responsible);
 const items=s.items.map(x=>{const description=txt(x.description),quantity=txt(x.quantity,80);requireThat(description&&/^\d+(\.\d+)?$/.test(quantity)&&Number.isFinite(Number(quantity))&&Number(quantity)>0);return {description,quantity};});
 return {customer,service_address:txt(s.customer.service_address,2000),identity:[['Nome comercial',p.business_name],['Responsável',responsible],['CNPJ',p.cnpj],['Telefone / WhatsApp',p.phone],['E-mail',p.email],['Endereço',p.address],['Cidade',p.city]].map(([k,v])=>[k,txt(v,300)]).filter(([,v])=>v),items,completed_on:day(s.completed_on),additional_days:s.additional_warranty_days,terms:txt(s.warranty_terms),exclusions:txt(s.exclusions),signature_version:id(s.signature_version_id),signature_hash:hash(s.signature_sha256),completion_version:s.completion_version,quote_id:s.quote_id,completion_id:s.completion_id};
}
function preview(r,e){requireThat(r?.status==='preview'&&sig.validateStrokes(r.signature_strokes));return {...snapshot(r.snapshot,e),hash:hash(r.preview_hash),strokes:r.signature_strokes};}
function documentModel(r,e){requireThat(r?.status==='valid');const d=r.document,s=d?.signature,m=snapshot(d,e);requireThat(s&&s.confirmed===true&&s.user_id===e.user_id&&s.document_id===id(d.id)&&s.method==='handwritten-electronic'&&s.asset_version_id===m.signature_version&&s.sha256===m.signature_hash&&s.confirmed_at===stamp(d.issued_at)&&s.format==='strokes-v1'&&sig.validateStrokes(s.strokes));return {...m,id:d.id,issued_at:d.issued_at,hash:hash(d.preview_sha256),strokes:s.strokes};}
async function request(db,e,confirmation=null){id(e.user_id);id(e.quote_id);id(e.completion_id);if(confirmation!==null)hash(confirmation);const {data,error}=await db.rpc('climatize_v33_warranty_document',{p_quote_id:e.quote_id,p_completion_id:e.completion_id,p_confirm_hash:confirmation});requireThat(!error&&data);if(data.status==='valid'){const m=documentModel(data,e);requireThat(confirmation===null||m.hash===confirmation);return data;}if(data.status==='preview'&&confirmation===null){preview(data,e);return data;}requireThat(['invalidated','superseded','needs_review','profile_required','signature_required'].includes(data.status));return data;}
async function history(db,e){const {data,error}=await db.rpc('climatize_v33_warranty_history',{p_quote_id:id(e.quote_id)});requireThat(!error&&data?.status==='history'&&id(data.user_id)===id(e.user_id)&&id(data.quote_id)===e.quote_id&&Array.isArray(data.documents));const seen=new Set();return data.documents.map(d=>{requireThat(!seen.has(id(d.id))&&Number.isInteger(d.completion_version)&&d.completion_version>0&&['current','superseded','needs_review','invalidated'].includes(d.status));seen.add(d.id);return {id:d.id,completion_id:id(d.completion_id),completion_version:d.completion_version,issued_at:stamp(d.issued_at),status:d.status};});}
function sections(m){return [['PRESTADOR',m.identity.map(([k,v])=>k+': '+v)],['CLIENTE E LOCAL',[m.customer,...(m.service_address?[m.service_address]:[])]],['SERVIÇOS EXECUTADOS',m.items.map(x=>x.quantity+' × '+x.description)],['CONCLUSÃO E GARANTIA',['Data efetiva: '+m.completed_on.split('-').reverse().join('/'),'Garantia contratual adicional: '+m.additional_days+' dia(s)',...(m.terms?[m.terms]:[]),...(m.exclusions?['Exclusões contratuais: '+m.exclusions]:[]),'Os direitos e a garantia legal aplicáveis permanecem preservados.','Este certificado não comprova pagamento ou quitação.','Assinatura manuscrita eletrônica, não certificada ICP-Brasil.']]];}
async function render({jsPDF,envelope,expected,logoData,verifyCurrent,cryptoProvider=globalThis.crypto}){
 const m=documentModel(envelope,expected);requireThat(logoData&&typeof verifyCurrent==='function'&&await verifyCurrent());
 await sig.verifySignature(m.strokes,m.signature_hash,cryptoProvider);
 const doc=new jsPDF({unit:'mm',format:'a4'});let y=0;const ink=[27,52,59],teal=[7,79,85];
 function page(){doc.setFillColor(...teal);doc.rect(0,0,210,34,'F');doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text('CLIMATIZE AR-CONDICIONADO',196,13,{align:'right'});doc.setFontSize(9);doc.text('CERTIFICADO DE GARANTIA',196,22,{align:'right'});doc.addImage(logoData,'PNG',14,3,40,27);doc.setTextColor(...ink);doc.setFontSize(7);doc.text('Certificado · ID '+m.id,14,286);y=43;}
 function ensure(h){if(y+h>276){doc.addPage();page();}}
 function line(v,bold=false,size=9){doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);for(const l of doc.splitTextToSize(v,182)){ensure(5);doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...ink);doc.text(l,14,y);y+=5;}}
 page();line('Conclusão v'+m.completion_version+' · Orçamento '+m.quote_id);line('Conclusão '+m.completion_id,false,8);line('Emitido em '+new Date(m.issued_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}),false,8);
 for(const [heading,rows] of sections(m)){ensure(14);y+=3;line(heading,true,11);for(const v of rows)line(v);}
 ensure(45);doc.setDrawColor(...ink);doc.setLineWidth(.35);for(const stroke of m.strokes)for(let i=1;i<stroke.length;i++){const a=stroke[i-1],b=stroke[i];doc.line(14+a[0]*.080,y+a[1]*.027,14+b[0]*.080,y+b[1]*.027);}y+=30;line('Assinatura confirmada em '+new Date(m.issued_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}),false,8);line('Integridade da prévia: '+m.hash,false,7);
 requireThat(await verifyCurrent());return doc;
}
const api=Object.freeze({snapshot,preview,documentModel,request,history,sections,render});
if(typeof module==='object'&&module.exports){module.exports=api;return;}
window.ClimatizeWarranty=api;
const $=id=>document.getElementById(id),db=typeof supabase10==='undefined'?null:supabase10;
const dialog=$('cl33-warranty-dialog');if(!db||!dialog||!sig)return;
const ui={status:$('cl33-warranty-status'),history:$('cl33-warranty-history'),body:$('cl33-warranty-body'),canvas:$('cl33-warranty-signature'),confirm:$('cl33-warranty-confirm'),wrap:$('cl33-warranty-confirm-wrap'),action:$('cl33-warranty-action'),retry:$('cl33-warranty-retry'),settings:$('cl33-warranty-settings'),close:$('cl33-warranty-close')};
const ctx=ui.canvas.getContext('2d');if(!ctx)return;
let state=null,generation=0,busy=false,owner=null,sessionId=null;
const visible=()=>!$('app-dashboard').classList.contains('hidden')&&!window.ClimatizeAuthFlow?.isBlockingDashboard()&&!!$('clim-central-lock')&&$('clim-central-lock').hidden;
const live=s=>state===s&&s.generation===generation&&owner===s.expected.user_id&&dialog.open&&visible()&&s.guard();
const say=v=>{ui.status.textContent=v;};
function resetView(){ui.body.replaceChildren();ctx.clearRect(0,0,ui.canvas.width,ui.canvas.height);ui.canvas.hidden=true;ui.wrap.hidden=true;ui.confirm.checked=false;ui.confirm.disabled=false;ui.action.hidden=true;ui.action.disabled=true;ui.settings.hidden=true;ui.retry.hidden=true;}
function close(){generation++;state=null;owner=null;busy=false;resetView();ui.history.replaceChildren();say('');if(dialog.open)dialog.close();}
async function verify(s){requireThat(live(s));const r=await db.auth.getUser();requireThat(live(s)&&!r.error&&r.data?.user?.id===s.expected.user_id);}
function append(node,tag,v){const e=document.createElement(tag);e.textContent=v;node.append(e);}
function showHistory(rows){ui.history.replaceChildren();append(ui.history,'h3','Histórico de certificados');if(!rows.length)append(ui.history,'p','Nenhum certificado registrado.');const names={current:'Vigente',superseded:'Substituído',needs_review:'Requer reconferência',invalidated:'Invalidado'};for(const r of rows)append(ui.history,'p','Conclusão v'+r.completion_version+' · '+names[r.status]+' · '+new Date(r.issued_at).toLocaleString('pt-BR')+' · '+r.id);}
function showModel(m,isPreview){ui.body.replaceChildren();append(ui.body,'p',isPreview?'PRÉVIA — ainda não é certificado emitido.':'Certificado registrado · '+m.id);append(ui.body,'p','Conclusão v'+m.completion_version+' · Orçamento '+m.quote_id);if(!isPreview)append(ui.body,'p','Emitido em '+new Date(m.issued_at).toLocaleString('pt-BR'));for(const [title,rows] of sections(m)){append(ui.body,'h3',title);for(const row of rows)append(ui.body,'p',row);}ctx.fillStyle='#fff';ctx.fillRect(0,0,ui.canvas.width,ui.canvas.height);ctx.strokeStyle='#123b45';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';for(const s of m.strokes){ctx.beginPath();ctx.moveTo(s[0][0]*ui.canvas.width/1000,s[0][1]*ui.canvas.height/1000);for(const p of s.slice(1))ctx.lineTo(p[0]*ui.canvas.width/1000,p[1]*ui.canvas.height/1000);ctx.stroke();}ui.canvas.hidden=false;}
function unavailable(s,status){const messages={invalidated:'Serviço ou certificado invalidado.',superseded:'Certificado substituído. Consulte a conclusão atual.',needs_review:'Confira novamente a conclusão do serviço.',not_completed:'Serviço ainda não concluído.',date_required:'Registre a data efetiva e a garantia antes de emitir.',profile_required:'Cadastre seus dados comerciais.',signature_required:'Cadastre sua assinatura.'};s.setting=status;ui.settings.hidden=!['profile_required','signature_required'].includes(status);ui.settings.textContent=status==='profile_required'?'Configurações comerciais':'Cadastrar assinatura';say(messages[status]||'Certificado indisponível.');}
function failure(s){if(live(s)){resetView();ui.history.replaceChildren();ui.retry.hidden=false;say('Não foi possível confirmar a operação. Consulte novamente; o certificado pode já ter sido registrado.');}else if(state===s)close();}
async function load(s){resetView();ui.history.replaceChildren();busy=true;s.envelope=null;s.model=null;s.setting=null;say('Consultando conclusão e certificados…');
 try{await verify(s);const rows=await history(db,s.expected);await verify(s);showHistory(rows);
 const completion=await window.ClimatizeCompletion.current(db,s.expected);await verify(s);
 if(completion.status!=='recorded'){unavailable(s,completion.status);return;}
 const r=completion.record;window.ClimatizeCompletion.record(r,s.expected);
 s.expected={...s.expected,completion_id:id(r.id),completion_version:r.version,completion_sha256:hash(r.confirmation_sha256)};
 const e=await request(db,s.expected);await verify(s);
 if(!['preview','valid'].includes(e.status)){unavailable(s,e.status);return;}
 const model=e.status==='preview'?preview(e,s.expected):documentModel(e,s.expected);await sig.verifySignature(model.strokes,model.signature_hash);await verify(s);
 s.envelope=e;s.model=model;showModel(model,e.status==='preview');ui.wrap.hidden=e.status!=='preview';ui.action.hidden=false;ui.action.disabled=e.status==='preview';ui.action.textContent=e.status==='preview'?'Confirmar e gerar certificado':'Baixar certificado PDF';say(e.status==='preview'?'Confira os dados e autorize a assinatura neste certificado.':'Documento registrado. A validade será verificada antes do download.');
 }catch{failure(s);}finally{if(state===s)busy=false;}
}
window.ClimatizeWarrantyUI=Object.freeze({open(q,uid,guard){if(!visible()||q?.user_id!==uid||q.status!=='realizado'||typeof guard!=='function'||!guard()||typeof dialog.showModal!=='function')return;close();owner=uid;state={generation,expected:{user_id:uid,quote_id:q.id,quote_revision:q.atualizado_em},guard};dialog.showModal();load(state);},close});
ui.close.addEventListener('click',close);dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('close',()=>{if(!dialog.open&&state)close();});ui.retry.addEventListener('click',()=>{if(state&&!busy)load(state);});
ui.confirm.addEventListener('change',()=>{ui.action.disabled=busy||!ui.confirm.checked;});
ui.settings.addEventListener('click',()=>{const target=state?.setting==='profile_required'?'cl33-commercial-open':'cl33-signature-open';close();$(target)?.click();});
ui.action.addEventListener('click',async()=>{const s=state;if(!s||busy||!s.model||!s.envelope||!live(s)||ui.action.disabled)return;const issue=s.envelope.status==='preview';if(issue&&!ui.confirm.checked)return;busy=true;ui.action.disabled=true;ui.confirm.disabled=true;say('Conferindo validade…');
 try{await verify(s);requireThat(window.jspdf?.jsPDF);const response=await fetch('climatize.png');requireThat(response.ok);const logoData=await new Promise((resolve,reject)=>{response.blob().then(blob=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob);},reject);});await verify(s);
 const e=await request(db,s.expected,issue?s.model.hash:null);await verify(s);const model=documentModel(e,s.expected);requireThat(model.hash===s.model.hash&&(issue||model.id===s.model.id));
 const verifyCurrent=async()=>{await verify(s);const fresh=await request(db,s.expected);await verify(s);return fresh.status==='valid'&&fresh.document.id===model.id&&fresh.document.preview_sha256===model.hash;};
 const doc=await render({jsPDF:window.jspdf.jsPDF,envelope:e,expected:s.expected,logoData,verifyCurrent});await verify(s);
 doc.save('Climatize_Garantia_'+model.id+'.pdf');s.envelope=e;s.model=model;showModel(model,false);ui.wrap.hidden=true;ui.confirm.checked=false;ui.action.textContent='Baixar certificado PDF';say('Certificado registrado. Download solicitado.');
 const rows=await history(db,s.expected);await verify(s);showHistory(rows);
 }catch{failure(s);}finally{if(state===s){busy=false;ui.confirm.disabled=false;if(!ui.action.hidden)ui.action.disabled=false;}}
});
$('btn-logout').addEventListener('click',close);db.auth.onAuthStateChange((event,session)=>{const next=session?.user?.id??null;if(event==='SIGNED_OUT'||(owner&&owner!==next)||(sessionId&&sessionId!==next))close();sessionId=next;});
new MutationObserver(()=>{if(dialog.open&&!visible())close();}).observe($('app-dashboard'),{attributes:true,attributeFilter:['class']});
const lock=$('clim-central-lock');if(lock)new MutationObserver(()=>{if(dialog.open&&!visible())close();}).observe(lock,{attributes:true,attributeFilter:['hidden']});
window.addEventListener('pagehide',close);
})();
