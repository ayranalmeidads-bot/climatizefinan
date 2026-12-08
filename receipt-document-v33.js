/* Climatize 3.3 — receipt-v33.2, SQL12 R2. Private, per-receipt, no financial mutations. */
(function(){
'use strict';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, HASH=/^[a-f0-9]{64}$/;
const id=v=>{if(typeof v!=='string'||!UUID.test(v))throw Error('Identificador inválido.');return v;};
const txt=(v,max=2000)=>{if(v==null)return '';if(typeof v!=='string'||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))throw Error('Texto inválido.');return v.trim();};
const cent=v=>{if(!Number.isSafeInteger(v)||v<0)throw Error('Valor inválido.');return v;};
const money=v=>(v/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v)throw Error('Data inválida.');return v.split('-').reverse().join('/');};
function validateStrokes(strokes){
 if(!Array.isArray(strokes)||strokes.length<1||strokes.length>64)return false;
 let n=0,minX=1000,maxX=0,minY=1000,maxY=0;
 for(const s of strokes){if(!Array.isArray(s)||s.length<2||s.length>1200)return false;for(const p of s){if(!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isInteger(v)||v<0||v>1000)||++n>2400)return false;minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);}}
 return n>=6&&maxX-minX>=50&&maxY-minY>=20;
}
function canonicalSignature(strokes){if(!validateStrokes(strokes))throw Error('Traços inválidos.');return 'strokes-v1:'+JSON.stringify(strokes).replace(/,/g,', ');}
async function verifySignature(strokes,hash,cryptoProvider=globalThis.crypto){
 if(!HASH.test(hash||'')||!cryptoProvider?.subtle)throw Error('Integridade indisponível.');
 const digest=Array.from(new Uint8Array(await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(canonicalSignature(strokes)))),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!==hash)throw Error('Assinatura divergente.');
}
function snapshot(d,expected){
 if(!d||!expected||d.template_version!=='receipt-v33.2'||id(d.user_id)!==id(expected.user_id)||id(d.quote_id)!==id(expected.quote_id)||id(d.receipt_id)!==id(expected.receipt_id))throw Error('Conta ou documento divergente.');
 const p=d.commercial_data||{},c=d.customer||{};
 if(!txt(p.responsible_name,160)||!txt(c.name,300)||!UUID.test(d.signature_version_id||'')||!HASH.test(d.signature_sha256||''))throw Error('Identificação incompleta.');
 const received=cent(d.received_cents),total=cent(d.service_total_cents),paid=cent(d.paid_at_issue_cents),subtotal=cent(d.subtotal_cents),discount=cent(d.discount_cents);
 if(!received||!total||paid<received||paid>total||!Array.isArray(d.items)||!d.items.length||d.items.length>500||!['contracted','performed'].includes(d.items_basis))throw Error('Conciliação inválida.');
 const items=d.items.map(x=>({description:txt(x.description),quantity:txt(x.quantity,80),amount:cent(x.amount_cents)}));
 if(items.some(x=>!x.description||!x.quantity)||items.reduce((n,x)=>n+x.amount,0)!==subtotal||subtotal-discount!==total)throw Error('Totais divergentes.');
 const identity=[['Nome comercial',p.business_name],['Responsável',p.responsible_name],['CNPJ',p.cnpj],['Telefone / WhatsApp',p.phone],['E-mail',p.email],['Endereço',p.address],['Cidade',p.city]].map(([k,v])=>[k,txt(v,300)]).filter(([,v])=>v).map(([k,v])=>k+': '+v);
 return {identity,customer:txt(c.name,300),payment_date:date(d.payment_date),payment_method:txt(d.payment_method,100),items,basis:d.items_basis,subtotal,discount,total,received,paid,balance:total-paid,footer:txt(p.document_footer,1000),quote_id:d.quote_id,receipt_id:d.receipt_id};
}
function preview(envelope,expected){
 if(envelope?.status!=='preview'||!HASH.test(envelope.preview_hash||''))throw Error('Prévia indisponível.');
 const m=snapshot(envelope.snapshot,expected);
 if(!validateStrokes(envelope.signature_strokes))throw Error('Assinatura indisponível.');
 return {...m,hash:envelope.preview_hash,strokes:envelope.signature_strokes,signatureHash:envelope.snapshot.signature_sha256};
}
function model(envelope,expected){
 if(envelope?.status!=='valid')throw Error('Recibo indisponível ou anulado.');
 const d=envelope.document,m=snapshot(d,expected),s=d.signature||{};
 id(d.id);
 if(d.version!==1||!HASH.test(d.preview_sha256||'')||!Number.isFinite(Date.parse(d.issued_at))||s.confirmed!==true||s.user_id!==d.user_id||s.document_id!==d.id||s.method!=='handwritten-electronic'||s.asset_version_id!==d.signature_version_id||s.sha256!==d.signature_sha256||s.confirmed_at!==d.issued_at||s.format!=='strokes-v1'||!validateStrokes(s.strokes))throw Error('Confirmação inválida.');
 return {...m,id:d.id,version:d.version,issued_at:d.issued_at,hash:d.preview_sha256,strokes:s.strokes,signatureHash:s.sha256};
}
async function request(db,expected,hash=null){
 id(expected.user_id);id(expected.quote_id);id(expected.receipt_id);if(hash!==null&&!HASH.test(hash))throw Error('Hash inválido.');
 const r=await db.rpc('climatize_v33_receipt_document',{p_quote_id:expected.quote_id,p_receipt_id:expected.receipt_id,p_confirm_hash:hash});
 if(r.error)throw Error('Não foi possível confirmar o recibo. Consulte novamente.');
 const e=r.data;if(e?.status==='valid'){model(e,expected);return e;}
 if(e?.status==='preview'&&hash===null){preview(e,expected);return e;}
 if(['profile_required','signature_required','invalidated'].includes(e?.status))return e;
 throw Error('Resposta indisponível.');
}
function sections(m){
 return [['PRESTADOR',m.identity],['CLIENTE',[m.customer]],[(m.basis==='performed'?'SERVIÇOS EXECUTADOS':'SERVIÇOS CONTRATADOS / PREVISTOS'),[...m.items.map(x=>x.quantity+' × '+x.description+' — '+money(x.amount)),'Subtotal: '+money(m.subtotal),'Desconto: '+money(m.discount),'Total de referência: '+money(m.total)]],['RECEBIMENTO REGISTRADO',['Valor deste pagamento: '+money(m.received),'Data do pagamento: '+m.payment_date,'Forma registrada: '+(m.payment_method||'Não informada'),'Acumulado conciliado na emissão: '+money(m.paid),'Saldo de referência na emissão: '+money(m.balance),m.balance?'Na emissão, havia saldo de referência em aberto.':'Na emissão, o acumulado correspondia ao total de referência.','Este recibo comprova somente o valor deste recebimento. Consulte o histórico para situação atual.','Este documento não certifica a execução de serviços previstos.']],['DECLARAÇÃO',['Declaro ter recebido o valor deste pagamento, referente aos serviços discriminados.',...(m.footer?[m.footer]:[]),'Documento não fiscal. Não substitui nota fiscal quando obrigatória.','Assinatura manuscrita eletrônica, não certificada ICP-Brasil.']]];
}
async function render({jsPDF,envelope,expected,logoData,verifyCurrent,cryptoProvider=globalThis.crypto}){
 const m=model(envelope,expected);
 if(!logoData||typeof verifyCurrent!=='function'||!await verifyCurrent())throw Error('Validação atual indisponível.');
 await verifySignature(m.strokes,m.signatureHash,cryptoProvider);
 const doc=new jsPDF({unit:'mm',format:'a4'});let y=0;const ink=[27,52,59],teal=[7,79,85];
 function page(){doc.setFillColor(...teal);doc.rect(0,0,210,34,'F');doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text('CLIMATIZE AR-CONDICIONADO',196,13,{align:'right'});doc.setFontSize(9);doc.text('RECIBO DE PAGAMENTO',196,22,{align:'right'});doc.addImage(logoData,'PNG',14,3,40,27);doc.setTextColor(...ink);doc.setFontSize(7);doc.text('Documento não fiscal · ID '+m.id,14,286);y=43;}
 function ensure(h){if(y+h>276){doc.addPage();page();}}
 function line(v,bold=false,size=9){doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);for(const l of doc.splitTextToSize(v,182)){ensure(5);doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...ink);doc.text(l,14,y);y+=5;}}
 page();line('Versão '+m.version+' · Orçamento '+m.quote_id);line('Recebimento '+m.receipt_id,false,8);line('Emitido em '+new Date(m.issued_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}),false,8);
 for(const [heading,rows] of sections(m)){ensure(14);y+=3;line(heading,true,11);for(const v of rows)line(v);}
 ensure(45);doc.setDrawColor(...ink);doc.setLineWidth(.35);for(const stroke of m.strokes)for(let i=1;i<stroke.length;i++){const a=stroke[i-1],b=stroke[i];doc.line(14+a[0]*.080,y+a[1]*.027,14+b[0]*.080,y+b[1]*.027);}y+=30;line('Assinatura confirmada em '+new Date(m.issued_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}),false,8);
 line('Integridade da prévia: '+m.hash,false,7);
 if(!await verifyCurrent())throw Error('Validade ou sessão alterada.');
 return doc;
}
const api={preview,model,request,render,sections,validateStrokes,canonicalSignature,verifySignature};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
window.ClimatizeReceiptDocument=Object.freeze(api);
const $=id=>document.getElementById(id),db=typeof supabase10==='undefined'?null:supabase10;
const dialog=$('cl33-receipt-dialog'),status=$('cl33-receipt-status'),body=$('cl33-receipt-body'),canvas=$('cl33-receipt-signature'),confirm=$('cl33-receipt-confirm'),label=$('cl33-receipt-confirm-wrap'),action=$('cl33-receipt-action'),settings=$('cl33-receipt-settings'),retry=$('cl33-receipt-retry');
if(!db||!dialog||!status||!body||!canvas||!confirm||!label||!action||!settings||!retry)return;
const ctx=canvas.getContext('2d');if(!ctx)return;
let generation=0,state=null,owner=null,sessionId=null,busy=false;
const visible=()=>!$('app-dashboard').classList.contains('hidden')&&!window.ClimatizeAuthFlow?.isBlockingDashboard()&&!!$('clim-central-lock')&&$('clim-central-lock').hidden;
const live=s=>state===s&&s.generation===generation&&owner===s.expected.user_id&&dialog.open&&visible()&&s.guard();
function say(s){status.textContent=s;}
function resetView(){body.replaceChildren();ctx.clearRect(0,0,canvas.width,canvas.height);canvas.hidden=true;label.hidden=true;confirm.checked=false;confirm.disabled=false;action.disabled=true;action.hidden=true;settings.hidden=true;retry.hidden=true;}
function close(){generation++;state=null;owner=null;busy=false;resetView();say('');if(dialog.open)dialog.close();}
async function verify(s){if(!live(s))throw Error('Sessão alterada.');const u=await db.auth.getUser();if(!live(s)||u.error||u.data?.user?.id!==s.expected.user_id)throw Error('Sessão alterada.');}
function showModel(m,isPreview){body.replaceChildren();const add=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;body.append(e);};add('p',isPreview?'PRÉVIA — ainda não é um recibo emitido.':'Recibo registrado · '+m.id);add('p','Orçamento '+m.quote_id+' · Recebimento '+m.receipt_id);if(!isPreview)add('p','Emitido em '+new Date(m.issued_at).toLocaleString('pt-BR'));for(const [title,rows] of sections(m)){add('h3',title);for(const row of rows)add('p',row);}ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#123b45';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';for(const s of m.strokes){ctx.beginPath();ctx.moveTo(s[0][0]*canvas.width/1000,s[0][1]*canvas.height/1000);for(const p of s.slice(1))ctx.lineTo(p[0]*canvas.width/1000,p[1]*canvas.height/1000);ctx.stroke();}canvas.hidden=false;}
async function load(s){
 resetView();busy=true;s.envelope=null;s.model=null;s.setting=null;say('Consultando o recebimento conciliado…');
 try{await verify(s);const e=await request(db,s.expected);await verify(s);if(!live(s))return;
  if(e.status==='profile_required'||e.status==='signature_required'){s.setting=e.status;settings.hidden=false;settings.textContent=e.status==='profile_required'?'Abrir configurações comerciais':'Cadastrar assinatura';say(e.status==='profile_required'?'Cadastre seus dados comerciais uma vez.':'Cadastre sua assinatura antes de emitir.');return;}
  if(e.status==='invalidated'){say('Recibo invalidado. O pagamento não está mais conciliado. Não é possível baixar como válido.');return;}
  const p=e.status==='preview'?preview(e,s.expected):model(e,s.expected);await verifySignature(p.strokes,p.signatureHash);await verify(s);if(!live(s))return;
  s.envelope=e;s.model=p;showModel(p,e.status==='preview');action.hidden=false;label.hidden=e.status!=='preview';action.textContent=e.status==='preview'?'Confirmar e gerar recibo':'Baixar recibo PDF';action.disabled=e.status==='preview';say(e.status==='preview'?'Confira os dados e confirme o uso da assinatura neste recebimento.':'Documento registrado. A validade será verificada antes do download.');
 }catch{if(live(s)){resetView();retry.hidden=false;say('Não foi possível consultar o recibo. Confira a conexão e tente novamente.');}else if(state===s)close();}
 finally{if(state===s)busy=false;}
}
window.ClimatizeReceiptUI=Object.freeze({open(q,p,uid,guard){
 if(!visible()||typeof guard!=='function'||!guard()||!q||!p||q.user_id!==uid||p.user_id!==uid||p.orcamento_id!==q.id)return;
 if(typeof dialog.showModal!=='function'){const f=$('app-flash');f.textContent='Atualize o navegador para abrir o recibo.';f.classList.remove('hidden');return;}
 close();owner=uid;state={generation,expected:{user_id:uid,quote_id:q.id,receipt_id:p.id},guard};dialog.showModal();load(state);
},close});
$('cl33-receipt-close').addEventListener('click',close);
dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
dialog.addEventListener('close',()=>{if(!dialog.open&&state)close();});
confirm.addEventListener('change',()=>{action.disabled=busy||!confirm.checked;});
retry.addEventListener('click',()=>{if(state&&!busy)load(state);});
settings.addEventListener('click',()=>{const target=state?.setting==='profile_required'?'cl33-commercial-open':'cl33-signature-open';close();$(target)?.click();});
action.addEventListener('click',async()=>{
 const s=state;if(!s||busy||action.disabled||!s.envelope||!s.model||!live(s))return;
 const issue=s.envelope.status==='preview';if(issue&&!confirm.checked)return;
 busy=true;action.disabled=true;confirm.disabled=true;retry.hidden=true;say('Verificando a validade do documento…');
 try{await verify(s);
  if(!window.jspdf?.jsPDF)throw Error('Biblioteca de PDF indisponível.');
  const res=await fetch('climatize.png');if(!res.ok)throw Error('Logo indisponível.');
  const logoData=await new Promise((resolve,reject)=>{res.blob().then(blob=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob);},reject);});await verify(s);
  let e=await request(db,s.expected,issue?s.model.hash:null);await verify(s);
  if(e.status!=='valid')throw Error('Recibo indisponível. Confira novamente.');
  const docModel=model(e,s.expected);
  // Concurrent confirmation may return an existing receipt. Require the exact preview or prior document.
  if(docModel.hash!==s.model.hash||(!issue&&docModel.id!==s.model.id))throw Error('Documento alterado. Consulte novamente.');
  const verifyCurrent=async()=>{await verify(s);const fresh=await request(db,s.expected);await verify(s);return fresh.status==='valid'&&fresh.document.id===docModel.id&&fresh.document.preview_sha256===docModel.hash;};
  const doc=await render({jsPDF:window.jspdf.jsPDF,envelope:e,expected:s.expected,logoData,verifyCurrent});
  if(!live(s))throw Error('Sessão alterada.');
  doc.save('Climatize_Recibo_'+docModel.id+'.pdf');s.envelope=e;s.model=docModel;showModel(docModel,false);label.hidden=true;confirm.checked=false;action.textContent='Baixar recibo PDF';say('Recibo registrado. Download solicitado.');
 }catch{if(live(s)){resetView();retry.hidden=false;say('Não foi possível confirmar o download. O documento pode já ter sido registrado; consulte novamente antes de tentar.');}else if(state===s)close();}
 finally{if(state===s){busy=false;confirm.disabled=false;if(!action.hidden)action.disabled=false;}}
});
$('btn-logout').addEventListener('click',close);
db.auth.onAuthStateChange((event,session)=>{const next=session?.user?.id??null;if(event==='SIGNED_OUT'||(owner&&owner!==next)||(sessionId&&sessionId!==next))close();sessionId=next;});
new MutationObserver(()=>{if(dialog.open&&!visible())close();}).observe($('app-dashboard'),{attributes:true,attributeFilter:['class']});
const lock=$('clim-central-lock');if(lock)new MutationObserver(()=>{if(dialog.open&&!visible())close();}).observe(lock,{attributes:true,attributeFilter:['hidden']});
window.addEventListener('pagehide',close);
})();
