/* CLIMATIZE 2.5 RC3 — Editor de Marketing intuitivo e 100% local.
   Somente apresentação e composição de imagens. Não usa Supabase, APIs ou rede para fotos. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),canvas=$('mkt-canvas');if(!canvas)return;
 const ctx=canvas.getContext('2d',{alpha:false}),modal=$('mkt-editor'),editorCanvas=$('mkt-editor-canvas'),ec=editorCanvas.getContext('2d',{alpha:false}),fullCanvas=$('mkt-editor-full-canvas'),fc=fullCanvas.getContext('2d',{alpha:false});
 const fotos=[],edits=[];let format="feed",allowed=[1,2,3,4,5,6],postCount=1,logoRevision=0,brand=null,custom=null,selected=0,roundZones=[],mosaic=4,revision=0,editing=false,snapshot=null,returnFocus=null,fileDestination=null;
 const active=new Map();let lastDistance=0,moved=false,editSlot=null;
 const defaults=()=>({zoom:100,bright:100,contrast:100,sat:100,warm:0,high:0,rotate:0,dx:0,dy:0});
 const fields=['zoom','bright','contrast','sat','warm','high'];
 const textFields=['mkt-titulo','mkt-subtitulo','mkt-responsavel','mkt-contato','mkt-chamada','mkt-antes','mkt-depois','mkt-servicos','mkt-beneficios'];
 const defaultsText=Object.fromEntries(textFields.map(id=>[id,$(id).defaultValue]));
 defaultsText['mkt-responsavel']='';defaultsText['mkt-contato']='';
 const textState={...defaultsText},dirtyText=new Set();const text=id=>textState[id]||'';
 for(const id of textFields)$(id).value=text(id);
 const msg=t=>{$('mkt-status').textContent=t;};
 const editorMsg=t=>{$('mkt-editor-status').textContent=t;};
 let importing=false;
 function busy(v){importing=v;for(const id of ['mkt-fotos','mkt-slot-file','mkt-editor-replace','mkt-download'])$(id).disabled=v;}
 const model=()=>{const n=Number($('mkt-layout').value)||1;return {n,reels:format!=="feed",story:format==="story"};};
 const edit=(i=selected)=>{edits[i]??=defaults();return edits[i];};
 function contentText(){const n=model().n;const fields=['mkt-titulo','mkt-subtitulo','mkt-chamada','mkt-responsavel','mkt-contato'];if(n===2)fields.push('mkt-antes','mkt-depois');if(n===5)fields.push('mkt-servicos');if(n===6)fields.push('mkt-beneficios');return fields.every(id=>!text(id).trim());}
 function slots(){const {n,reels,story}=model(),clean=contentText();
  const y=story?(clean?($('mkt-logo').checked?435:200):435):clean?($('mkt-logo').checked?(reels?290:260):95):reels?300:205;
  const h=story?(clean?($('mkt-logo').checked?1220:1455):835):clean?(reels?($('mkt-logo').checked?1480:1690):($('mkt-logo').checked?1010:1130)):reels?840:735;
  if(n===2||n===3&&mosaic===2)return [[55,y,477,h],[548,y,477,h]];
  if(n===3){const cols=mosaic>=5?3:2,rows=Math.ceil(mosaic/cols),gap=14,rh=(h-(rows-1)*gap)/rows;
   return Array.from({length:mosaic},(_,i)=>{const count=Math.min(cols,mosaic-Math.floor(i/cols)*cols),w=(970-(count-1)*gap)/count;return [55+(i%cols)*(w+gap),y+Math.floor(i/cols)*(rh+gap),w,rh];});}
  if(clean||story)return [[55,y,970,h]];if(n===5)return [[465,280,560,800]];if(n===6)return [[80,345,920,650]];
  return [[55,y,970,h]];
 }
 function roundRect(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
 function fillRound(c,x,y,w,h,r,color){c.fillStyle=color;roundRect(c,x,y,w,h,r);c.fill();}
 function gradient(c,H,a,b){const g=c.createLinearGradient(0,0,1080,H);g.addColorStop(0,a);g.addColorStop(1,b);return g;}
 function txt(v,x,y,size,color='#fff',weight='700',width=970,align='center'){ctx.textAlign=align;ctx.textBaseline='middle';ctx.font=`${weight} ${size}px system-ui,Arial`;ctx.fillStyle=color;ctx.fillText(String(v||''),x,y,width);}
 function constrain(i,w,h){const img=fotos[i],e=edit(i);if(!img)return;const quarter=e.rotate%180!==0;
  const sw=quarter?img.height:img.width,sh=quarter?img.width:img.height;
  const scale=Math.max(w/sw,h/sh)*(e.zoom/100),maxX=Math.max(0,(sw*scale-w)/2),maxY=Math.max(0,(sh*scale-h)/2);
  e.dx=Math.max(-maxX/w,Math.min(maxX/w,e.dx));e.dy=Math.max(-maxY/h,Math.min(maxY/h,e.dy));
 }
 function paintPhoto(c,x,y,w,h,i,outline=true,showEmpty=true){
  c.save();roundRect(c,x,y,w,h,Math.min(22,w/12,h/12));c.clip();
  const bg=c.createLinearGradient(x,y,x+w,y+h);bg.addColorStop(0,'#237b96');bg.addColorStop(1,'#123446');c.fillStyle=bg;c.fillRect(x,y,w,h);
  const image=fotos[i];if(image){const e=edit(i);constrain(i,w,h);const turn=e.rotate%180!==0;
   const sw=turn?image.height:image.width,sh=turn?image.width:image.height,fit=Math.max(w/sw,h/sh)*(e.zoom/100);
   c.save();c.translate(x+w/2+e.dx*w,y+h/2+e.dy*h);c.rotate(e.rotate*Math.PI/180);
   c.filter=`brightness(${e.bright}%) contrast(${e.contrast}%) saturate(${e.sat}%) sepia(${Math.abs(e.warm)/3}%) hue-rotate(${e.warm>0?-8:8}deg)`;
   c.drawImage(image,-image.width*fit/2,-image.height*fit/2,image.width*fit,image.height*fit);c.filter='none';c.restore();
   if(e.high){c.globalCompositeOperation=e.high>0?'screen':'multiply';c.fillStyle=e.high>0?`rgba(255,255,255,${e.high/160})`:`rgba(9,30,39,${-e.high/110})`;c.fillRect(x,y,w,h);c.globalCompositeOperation='source-over';}
  }else if(showEmpty){c.fillStyle='#d7eff6';c.textBaseline='middle';c.textAlign='center';c.font=`bold ${Math.min(28,w/13)}px system-ui,Arial`;c.fillText('＋ ADICIONE SUA FOTO',x+w/2,y+h/2,w-30);}
  c.restore();if(outline){c.lineWidth=4;c.strokeStyle='#8dd1dd';roundRect(c,x,y,w,h,Math.min(22,w/12,h/12));c.stroke();}
 }
 function drawOfficial(c,x,y,maxW,maxH,im){if(!im)return;const official=im===brand&&im.width===949&&im.height===557;const [sx,sy,sw,sh]=official?[96,81,762,390]:[0,0,im.width,im.height];const k=Math.min(maxW/sw,maxH/sh);c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(im,sx,sy,sw,sh,x-sw*k/2,y,sw*k,sh*k);c.restore();}
 function showLogo(){const im=custom||brand;if(!$('mkt-logo').checked||!im)return;const {reels,story}=model();drawOfficial(ctx,540,story?175:12,760,story?245:reels?250:contentText()?220:185,im);}
 function labelText(value,x,y,size,color='#fff',weight='700',width=970,align='center'){
  const s=String(value||'').trim();if(!s)return;
  ctx.font=`${weight} ${size}px system-ui,Arial`;
  if(ctx.measureText(s).width<=width){txt(s,x,y,size,color,weight,width,align);return;}
  const min=Math.max(17,Math.round(size*.68));ctx.font=`${weight} ${min}px system-ui,Arial`;
  if(ctx.measureText(s).width<=width){txt(s,x,y,min,color,weight,width,align);return;}
  const maxLines=width>=700&&size>=30?2:1;let pending=s,parts=[];
  while(pending&&parts.length<maxLines){let chars=Array.from(pending),cut=chars.length;while(cut>1&&ctx.measureText(chars.slice(0,cut).join('')).width>width-16)cut--;
   if(cut<chars.length){const boundary=chars.slice(0,cut).join('').lastIndexOf(' ');if(boundary>cut*.55)cut=boundary;}
   parts.push(chars.slice(0,cut).join('').trim());pending=chars.slice(cut).join('').trim();}
  if(pending){let last=parts.pop();while(last&&ctx.measureText(last+'…').width>width-16)last=Array.from(last).slice(0,-1).join('');parts.push(last+'…');}
  parts.forEach((part,i)=>txt(part,x,y+(i-(parts.length-1)/2)*min*1.12,min,color,weight,width,align));
 }
 function lines(id){return text(id).split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,6);}
 function draw(exporting=false){const {n,reels,story}=model(),H=reels?1920:1350,clean=contentText();canvas.width=1080;canvas.height=H;roundZones=slots();
  $('mkt-formato').value=format;$('mkt-dimensoes').textContent=`1080 × ${H} px`;
  const cw=canvas.parentElement;cw.classList.toggle('is-reels',reels);cw.classList.toggle('safe-visible',reels&&$('mkt-seguranca').checked);
  const light=[1,2,3,5].includes(n);
  ctx.fillStyle=gradient(ctx,H,clean?'#e6f5f8':light?'#f5fdff':'#0c435a',clean?'#c8e8ed':light?'#cbecf1':'#071724');ctx.fillRect(0,0,1080,H);
  if(!clean){ctx.fillStyle=n===3?'#052d41':'#0e758b';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(400,0);ctx.lineTo(0,reels?500:370);ctx.fill();
   ctx.strokeStyle='#49cee0';ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(0,reels?1250:1070);ctx.quadraticCurveTo(580,reels?1060:950,1080,reels?1260:1070);ctx.stroke();}
  roundZones.forEach(([x,y,w,h],i)=>paintPhoto(ctx,x,y,w,h,i,!clean,!exporting));
  const dark=light?'#0b3345':'#f6fdff',accent=light?'#08687b':'#72e8fa';
  const title=text('mkt-titulo').trim(),sub=text('mkt-subtitulo').trim(),call=text('mkt-chamada').trim();
  if(!clean){
   if(story){labelText(title,540,1330,66,'#103b50','850');labelText(sub,540,1410,34,'#195366');}
   else if(n===1){if(title||sub)fillRound(ctx,40,970,1000,sub?235:140,44,'#f2fcff');labelText(title,540,1030,65,'#103b50','850');labelText(sub,540,1120,34,'#377185','650');}
   if(n===2){[text('mkt-antes'),text('mkt-depois')].forEach((s,i)=>{if(!s.trim())return;fillRound(ctx,i?635:90,225,355,72,24,i?'#1aaac4':'#143c50');labelText(s,i?812:268,261,37);});labelText(title,540,1052,58,dark,'850');labelText(sub,540,1130,33,'#195366');}
   if(n===3){if(title||sub)fillRound(ctx,50,985,980,sub?190:115,42,'#08536b');labelText(title,540,1046,59);labelText(sub,540,1120,32,'#a7f3fc');}
   if(n===4){labelText(title,540,1240,76,'#fff','850');labelText(sub,540,1336,40,'#b1effa');}
   if(n===5){const services=lines('mkt-servicos');if(services.length){fillRound(ctx,45,290,398,825,30,'#064358');services.forEach((s,i)=>labelText('✓ '+s,244,390+i*125,31,'#fff','700',345));}labelText(title,540,1235,62,dark,'850');labelText(sub,540,1325,35,'#155f75');}
   if(n===6){lines('mkt-beneficios').forEach((s,i)=>labelText('✓ '+s, i%2?790:290,1035+Math.floor(i/2)*59,30,accent,'700',450));labelText(title,540,1240,64);labelText(sub,540,1330,36,'#c0ecf4');}
   const ctaY=story?1500:reels?1450:1219;if(call){fillRound(ctx,130,ctaY-40,820,78,39,n===1||n===2?'#137c94':'#13a6be');labelText(call,540,ctaY,43,'#fff','850');}
   if(reels){labelText(text('mkt-responsavel'),540,story?1580:1534,34,light?'#115469':'#d1f7fc');labelText(text('mkt-contato'),540,story?1630:1590,38,light?'#115469':'#d1f7fc');}
   else{const names=[text('mkt-responsavel'),text('mkt-contato')].map(v=>v.trim()).filter(Boolean);labelText(names.join(' · '),540,1312,26,'#115469');}
  }
  showLogo();ctx.strokeStyle=clean?'#71bdca':'#49d5e7';ctx.lineWidth=clean?4:8;ctx.strokeRect(12,12,1064,H-24);
 }
 function renderEditor(){if(!editing)return;draw();const z=slots()[selected];if(!z)return;const w=Math.round(z[2]),h=Math.round(z[3]);if(editorCanvas.width!==w||editorCanvas.height!==h){editorCanvas.width=w;editorCanvas.height=h;}
  paintPhoto(ec,0,0,w,h,selected,false);ec.save();ec.strokeStyle='rgba(255,255,255,.60)';ec.lineWidth=1;ec.setLineDash([10,12]);ec.strokeRect(w/3,h/3,w/3,h/3);ec.restore();
  fullCanvas.width=270;fullCanvas.height=Math.round(canvas.height/4);fc.drawImage(canvas,0,0,fullCanvas.width,fullCanvas.height);
  for(const f of fields){const val=edit()[f];$(('mkt-'+f)+'-value').textContent=val+(f==='zoom'||f==='bright'||f==='contrast'||f==='sat'?'%':'');$('mkt-'+f).value=val;}
 }
 function render(){if(editing)renderEditor();else draw();}
 function updateButtons(){const holder=$('mkt-slot-buttons');holder.replaceChildren();slots().forEach((_,i)=>{const b=document.createElement('button');b.type='button';b.className='mkt-slot-button';b.textContent=`${fotos[i]?'✎ Editar':'＋ Adicionar'} foto ${i+1}`;b.setAttribute('aria-label',`${fotos[i]?'Editar':'Adicionar'} foto ${i+1}`);b.addEventListener('click',()=>chooseSlot(i));holder.append(b);});}
 // Only raster signatures are accepted; extensions/MIME supplied by the phone can be wrong.
 const MAX_BYTES=60*1024*1024,MAX_PIXELS=50_000_000,MAX_SIDE=2560,MAX_STORED_PIXELS=4_500_000,MAX_EDGE=18000;
 function checkSize(w,h){if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1||w>MAX_EDGE||h>MAX_EDGE||w*h>MAX_PIXELS)throw Error('Resolução muito alta para edição segura (até 50 megapixels). Use uma cópia menor.');}
 async function inspectPhoto(file){
  if(!file||!file.size)throw Error('Arquivo vazio. Escolha outra foto.');
  if(file.size>MAX_BYTES)throw Error('Arquivo acima de 60 MB. Use uma cópia menor.');
  const buf=await file.slice(0,1024*1024).arrayBuffer(),d=new DataView(buf),u=new Uint8Array(buf),n=u.length;
  const str=(i,l)=>String.fromCharCode(...u.subarray(i,i+l)),u24=i=>u[i]+256*u[i+1]+65536*u[i+2];
  let type='',w=0,h=0;
  if(n>=24&&u[0]===137&&str(1,3)==='PNG'&&str(12,4)==='IHDR'){type='PNG';w=d.getUint32(16);h=d.getUint32(20);}
  else if(n>=4&&u[0]===255&&u[1]===216&&u[2]===255){type='JPEG';let i=2;while(i+4<n){if(u[i++]!==255)break;while(i<n&&u[i]===255)i++;const m=u[i++];if(m===218||m===217)break;if(m===1||m>=208&&m<=215)continue;if(i+2>n)break;const len=d.getUint16(i);if(len<2||i+len>n)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m)&&len>=7){h=d.getUint16(i+3);w=d.getUint16(i+5);break;}i+=len;}}
  else if(n>=10&&['GIF87a','GIF89a'].includes(str(0,6))){type='GIF';w=d.getUint16(6,true);h=d.getUint16(8,true);}
  else if(n>=26&&str(0,2)==='BM'){type='BMP';if(d.getUint32(14,true)===12){w=d.getUint16(18,true);h=d.getUint16(20,true);}else{w=Math.abs(d.getInt32(18,true));h=Math.abs(d.getInt32(22,true));}}
  else if(n>=30&&str(0,4)==='RIFF'&&str(8,4)==='WEBP'){type='WebP';const k=str(12,4);if(k==='VP8X'){w=1+u24(24);h=1+u24(27);}else if(k==='VP8 '&&u[23]===157&&u[24]===1&&u[25]===42){w=d.getUint16(26,true)&16383;h=d.getUint16(28,true)&16383;}else if(k==='VP8L'&&u[20]===47){const bits=d.getUint32(21,true);w=(bits&16383)+1;h=((bits>>>14)&16383)+1;}}
  else if(n>=16&&str(4,4)==='ftyp'){const brands=[str(8,4)];for(let i=16;i+4<=Math.min(n,d.getUint32(0),128);i+=4)brands.push(str(i,4));if(brands.some(b=>['avif','avis'].includes(b)))type='AVIF';else if(brands.some(b=>['heic','heix','hevc','hevx','mif1','msf1','heim','heis','hevm','hevs'].includes(b)))type='HEIC/HEIF';}
  else if(n>=8&&((str(0,2)==='II'&&d.getUint16(2,true)===42)||(str(0,2)==='MM'&&d.getUint16(2)===42)))type='TIFF';
  if(!type)throw Error('Formato de foto não reconhecido. Use uma imagem da galeria (JPG ou PNG são os mais compatíveis).');
  if(w||h)checkSize(w,h);
  return type;
 }
 async function openRaster(file){
  if(typeof createImageBitmap==='function'){try{return await createImageBitmap(file,{imageOrientation:'from-image'});}catch{}}
  const url=URL.createObjectURL(file);
  try{return await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Falha ao decodificar'));im.src=url;});}finally{URL.revokeObjectURL(url);}
 }
 async function imageFile(file,logo=false){
  const type=await inspectPhoto(file);let im;
  try{im=await openRaster(file);}catch{throw Error(type==='HEIC/HEIF'||type==='TIFF'?`${type}: este navegador não consegue converter o arquivo. Use uma cópia JPG ou PNG.`:`Não foi possível abrir ${type}. A foto pode estar danificada ou ser incompatível com o navegador.`);}
  try{const w=im.width,h=im.height;checkSize(w,h);const max=logo?1280:MAX_SIDE;const ratio=Math.min(1,max/Math.max(w,h),Math.sqrt(MAX_STORED_PIXELS/(w*h)));const out=document.createElement('canvas');out.width=Math.max(1,Math.round(w*ratio));out.height=Math.max(1,Math.round(h*ratio));const c=out.getContext('2d');if(!c)throw Error('Memória insuficiente para preparar a foto.');c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(im,0,0,out.width,out.height);return out;}finally{if(typeof im.close==='function')im.close();}
 }
 async function logoLoad(){try{const im=new Image();await new Promise((ok,bad)=>{im.onload=ok;im.onerror=bad;im.src='climatize.png';});brand=im;draw();}catch{msg('A logo oficial não foi carregada. Tente atualizar a página.');}}
 async function filesInput(ev){const files=[...(ev.target.files||[])];ev.target.value='';if(!files.length||importing)return;
  const limit=slots().length;if(files.length>limit){msg(`Este modelo aceita até ${limit} foto(s). Escolha outro modelo para mais fotos.`);return;}
  const run=++revision;let count=0,errors=[];busy(true);
  try{for(let i=0;i<files.length;i++){if(run!==revision)return;msg(`Preparando foto ${i+1} de ${files.length}…`);try{const im=await imageFile(files[i]);if(run!==revision)return;fotos[i]=im;edits[i]=defaults();count++;render();updateButtons();}catch(e){if(run!==revision)return;errors.push(`Foto ${i+1}: ${e.message}`);}await new Promise(r=>setTimeout(r,0));}
   if(run===revision)msg(`${count} de ${files.length} foto(s) preparada(s). ${errors.length?errors.join(' | '):'Toque na prévia para editar.'}`);
  }finally{busy(false);}
 }
 function openEditor(i){if(importing)return;if(!fotos[i]){selected=i;fileDestination='empty';$('mkt-slot-file').value='';$('mkt-slot-file').click();return;}
  selected=i;editing=true;snapshot={i,photo:fotos[i],settings:{...edit(i)}};returnFocus=document.activeElement;
  editorMsg('');$('mkt-editor-title').textContent=`Editar foto ${i+1}`;modal.hidden=false;document.body.classList.add('mkt-editor-open');renderEditor();$('mkt-editor-close').focus();}
 function chooseSlot(i){if(i>=slots().length)return;openEditor(i);}
 function closeEditor(accept){if(!editing)return;revision++;if(!accept&&snapshot){fotos[snapshot.i]=snapshot.photo;edits[snapshot.i]=snapshot.settings;}
  editing=false;snapshot=null;active.clear();lastDistance=0;modal.hidden=true;document.body.classList.remove('mkt-editor-open');render();updateButtons();
  if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});returnFocus=null;
  if(accept)msg(`Foto ${selected+1} ajustada com sucesso. A arte está pronta para continuar.`);}
 function updateEditorControl(f,val){edit()[f]=+val;if(f==='zoom'){const s=slots()[selected];constrain(selected,s[2],s[3]);}renderEditor();}
 function coordinate(e,target){const r=target.getBoundingClientRect();return{x:(e.clientX-r.left)*target.width/r.width,y:(e.clientY-r.top)*target.height/r.height};}
 const editorPos=e=>coordinate(e,editorCanvas);
 editorCanvas.addEventListener('pointerdown',e=>{if(!editing)return;e.preventDefault();active.set(e.pointerId,editorPos(e));editorCanvas.setPointerCapture(e.pointerId);moved=false;lastDistance=0;});
 editorCanvas.addEventListener('pointermove',e=>{if(!editing||!active.has(e.pointerId))return;e.preventDefault();const p=editorPos(e),prev=active.get(e.pointerId);active.set(e.pointerId,p);const d=edit(),w=editorCanvas.width,h=editorCanvas.height;
  if(active.size===2){const pts=[...active.values()],dist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);if(lastDistance>0)d.zoom=Math.min(300,Math.max(100,Math.round(d.zoom*dist/lastDistance)));lastDistance=dist;}
  else{lastDistance=0;d.dx+=(p.x-prev.x)/w;d.dy+=(p.y-prev.y)/h;}
  constrain(selected,w,h);renderEditor();moved=true;});
 function release(e){active.delete(e.pointerId);lastDistance=0;}
 editorCanvas.addEventListener('pointerup',release);editorCanvas.addEventListener('pointercancel',release);
 canvas.addEventListener('click',e=>{const p=coordinate(e,canvas),i=roundZones.findIndex(([x,y,w,h])=>p.x>=x&&p.x<=x+w&&p.y>=y&&p.y<=y+h);if(i>=0)chooseSlot(i);});
 canvas.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chooseSlot(0);}});
 $('mkt-editor-replace').addEventListener('click',()=>{fileDestination='replace';$('mkt-slot-file').value='';$('mkt-slot-file').click();});
 $('mkt-slot-file').addEventListener('change',async e=>{const f=e.target.files?.[0];e.target.value='';if(!f||importing)return;const slot=selected,destination=fileDestination,run=++revision;busy(true);msg('Preparando foto…');if(editing)editorMsg('Preparando foto…');
  try{const image=await imageFile(f);if(run!==revision||slot>=slots().length||destination==='replace'&&!editing)return;fotos[slot]=image;edits[slot]=defaults();render();updateButtons();busy(false);if(destination==='empty')openEditor(slot);else renderEditor();msg(`Foto ${slot+1} preparada. Ajuste o enquadramento como preferir.`);if(editing)editorMsg('Foto pronta para editar.');}catch(ex){if(run===revision){msg(ex.message);if(editing)editorMsg(ex.message);}}finally{busy(false);}
 });
 $('mkt-editor-turn').addEventListener('click',()=>{edit().rotate=(edit().rotate+90)%360;renderEditor();});
 $('mkt-restore').addEventListener('click',()=>{edits[selected]=defaults();renderEditor();});
 for(const f of fields)$('mkt-'+f).addEventListener('input',e=>updateEditorControl(f,e.target.value));
 $('mkt-editor-close').addEventListener('click',()=>closeEditor(false));$('mkt-editor-cancel').addEventListener('click',()=>closeEditor(false));$('mkt-editor-apply').addEventListener('click',()=>closeEditor(true));
 modal.addEventListener('click',e=>{if(e.target===modal)closeEditor(false);});
 document.addEventListener('keydown',e=>{if(!editing)return;if(e.key==='Escape'){e.preventDefault();closeEditor(false);}if(e.key==='Tab'){
  const els=[...modal.querySelectorAll('button:not([disabled]),input:not([disabled])')].filter(el=>el.offsetParent!==null),first=els[0],last=els.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
 }});
 $('mkt-fotos').addEventListener('change',filesInput);
 $('mkt-logo-file').closest('.marketing-field').hidden=true;$('mkt-logo-file').disabled=true;

 function optionsFor(f){return f==='story'?allowed.filter(n=>n===1):f==='reels'?allowed.filter(n=>n>=4):allowed.filter(n=>n<=3);}
 function button(holder,label,pressed,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-pressed',String(pressed));b.onclick=action;holder.append(b);}
 function choose(f,n,count){if(!optionsFor(f).includes(n))return;if(importing)msg('Importação interrompida ao trocar de modelo.');revision++;if(editing)closeEditor(false);format=f;postCount=count||1;if(n===3)mosaic=count||4;$('mkt-layout').value=String(n);refreshOptionalFields();draw();updateButtons();}
 function pickFormat(f){if(f===format&&optionsFor(f).includes(model().n))return;const opts=optionsFor(f);if(!opts.length)return;const n=opts[0];choose(f,n,n===2?2:n===3?4:1);}
 function refreshOptionalFields(){const {n}=model();$('mkt-before-after-fields').hidden=n!==2;$('mkt-services-field').hidden=n!==5;$('mkt-benefits-field').hidden=n!==6;
  document.querySelectorAll('[data-mkt-format]').forEach(b=>{b.disabled=!optionsFor(b.dataset.mktFormat).length;b.setAttribute('aria-pressed',String(b.dataset.mktFormat===format));});
  const counts=$('mkt-count-buttons'),styles=$('mkt-style-buttons');counts.replaceChildren();styles.replaceChildren();$('mkt-count-wrap').hidden=format!=='feed';
  const opts=optionsFor(format);if(format==='feed'){for(let c=1;c<=6;c++){if(!(c===1?opts.includes(1):c===2?opts.includes(2)||opts.includes(3):opts.includes(3)))continue;
    button(counts,`${c} ${c===1?'foto':'fotos'}`,postCount===c,()=>choose('feed',c===1?1:c===2&&opts.includes(2)?2:3,c));}
    if(postCount===2){if(opts.includes(2))button(styles,'Antes e depois',n===2,()=>choose('feed',2,2));if(opts.includes(3))button(styles,'Mosaico',n===3,()=>choose('feed',3,2));}
    else if(postCount>2){const label=document.createElement('span');label.textContent='Mosaico';styles.append(label);}
  }else if(format==='reels'){for(const k of opts)button(styles,({4:'Serviço concluído',5:'Serviços e contato',6:'Marca e confiança'})[k],n===k,()=>choose('reels',k,1));}
  $('mkt-style-wrap').hidden=!styles.children.length;
  $('mkt-format-hint').textContent=format==='feed'?'Post · 1080 × 1350 px':format==='story'?'Story · 1080 × 1920 px':'Capa ou final de Reels · 1080 × 1920 px';
  const total=slots().length;$('mkt-upload-hint').textContent=`Este modelo usa ${total} foto(s). O app prepara as imagens automaticamente. Toque na arte para editar ou substituir.`;
 }
 document.querySelectorAll('[data-mkt-format]').forEach(b=>b.addEventListener('click',()=>pickFormat(b.dataset.mktFormat)));
 for(const id of textFields){$(id).addEventListener('input',()=>{if(document.activeElement!==$(id))return;textState[id]=$(id).value;dirtyText.add(id);draw();});$(id).addEventListener('focus',()=>{$(id).value=text(id);});}
 for(const id of ['mkt-logo','mkt-seguranca'])$(id).addEventListener('input',()=>draw());
 document.querySelectorAll('[data-mkt-preset]').forEach(button=>button.addEventListener('click',()=>{
  const mode=button.dataset.mktPreset;
  for(const id of textFields){$(id).value=textState[id]=mode==='complete'?defaultsText[id]:'';dirtyText.add(id);}
  $('mkt-logo').checked=mode!=='photo';draw();msg(mode==='complete'?'Textos de exemplo restaurados.':'Composição limpa pronta. Você pode adicionar somente os textos desejados.');
 }));
 $('mkt-reset').addEventListener('click',()=>{if((importing||fotos.some(Boolean))&&!window.confirm('Remover todas as fotos e seus ajustes desta arte?'))return;revision++;fotos.length=0;edits.length=0;$('mkt-fotos').value='';draw();updateButtons();msg('Fotos removidas. Os textos e o modelo foram preservados.');});
 $('mkt-download').addEventListener('click',()=>{if(!slots().some((_,i)=>fotos[i])){msg('Adicione pelo menos uma foto antes de baixar.');return;}if(!slots().every((_,i)=>fotos[i])&&!window.confirm('Existem espaços sem foto. Baixar a arte assim mesmo?'))return;const filename=`Climatize_${format==='story'?'Story':format==='reels'?'Reels':'Post'}_Modelo_${model().n}${model().n===3?'_'+mosaic+'fotos':''}_${new Date().toISOString().slice(0,10)}.png`;try{draw(true);canvas.toBlob(blob=>{if(!blob){msg('Falha ao gerar PNG.');return;}
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);msg('PNG pronto para download.');},'image/png');draw();}catch(e){draw();msg('Não foi possível gerar o arquivo: '+e.message);}});
 window.addEventListener('climatize:config',e=>{const m=e.detail?.marketing||{},incoming=Array.isArray(m.templates)?m.templates.map(Number).filter(n=>[1,2,3,4,5,6].includes(n)):[1,2,3,4,5,6];
  if(incoming.length)allowed=[...new Set(incoming)];
  if(!optionsFor(format).includes(model().n)){const f=['feed','reels','story'].find(k=>optionsFor(k).length);if(f)pickFormat(f);}
  for(const [id,value] of [['mkt-chamada',m.cta]])if(typeof value==='string'&&value.trim()) {defaultsText[id]=value;if(!dirtyText.has(id))$(id).value=textState[id]=value;}
  applyCampaignDefaults(m.campaigns);
  refreshOptionalFields();draw();updateButtons();});
 /* R157 — campanhas compartilhadas são carregadas da Central; assinatura/contato continuam locais por profissional. */
 const campaigns={
 natal:['Natal','Que seu Natal seja cheio de conforto','Neste Natal, queremos agradecer por confiar no nosso trabalho e nos receber em sua rotina. Que sua casa seja lugar de encontros felizes, tranquilidade e muito conforto. Seguimos por perto para cuidar do bem-estar da sua família.'],
 ano:['Ano Novo','Que o novo ano traga bons momentos','Um novo ano traz novas histórias, planos e conquistas. Obrigado por fazer parte da nossa caminhada. Que não faltem saúde, bons momentos e ambientes cheios de conforto. Conte com a gente em cada estação.'],
 calor:['Calor intenso','Conforto faz diferença nos dias quentes','Nos dias mais quentes, pequenos cuidados fazem diferença. Manter os filtros limpos e a manutenção em dia ajuda seu equipamento a trabalhar melhor. Precisando de uma orientação ou revisão, estamos por perto.'],
 manutencao:['Manutenção preventiva','Seu conforto merece cuidado','O conforto de todos os dias também merece atenção. A manutenção preventiva ajuda a cuidar do equipamento, da qualidade do ar e do desempenho. Quando precisar, nossa equipe está pronta para atender você.'],
 agradecimento:['Agradecimento','Sua confiança faz parte da nossa história','Obrigado por escolher nosso trabalho e permitir que a gente cuide do conforto do seu espaço. Cada atendimento é uma oportunidade de construir uma relação de confiança. Seguimos à disposição para o que precisar.'],
 aniversario:['Aniversário','Hoje é dia de celebrar você!','Que este novo ciclo venha cheio de saúde, carinho, alegrias e conquistas. Receba nosso abraço e os melhores votos de um ano especial.'],
 posvenda:['Pós-venda','Queremos saber como ficou seu ambiente','Olá! Passando para saber como está tudo depois do nosso atendimento. Esperamos que o ambiente esteja mais confortável e que tenha ficado satisfeito com o serviço. Se precisar de orientação, estamos por aqui.']};
 let campaignUserEdited=false,refreshCampaignEditor=()=>{};
 function applyCampaignDefaults(source){if(!source||typeof source!=='object'||Array.isArray(source))return;const allowed=Object.keys(campaigns);for(const key of allowed){const item=source[key];if(!item||typeof item!=='object'||Array.isArray(item))continue;const title=typeof item.title==='string'?item.title.trim():null;const body=typeof item.body==='string'?item.body.trim():null;if(title!==null&&title.length<=75)campaigns[key][1]=title;if(body!==null&&body.length<=380)campaigns[key][2]=body;}refreshCampaignEditor();}
 const personal=new Set(['aniversario','posvenda']);
 function relationship(){
 const shell=document.querySelector('#modulo-marketing .marketing-shell');if(!shell)return;
 const panel=document.createElement('details');panel.className='marketing-options cl154-models';panel.id='cl154-models';
 panel.innerHTML=`<summary><strong>Mensagens e artes prontas</strong><span class="mkt-options-chevron" aria-hidden="true">⌄</span></summary><div class="marketing-options-content"><p>Escolha um modelo, edite o texto e visualize. Tudo fica nesta edição, sem envio automático.</p><div class="marketing-field"><label for="cl154-mode">Tipo de material</label><select id="cl154-mode"><option value="art">Arte para redes sociais</option><option value="email">Mensagem de e-mail</option></select></div><div class="marketing-field"><label for="cl154-theme">Modelo</label><select id="cl154-theme"></select></div><div class="marketing-field" id="cl154-format-wrap"><label for="cl154-format">Formato</label><select id="cl154-format"><option value="feed">Feed · 1080 × 1350</option><option value="story">Story · 1080 × 1920</option></select></div><div class="marketing-field"><label for="cl154-title">Título / assunto</label><input id="cl154-title" maxlength="75" autocomplete="off"></div><div class="marketing-field"><label for="cl154-body">Mensagem</label><textarea id="cl154-body" maxlength="380" rows="5" autocomplete="off"></textarea></div><div class="marketing-field"><label for="cl154-sign">Assinatura (opcional)</label><input id="cl154-sign" maxlength="80" autocomplete="off" placeholder="Seu nome ou nome comercial"></div><p id="cl154-notice" class="marketing-hint" role="note"></p><div class="marketing-actions"><button type="button" class="btn-primary" id="cl154-preview">Pré-visualizar</button><button type="button" class="btn-outline" id="cl154-reset">Restaurar texto</button></div><p id="cl154-status" role="status" aria-live="polite"></p></div>`;
 shell.after(panel);
 const dialog=document.createElement('dialog');dialog.className='cl154-dialog';dialog.setAttribute('aria-labelledby','cl154-heading');dialog.innerHTML=`<header><h2 id="cl154-heading">Pré-visualização</h2><button type="button" id="cl154-close" class="btn-outline">Fechar</button></header><div class="cl154-preview-area"><canvas id="cl154-canvas" hidden aria-label="Prévia da arte"></canvas><article id="cl154-email" class="cl154-email-shell" hidden><div class="cl154-email-top"><span>UMA MENSAGEM ESPECIAL</span><span aria-hidden="true">✦</span></div><div class="cl154-email-content"><h3 id="cl154-email-title"></h3><p id="cl154-email-body"></p><div class="cl154-email-highlight">Conte com a gente para cuidar do seu conforto em cada estação.</div><div class="cl154-email-sign"><p id="cl154-email-sign"></p><img id="cl154-email-logo" alt="Climatize — Ar-Condicionado"></div></div></article></div><p id="cl154-preview-note" class="marketing-hint"></p><div class="marketing-actions"><button type="button" id="cl154-save" class="btn-primary">Baixar PNG</button><button type="button" id="cl154-copy" class="btn-outline">Copiar texto</button></div><p role="status" id="cl154-dialog-status"></p>`;panel.append(dialog);
 const mode=$('cl154-mode'),theme=$('cl154-theme'),title=$('cl154-title'),body=$('cl154-body'),sign=$('cl154-sign'),fmt=$('cl154-format');let snapshot=null,generation=0;
 const status=t=>{$('cl154-status').textContent=t;}; const dstatus=t=>{$('cl154-dialog-status').textContent=t;};
 function defaults(){const m=campaigns[theme.value];title.value=m[1];body.value=m[2];}
 refreshCampaignEditor=()=>{if(!campaignUserEdited&&theme.value&&campaigns[theme.value])defaults();};
 function choices(){const old=theme.value;theme.replaceChildren();for(const [id,m] of Object.entries(campaigns)){if(mode.value==='art'&&personal.has(id))continue;const o=document.createElement('option');o.value=id;o.textContent=m[0];theme.append(o);}if([...theme.options].some(o=>o.value===old))theme.value=old;defaults();$('cl154-format-wrap').hidden=mode.value!=='art';$('cl154-notice').textContent=mode.value==='email'?'Modelo editável. Antes de enviar uma mensagem promocional individual, confira a autorização do cliente. O aplicativo não envia e-mails automaticamente.':'Arte para relacionamento e fidelização. Assinatura e contato são individuais e podem ser ajustados antes do download.';}
 function saveFile(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);}
 function wrapped(c,text,x,y,maxW,maxH,size,color,font,weight){
  let best=null;
  for(let fs=size;fs>=22;fs-=2){
   c.font=`${weight} ${fs}px ${font}`;const paragraphs=String(text||'').split(/\n+/).map(v=>v.trim()).filter(Boolean),lines=[];
   for(const paragraph of paragraphs){let line='';for(const word of paragraph.split(/\s+/).filter(Boolean)){
     const candidate=line?line+' '+word:word;
     if(line&&c.measureText(candidate).width>maxW){lines.push(line);line=word;}else line=candidate;
     while(c.measureText(line).width>maxW&&Array.from(line).length>1){const chars=Array.from(line);let cut=chars.length;while(cut>1&&c.measureText(chars.slice(0,cut).join('')).width>maxW)cut--;lines.push(chars.slice(0,cut).join(''));line=chars.slice(cut).join('');}
    }if(line)lines.push(line);lines.push('');}
   while(lines.length&&lines[lines.length-1]==='')lines.pop();const lineHeight=fs*1.26;let total=lines.length*lineHeight+Math.max(0,paragraphs.length-1)*fs*.36;
   if(total<=maxH){best={fs,lines,lineHeight,total};break;}
  }
  if(!best)throw Error('Texto longo demais para a arte. Reduza a mensagem.');
  c.font=`${weight} ${best.fs}px ${font}`;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';let yy=y-best.total/2;
  best.lines.forEach((line)=>{if(!line){yy+=best.fs*.36;return;}c.fillText(line,x,yy+best.lineHeight/2,maxW);yy+=best.lineHeight;});
 }
 function art(s){
  const canvasOut=$('cl154-canvas');canvasOut.width=1080;canvasOut.height=s.format==='story'?1920:1350;
  const g=canvasOut.getContext('2d'),H=canvasOut.height,W=canvasOut.width,festive=['natal','ano'].includes(s.theme),gold='#efcf86',ice='#8de5ed';
  const bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#062b35');bg.addColorStop(.48,'#0b5264');bg.addColorStop(1,'#061f31');g.fillStyle=bg;g.fillRect(0,0,W,H);
  const glow=g.createRadialGradient(W*.5,H*.38,20,W*.5,H*.42,H*.78);glow.addColorStop(0,'rgba(96,224,231,.18)');glow.addColorStop(1,'rgba(2,20,35,0)');g.fillStyle=glow;g.fillRect(0,0,W,H);
  // Soft climate-flow ribbons frame the content instead of competing with it.
  g.save();g.globalAlpha=.34;g.lineWidth=8;g.strokeStyle=ice;for(let i=0;i<3;i++){g.beginPath();g.moveTo(-80,H*(.15+i*.035));g.bezierCurveTo(W*.22,H*(.03+i*.04),W*.72,H*(.28+i*.02),W+70,H*(.13+i*.04));g.stroke();g.beginPath();g.moveTo(-60,H*(.83+i*.025));g.bezierCurveTo(W*.28,H*(.97-i*.018),W*.68,H*(.72-i*.022),W+60,H*(.88-i*.02));g.stroke();}g.restore();
  function star(x,y,r,color){g.save();g.strokeStyle=color;g.lineWidth=2.6;g.lineCap='round';for(let i=0;i<6;i++){const a=i*Math.PI/3;g.beginPath();g.moveTo(x,y);g.lineTo(x+r*Math.cos(a),y+r*Math.sin(a));g.stroke();g.beginPath();g.moveTo(x+r*.55*Math.cos(a),y+r*.55*Math.sin(a));g.lineTo(x+r*.78*Math.cos(a+.25),y+r*.78*Math.sin(a+.25));g.stroke();}g.restore();}
  function burst(x,y,r){g.save();g.strokeStyle='rgba(246,213,145,.78)';g.lineWidth=3;for(let i=0;i<28;i++){const a=i*Math.PI/14;g.beginPath();g.moveTo(x+Math.cos(a)*r*.35,y+Math.sin(a)*r*.35);g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);g.stroke();}g.restore();}
  function ornament(x,y,r){g.save();g.strokeStyle=gold;g.lineWidth=2;g.beginPath();g.moveTo(x,y-r-56);g.lineTo(x,y-r);g.stroke();g.fillStyle='rgba(239,207,134,.95)';g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.strokeStyle='rgba(255,249,225,.85)';g.stroke();g.restore();}
  if(s.theme==='natal'){
   star(105,H*.18,74,ice);star(965,H*.19,58,gold);star(120,H*.78,62,gold);star(965,H*.78,76,ice);ornament(245,H*.20,20);ornament(835,H*.22,24);
   for(let i=0;i<42;i++){const x=(i*173+39)%W,y=(i*293+67)%H;g.fillStyle=i%2?'rgba(146,231,239,.55)':'rgba(244,213,147,.55)';g.beginPath();g.arc(x,y,1.7+i%3,0,Math.PI*2);g.fill();}
  }else if(s.theme==='ano'){
   burst(170,H*.18,105);burst(900,H*.22,125);burst(145,H*.78,75);burst(925,H*.80,95);
   for(let i=0;i<66;i++){const x=(i*137+23)%W,y=(i*251+71)%H;g.save();g.translate(x,y);g.rotate((i%7)*.31);g.fillStyle=i%3?'rgba(135,225,235,.75)':'rgba(246,213,145,.9)';g.fillRect(-2,-7,4,14);g.restore();}
  }else{
   for(let i=0;i<28;i++){const x=(i*181+58)%W,y=(i*257+95)%H;g.strokeStyle='rgba(122,224,233,.5)';g.lineWidth=2;g.beginPath();g.arc(x,y,10+(i%4)*8,0,Math.PI*2);g.stroke();}
   star(112,H*.20,44,ice);star(960,H*.22,48,gold);star(128,H*.79,55,gold);star(950,H*.81,44,ice);
  }
  // The message is the hero. A calm, bright card improves reading on both formats.
  const cardY=H*.235,cardH=H*.535,cardX=82,cardW=916;
  g.save();g.shadowColor='rgba(0,0,0,.28)';g.shadowBlur=34;g.shadowOffsetY=16;
  const cardGradient=g.createLinearGradient(cardX,cardY,cardX+cardW,cardY+cardH);cardGradient.addColorStop(0,'#fbffff');cardGradient.addColorStop(1,'#e7f5f6');g.fillStyle=cardGradient;g.beginPath();g.roundRect(cardX,cardY,cardW,cardH,34);g.fill();g.restore();
  g.save();g.strokeStyle='rgba(239,207,134,.95)';g.lineWidth=3;g.beginPath();g.roundRect(cardX+12,cardY+12,cardW-24,cardH-24,27);g.stroke();g.restore();
  const eyebrow=s.theme==='natal'?'COM CARINHO, NESTE NATAL':s.theme==='ano'?'UM NOVO CICLO, NOVAS HISTÓRIAS':s.theme==='calor'?'CUIDADO QUE FAZ BEM':'UMA MENSAGEM PARA VOCÊ';
  g.fillStyle='#0a7181';g.textAlign='center';g.textBaseline='middle';g.font='700 22px system-ui,Arial';g.fillText(eyebrow,540,cardY+cardH*.12,cardW-100);
  wrapped(g,s.title,540,cardY+cardH*.31,cardW-130,cardH*.20,s.theme==='natal'||s.theme==='ano'?76:68,'#0a5363',s.theme==='natal'||s.theme==='ano'?'Georgia,serif':'system-ui,Arial','800');
  wrapped(g,s.body,540,cardY+cardH*.61,cardW-150,cardH*.34,38,'#214c58','system-ui,Arial','500');
  if(s.sign){g.fillStyle='#0a7181';g.font='650 25px system-ui,Arial';g.textAlign='center';g.fillText(s.sign,540,cardY+cardH*.88,cardW-120);}
  // Official logo stays intact and small, in the footer — never re-generated or stretched.
  drawOfficial(g,540,H*.825,s.format==='story'?330:285,s.format==='story'?110:96,brand);
  g.fillStyle='rgba(221,246,247,.94)';g.font='600 17px system-ui,Arial';g.textAlign='center';g.fillText('SEMPRE POR PERTO PARA CUIDAR DO SEU CONFORTO',540,H*.965,960);
 }
 function reset(){generation++;snapshot=null;if(dialog.open)dialog.close();mode.value='art';fmt.value='feed';sign.value='';choices();theme.value='natal';defaults();panel.open=false;status('');dstatus('');$('cl154-email-title').textContent='';$('cl154-email-body').textContent='';$('cl154-email-sign').textContent='';$('cl154-email-sign').hidden=true;$('cl154-email-logo').removeAttribute('src');$('cl154-canvas').width=1;}
 mode.onchange=()=>{campaignUserEdited=false;choices();};theme.onchange=()=>{campaignUserEdited=false;defaults();};title.addEventListener('input',()=>campaignUserEdited=true);body.addEventListener('input',()=>campaignUserEdited=true);$('cl154-reset').onclick=()=>{campaignUserEdited=false;defaults();};
 $('cl154-close').onclick=()=>dialog.close();
 $('cl154-preview').onclick=()=>{if(!title.value.trim()||!body.value.trim()){status('Preencha o título e a mensagem.');return;}if(!brand){status('Aguarde o carregamento da logo oficial.');return;}generation++;const s={mode:mode.value,theme:theme.value,format:fmt.value,title:title.value.trim(),body:body.value.trim(),sign:sign.value.trim()};try{if(s.mode==='art')art(s);else{$('cl154-email-logo').src='climatize.png';$('cl154-email-title').textContent=s.title;$('cl154-email-body').textContent=s.body;$('cl154-email-sign').textContent=s.sign;$('cl154-email-sign').hidden=!s.sign;}snapshot=s;$('cl154-canvas').hidden=s.mode!=='art';$('cl154-email').hidden=s.mode!=='email';$('cl154-save').textContent=s.mode==='art'?'Baixar PNG':'Baixar HTML';$('cl154-copy').hidden=s.mode==='art';$('cl154-preview-note').textContent=s.mode==='art'?'O PNG será igual à prévia.':'Prévia visual. O HTML é um modelo para uso manual; o aplicativo não envia e-mails. O cliente de e-mail pode renderizar de modo diferente.';status('');dstatus('');dialog.showModal();}catch(e){status(e.message||'Não foi possível visualizar.');}};
 const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 $('cl154-save').onclick=()=>{const s=snapshot,run=generation;if(!s)return;if(s.mode==='art')$('cl154-canvas').toBlob(b=>{if(run!==generation||!dialog.open)return;if(b){saveFile(b,`Climatize_${s.theme}_${s.format}.png`);dstatus('PNG preparado.');}else dstatus('Falha ao gerar PNG.');},'image/png');else{try{const c=document.createElement('canvas');c.width=brand.width;c.height=brand.height;c.getContext('2d').drawImage(brand,0,0);const logo=c.toDataURL('image/png');const html=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(s.title)}</title><body style="margin:0;background:#eaf3f5;padding:22px 12px;font-family:Arial,Helvetica,sans-serif;color:#214c58"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eaf3f5"><tr><td align="center"><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #d6e7e9;border-radius:18px;overflow:hidden"><tr><td style="height:8px;background:#0a7181;font-size:0;line-height:0">&nbsp;</td></tr><tr><td style="padding:34px 34px 12px;text-align:center"><div style="font-size:11px;letter-spacing:2px;font-weight:bold;color:#0a7181">UMA MENSAGEM ESPECIAL</div><h1 style="margin:18px 0 22px;font-size:28px;line-height:1.25;color:#0a5363">${esc(s.title)}</h1><div style="height:2px;width:64px;margin:0 auto;background:#eacb84"></div></td></tr><tr><td style="padding:10px 38px 26px;font-size:16px;line-height:1.75;color:#315964;white-space:pre-wrap">${esc(s.body)}</td></tr><tr><td style="padding:0 38px 28px;text-align:center"><div style="padding:14px 18px;background:#f1f8f9;border-radius:10px;color:#0a7181;font-size:14px;line-height:1.5">Conte com a gente para cuidar do seu conforto em cada estação.</div></td></tr><tr><td style="padding:24px 30px 30px;text-align:center;background:#f7fbfb;border-top:1px solid #e3eff0"><p style="margin:0 0 13px;font-size:14px;line-height:1.5;color:#315964;white-space:pre-wrap">${esc(s.sign)}</p><img src="${logo}" width="185" style="display:block;width:185px;max-width:55%;height:auto;margin:0 auto" alt="Climatize Ar-Condicionado"><div style="margin-top:12px;font-size:10px;letter-spacing:1.2px;color:#77949a">CLIMATIZE · AR-CONDICIONADO</div></td></tr></table></td></tr></table></body></html>`;saveFile(new Blob([html],{type:'text/html;charset=utf-8'}),`Climatize_${s.theme}_email.html`);dstatus('Modelo HTML preparado. Nenhum envio realizado.');}catch{dstatus('Não foi possível exportar o modelo.');}}};
 $('cl154-copy').onclick=async()=>{const s=snapshot,run=generation;if(!s)return;try{await navigator.clipboard.writeText([s.title,s.body,s.sign].filter(Boolean).join('\n\n'));if(run===generation)dstatus('Texto copiado. A logo não acompanha a cópia.');}catch{if(run===generation)dstatus('Cópia indisponível; selecione o texto da prévia ou baixe o HTML.');}};
 dialog.addEventListener('close',()=>{generation++;snapshot=null;});choices();return reset;
 }
 const resetRelationship=relationship();

 function clearSession(){resetRelationship?.();revision++;logoRevision++;if(editing)closeEditor(false);fotos.length=0;edits.length=0;custom=null;dirtyText.clear();for(const id of textFields)$(id).value=textState[id]=defaultsText[id];for(const id of ['mkt-fotos','mkt-logo-file','mkt-slot-file'])$(id).value='';$('mkt-logo').checked=true;draw();updateButtons();}
 if(typeof supabase10!=='undefined'&&supabase10?.auth?.onAuthStateChange){let uid=null;supabase10.auth.onAuthStateChange((event,session)=>{const next=session?.user?.id||null;if(event==='SIGNED_OUT'||uid&&next&&uid!==next)clearSession();uid=next;});}
 refreshOptionalFields();draw();updateButtons();logoLoad();
})();
