/* Climatize 3.2 RC6 — Pix estático, isolado do Financeiro. Não consulta DICT nem confirma pagamentos. */
(()=>{'use strict';
const $=id=>document.getElementById(id), db=typeof supabase10!=='undefined'?supabase10:null, field='climatize_pix_v1';
const enc=new TextEncoder(), types=['evp','email','phone','cpf','cnpj'];
let uid=null, cfg=null, art=null, revision=0, busy=false, pendingSave=false, hasStored=false, returnFocus=null;
const visible=()=>!$('app-dashboard').classList.contains('hidden')&& !$('modulo-pix').classList.contains('hidden');
const locked=()=>!!($('clim-central-lock')&&!$('clim-central-lock').hidden);
const ready=()=>visible()&&!locked()&&!!uid;
const status=t=>{$('pix-status').textContent=t||'';};
function validDoc(s,cnpj){if(!/^\d+$/.test(s)||s.length!==(cnpj?14:11)||/^(\d)\1+$/.test(s))return false;let x=s.slice(0,-2);for(let i=0;i<2;i++){let sum=0;for(let j=0;j<x.length;j++){const w=cnpj?2+(x.length-1-j)%8:x.length+1-j;sum+=Number(x[j])*w;}const d=cnpj?(sum%11<2?0:11-sum%11):((sum*10)%11)%10;x+=d;}return x===s;}
function cleanText(v,max){v=String(v??'').trim().replace(/\s+/g,' ');if(!v||v.length>max||/[\x00-\x1f\x7f]/.test(v))throw Error('Confira o nome, a cidade e o telefone comercial.');return v;}
function ascii(v,max){let s=v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9 .'-]/g,' ').replace(/\s+/g,' ').trim().slice(0,max).trim();if(!s)throw Error('Nome ou cidade incompatível com o padrão Pix.');return s;}
function normalize(raw){if(!raw||!types.includes(raw.type))throw Error('Selecione o tipo da chave.');let key=String(raw.key??'').trim();const type=raw.type;
 if(type==='evp'){key=key.toLowerCase();if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(key))throw Error('Copie a chave aleatória completa do banco (36 caracteres).');}
 if(type==='email'){key=key.toLowerCase();if(!/^[\x21-\x7e]+$/.test(key)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)||key.length>77)throw Error('E-mail Pix inválido.');}
 if(type==='phone'){if(!/^[+\d ().-]+$/.test(key))throw Error('Telefone Pix inválido.');let digits=key.replace(/\D/g,'');if(key.startsWith('+'))key='+'+digits;else if(digits.length===11)key='+55'+digits;else if(digits.length===13&&digits.startsWith('55'))key='+'+digits;else throw Error('Informe o DDD e o celular, ou o número com + e código do país.');if(!/^\+[1-9]\d{9,14}$/.test(key))throw Error('Telefone Pix inválido.');}
 if(type==='cpf'||type==='cnpj'){if(!/^[\d .\/-]+$/.test(key))throw Error('Informe apenas os dígitos do documento.');key=key.replace(/\D/g,'');if(!validDoc(key,type==='cnpj'))throw Error('Documento inválido. Confira a chave no banco.');}
 const name=cleanText(raw.name,80),city=cleanText(raw.city,60),phone=cleanText(raw.phone,30);if(!/^[+\d ().-]+$/.test(phone)||phone.replace(/\D/g,'').length<10||phone.replace(/\D/g,'').length>15)throw Error('Informe um telefone comercial válido.');
 ascii(name,25);ascii(city,15);return {type,key,name,city,phone};}
function tlv(id,s){const n=enc.encode(s).length;if(n>99)throw Error('Campo Pix muito longo.');return id+String(n).padStart(2,'0')+s;}
function crc(s){let c=0xffff;for(const b of enc.encode(s)){c^=b<<8;for(let i=0;i<8;i++)c=((c<<1)^((c&0x8000)?0x1021:0))&0xffff;}return c.toString(16).toUpperCase().padStart(4,'0');}
function payload(c){const s=tlv('00','01')+tlv('26',tlv('00','br.gov.bcb.pix')+tlv('01',c.key))+tlv('52','0000')+tlv('53','986')+tlv('58','BR')+tlv('59',ascii(c.name,25))+tlv('60',ascii(c.city,15))+tlv('62',tlv('05','***'))+'6304';return s+crc(s);}
function blobFromData(url,type){const str=atob(url.split(',')[1]), bytes=Uint8Array.from(str,x=>x.charCodeAt(0));return new Blob([bytes],{type});}
function drawCard(c,logo){const code=payload(c),m=window.ClimatizePixQR(code),can=document.createElement('canvas');can.width=1080;can.height=1350;const g=can.getContext('2d');
 const grad=g.createLinearGradient(0,0,1080,1350);grad.addColorStop(0,'#effbfc');grad.addColorStop(.42,'#ffffff');grad.addColorStop(1,'#e5f7f8');g.fillStyle=grad;g.fillRect(0,0,1080,1350);
 function wave(color,x,y,side){g.fillStyle=color;g.beginPath();g.moveTo(x,y);if(side===1){g.lineTo(365,0);g.quadraticCurveTo(100,44,0,240);}else{g.lineTo(710,1350);g.quadraticCurveTo(985,1300,1080,1110);}g.closePath();g.fill();}
 wave('#0d8394',0,0,1);wave('#58d3d9',0,0,1);g.fillStyle='#0d8394';g.beginPath();g.moveTo(0,0);g.lineTo(255,0);g.quadraticCurveTo(75,30,0,167);g.fill();wave('#5fd6dc',1080,1350,-1);g.fillStyle='#0d8394';g.beginPath();g.moveTo(1080,1350);g.lineTo(820,1350);g.quadraticCurveTo(1020,1310,1080,1190);g.fill();
 g.strokeStyle='#8cd7dc';g.lineWidth=3;g.strokeRect(12,12,1056,1326);
 const k=Math.min(500/logo.naturalWidth,215/logo.naturalHeight);g.drawImage(logo,(1080-logo.naturalWidth*k)/2,40+(215-logo.naturalHeight*k)/2,logo.naturalWidth*k,logo.naturalHeight*k);
 function text(t,y,size,color,weight,max=960){g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;let sz=size;do{g.font=`${weight} ${sz}px Arial, sans-serif`;if(g.measureText(t).width<=max)break;sz--;}while(sz>18);g.fillText(t,540,y,max);}
 g.fillStyle='#087e90';g.beginPath();g.roundRect(106,282,868,92,40);g.fill();text('PAGUE COM PIX',328,64,'#ffffff','800');
 // QR strictly integer pixels, four-module white quiet zone, no graphic overlaid.
 const step=Math.floor(720/(m.length+8)),size=step*(m.length+8),x=Math.round((1080-size)/2),y=398+Math.round((730-size)/2);g.fillStyle='#fff';g.fillRect(x,y,size,size);g.fillStyle='#000';m.forEach((r,i)=>r.forEach((v,j)=>{if(v)g.fillRect(x+(j+4)*step,y+(i+4)*step,step,step);}));
 text(c.name,1172,48,'#064656','700');text(c.phone,1240,40,'#245a65','600');
 const png=can.toDataURL('image/png'), jpg=can.toDataURL('image/jpeg',.99);return {code,png,file:new File([blobFromData(png,'image/png')],'Climatize-Pix.png',{type:'image/png'}),jpg};}
function pdfBlob(a){ // Single image page, self-contained PDF; no CDN or external service.
 const image=blobFromData(a.jpg,'image/jpeg'); const parts=[],offsets=[0];let length=0;function add(p){if(typeof p==='string')p=enc.encode(p);parts.push(p);length+=p.size??p.byteLength;}function obj(i,body){offsets[i]=length;add(`${i} 0 obj\n${body}\nendobj\n`);}
 add('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Card 4 0 R >> >> /Contents 5 0 R >>');offsets[4]=length;add(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width 1080 /Height 1350 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.size} >>\nstream\n`);add(image);add('\nendstream\nendobj\n');const stream='q\n555 0 0 693.75 20.14 74.07 cm\n/Card Do\nQ\n';obj(5,`<< /Length ${enc.encode(stream).length} >>\nstream\n${stream}endstream`);const xref=length;add('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);return new Blob(parts,{type:'application/pdf'});}
let logoPromise;function logo(){if(!logoPromise)logoPromise=new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>{logoPromise=null;reject(Error('Não foi possível carregar o logo oficial. Atualize a página.'));};im.src='climatize.png';});return logoPromise;}
function closeCard(){if(!$('pix-overlay').hidden){$('pix-overlay').hidden=true;$('pix-card').removeAttribute('src');if(returnFocus?.isConnected&&visible())returnFocus.focus();returnFocus=null;}}
function clearFallback(){ $('pix-fallback')?.remove(); }
function reset(){revision++;uid=null;cfg=null;art=null;hasStored=false;busy=false;pendingSave=false;closeCard();clearFallback();$('pix-config').hidden=true;$('pix-form').reset();status('');update();}
function update(){const ok=ready()&&!busy;$('pix-settings').disabled=!ok;for(const id of ['pix-generate','pix-share','pix-pdf'])$(id).disabled=!ok||!art;$('pix-save').disabled=!ok;$('pix-delete').hidden=!hasStored;$('pix-delete').disabled=!ok||!hasStored;$('pix-cancel').disabled=busy;$('pix-state').textContent=busy?'Consultando / preparando Pix…':!uid?'Configuração indisponível. Abra a área novamente.':cfg&&art?'Chave configurada • pronta para receber':cfg?'Não foi possível preparar o cartão.':hasStored?'Cadastro inválido. Abra as configurações para substituir ou excluir.':'Nenhuma chave Pix configurada.';}
async function load(){const r=++revision;uid=null;cfg=null;art=null;hasStored=false;busy=true;closeCard();clearFallback();$('pix-config').hidden=true;$('pix-form').reset();status('');update();try{if(!db||!visible()||locked())return;const {data,error}=await db.auth.getUser();if(r!==revision||!visible()||locked())return;if(error||!data?.user)throw Error('Faça login novamente para configurar o Pix.');uid=data.user.id;const raw=data.user.user_metadata?.[field];hasStored=raw!=null;if(hasStored){cfg=normalize(raw);const im=await logo();if(r!==revision||!ready())return;art=drawCard(cfg,im);}}catch(e){if(r===revision)status(e.message||'Não foi possível consultar o Pix.');}finally{if(r===revision){busy=false;update();}}}
function openSettings(){if(!ready()||busy)return;clearFallback();const f=$('pix-form');f.reset();if(cfg){$('pix-type').value=cfg.type;$('pix-key').value=cfg.key;$('pix-name').value=cfg.name;$('pix-city').value=cfg.city;$('pix-phone').value=cfg.phone;}$('pix-config').hidden=false;$('pix-key').focus();$('pix-config').scrollIntoView({block:'nearest',behavior:'smooth'});}
// Use the same accessible, themed confirmation dialogs as the rest of the PWA.
async function confirmPix(message,options){
 if(typeof window.ClimatizeDialog?.confirm!=='function')throw Error('Não foi possível abrir a confirmação. Atualize o aplicativo.');
 return window.ClimatizeDialog.confirm(message,options);
}
async function verifyOwner(r,owner){
 const auth=await db.auth.getUser();
 if(r!==revision||!ready()||uid!==owner||auth.error||auth.data?.user?.id!==owner)throw Error('Sessão alterada. Entre novamente.');
}
async function save(e){
 e.preventDefault();if(!ready()||busy||pendingSave)return;let next;
 try{next=normalize({type:$('pix-type').value,key:$('pix-key').value,name:$('pix-name').value,city:$('pix-city').value,phone:$('pix-phone').value});if(!$('pix-confirm').checked)throw Error('Confirme a titularidade da chave.');}catch(err){status(err.message);return;}
 const r=revision,owner=uid;busy=true;pendingSave=true;update();
 try{
  const yes=await confirmPix('Salvar esta chave Pix na sua conta? Confira a chave no banco. Se ela mudou, descarte os PDFs antigos e avise os clientes que receberam links anteriores.',{titulo:'Salvar chave Pix',confirmar:'Salvar'});
  if(!yes||r!==revision||!ready()||uid!==owner)return;
  clearFallback();const im=await logo(),candidate=drawCard(next,im);await verifyOwner(r,owner);
  const res=await db.auth.updateUser({data:{[field]:next}});if(r!==revision||!ready())return;
  if(res.error||res.data?.user?.id!==owner)throw Error('Não foi possível salvar a configuração na conta.');
  const saved=normalize(res.data.user.user_metadata?.[field]);if(JSON.stringify(saved)!==JSON.stringify(next))throw Error('A confirmação do servidor não corresponde ao cadastro. Reabra a área Pix.');
  hasStored=true;cfg=saved;art=candidate;$('pix-config').hidden=true;$('pix-form').reset();status('Configuração salva. Confira o QR Code no aplicativo do banco antes de compartilhar.');
 }catch(err){if(r===revision)status(err.message||'Não foi possível salvar.');}finally{if(r===revision){busy=false;pendingSave=false;update();}}
}
async function removeKey(){
 if(!ready()||busy||pendingSave||!hasStored)return;
 const r=revision,owner=uid;busy=true;pendingSave=true;update();
 try{
  const yes=await confirmPix('Tem certeza que deseja excluir esta chave Pix? Gerar Pix, compartilhar e baixar PDF ficarão indisponíveis até cadastrar uma nova chave. A exclusão não cancela a chave no banco nem invalida cartões, PDFs ou links já enviados.',{titulo:'Excluir chave Pix',modo:'danger',confirmar:'Excluir chave'});
  if(!yes||r!==revision||!ready()||uid!==owner)return;
  await verifyOwner(r,owner);
  // Null removes the Auth metadata entry; unrelated user metadata is not sent.
  const res=await db.auth.updateUser({data:{[field]:null}});if(r!==revision||!ready())return;
  if(res.error||res.data?.user?.id!==owner)throw Error('Não foi possível excluir a chave da conta. Tente novamente.');
  if(res.data.user.user_metadata?.[field]!=null)throw Error('A exclusão não foi confirmada pelo servidor. Reabra a área Pix.');
  hasStored=false;cfg=null;art=null;closeCard();clearFallback();$('pix-form').reset();$('pix-config').hidden=true;status('Chave Pix excluída da sua conta Climatize.');
 }catch(err){if(r===revision)status(err.message||'Não foi possível excluir a chave.');}finally{if(r===revision){busy=false;pendingSave=false;update();}}
}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function paymentLink(a){const url=new URL('pagar-pix.html',window.location.href);url.hash=encodeURIComponent(a.code);return url.href;}
function message(a){return 'Climatize Ar-Condicionado — pagamento via Pix.\nAbra o link e toque em Copiar Pix para colar no aplicativo do seu banco:\n'+paymentLink(a);}
function fallback(a){if(!ready()||art!==a)return;clearFallback();const div=document.createElement('div');div.id='pix-fallback';div.className='cl-pix-fallback';const p=document.createElement('p');p.textContent='Se o cartão e o link não foram enviados juntos, envie o link separadamente. Também é possível enviar o código puro, para o cliente copiar a mensagem inteira.';const ta=document.createElement('textarea');ta.rows=4;ta.readOnly=true;ta.value=a.code;ta.setAttribute('aria-label','Pix Copia e Cola');const button=(text,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn-outline';b.textContent=text;b.onclick=()=>{if(ready()&&art===a&&!busy)fn();};return b;};const whatsapp=t=>window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank','noopener,noreferrer');div.append(p,button('Enviar link pelo WhatsApp',()=>whatsapp(message(a))),button('Enviar somente o código Pix',()=>whatsapp(a.code)),button('Baixar imagem do cartão',()=>download(a.file,'Climatize-Pix.png')),ta,button('Copiar Pix Copia e Cola',async()=>{try{await navigator.clipboard.writeText(a.code);status('Código copiado.');}catch{ta.focus();ta.select();status('Selecione e copie o código manualmente.');}}));$('pix-status').after(div);}
async function share(){if(!ready()||!art||busy)return;const a=art;clearFallback();const data={files:[a.file],text:message(a)};try{if(navigator.share&&navigator.canShare?.(data)){await navigator.share(data);if(ready()&&art===a){status('Confira se o cartão e o link seguiram juntos. Se necessário, envie o link abaixo.');fallback(a);}return;}}catch(e){if(e.name==='AbortError')return;}fallback(a);}
function init(){if(!$('modulo-pix'))return;$('pix-settings').onclick=openSettings;$('pix-cancel').onclick=()=>{$('pix-config').hidden=true;$('pix-form').reset();status('');};$('pix-form').addEventListener('submit',save);$('pix-delete').onclick=removeKey;$('pix-generate').onclick=()=>{if(!ready()||!art||busy)return;returnFocus=document.activeElement;$('pix-card').src=art.png;$('pix-overlay').hidden=false;$('pix-close').focus();};$('pix-close').onclick=closeCard;$('pix-overlay').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeCard();}else if(e.key==='Tab'){e.preventDefault();$('pix-close').focus();}});$('pix-pdf').onclick=()=>{if(!ready()||!art||busy)return;download(pdfBlob(art),'Climatize-Pix.pdf');status('PDF pronto. Abra o arquivo salvo mesmo quando estiver sem internet.');};$('pix-share').onclick=share;
 document.querySelector('[data-modulo="pix"]').addEventListener('click',()=>{if(visible()&&!pendingSave)load();});const dash=$('app-dashboard'),panel=$('modulo-pix');new MutationObserver(()=>{if(!visible()&&(uid||busy))reset();}).observe(dash,{attributes:true,attributeFilter:['class']});new MutationObserver(()=>{if(!visible()&&(uid||busy))reset();}).observe(panel,{attributes:true,attributeFilter:['class']});$('btn-logout')?.addEventListener('click',reset);if(db){db.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(uid&&session?.user?.id&&session.user.id!==uid))reset();if((event==='SIGNED_IN'||event==='USER_UPDATED')&&!pendingSave&&visible()&&session?.user&&(!uid||event==='USER_UPDATED'))setTimeout(()=>{if(visible()&&!pendingSave)load();},0);});}const maintenance=$('clim-central-lock');if(maintenance)new MutationObserver(()=>{if(locked())reset();else if(visible())load();}).observe(maintenance,{attributes:true,attributeFilter:['hidden']});if(visible())load();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
