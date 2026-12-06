/* Duração progressiva: mantém os campos e payloads de início/fim existentes. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
const local=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
const controls={};
for(const prefix of ['agenda','orc']){
 const start=$(prefix+'-inicio'),end=$(prefix+'-fim'),startLabel=start.closest('label'),endLabel=end.closest('label'),parent=startLabel.parentElement;
 const wrap=document.createElement('div');wrap.className='cl33-duration';
 const lab=document.createElement('label');lab.textContent='Quanto tempo vai ocupar?';
 const mode=document.createElement('select');mode.setAttribute('aria-label','Duração do compromisso');
 for(const [v,t] of [['30','30 minutos'],['60','1 hora'],['120','2 horas'],['180','3 horas'],['240','4 horas'],['custom','Personalizar duração'],['day','Dia inteiro'],['end','Informar término / vários dias']]){
  const op=document.createElement('option');op.value=v;op.textContent=t;mode.append(op);
 }
 const custom=document.createElement('label');custom.textContent='Duração em minutos';const mins=document.createElement('input');mins.type='number';mins.min='1';mins.max='1440';mins.step='1';mins.value='90';custom.append(mins);
 const dayLabel=document.createElement('label');dayLabel.textContent='Dia reservado';const day=document.createElement('input');day.type='date';dayLabel.append(day);
 const note=document.createElement('p');note.className='cl33-end-note';lab.append(mode);wrap.append(lab,custom,dayLabel,note);parent.append(wrap);
 function render(calculate=true){
  const m=mode.value;startLabel.classList.toggle('hidden',m==='day');endLabel.classList.toggle('hidden',m!=='end');custom.classList.toggle('hidden',m!=='custom');dayLabel.classList.toggle('hidden',m!=='day');
  if(calculate&&m==='day'){if(!day.value){end.value='';start.value='';}else{const d=new Date(day.value+'T00:00:00');start.value=local(d);d.setDate(d.getDate()+1);end.value=local(d);}}
  else if(calculate&&m!=='end'){const d=new Date(start.value),n=Number(m==='custom'?mins.value:m);end.value=Number.isFinite(d.getTime())&&Number.isInteger(n)&&n>=1&&n<=1440?local(new Date(d.getTime()+n*60000)):'';}
  const a=new Date(start.value),b=new Date(end.value);
  note.textContent=Number.isFinite(a.getTime())&&Number.isFinite(b.getTime())&&b>a?(m==='day'?'Dia inteiro · '+day.value:'Término: '+b.toLocaleString('pt-BR')):'Informe início e duração válidos.';
 }
 function sync(){const a=new Date(start.value),b=new Date(end.value),n=(b-a)/60000;day.value=start.value.slice(0,10);mode.value=['30','60','120','180','240'].includes(String(n))?String(n):(!start.value&&!end.value?'60':'end');render(false);}
 mode.addEventListener('change',()=>{if(mode.value==='day')day.value=start.value.slice(0,10);render();end.dispatchEvent(new Event('change',{bubbles:true}));});
 start.addEventListener('input',()=>render());end.addEventListener('input',()=>render(false));mins.addEventListener('input',()=>{render();end.dispatchEvent(new Event('change',{bubbles:true}));});day.addEventListener('change',()=>{render();end.dispatchEvent(new Event('change',{bubbles:true}));});
 controls[prefix]={sync,render};sync();
}
window.ClimatizeDuration={sync:p=>controls[p]?.sync(),prepare:p=>controls[p]?.render()};
})();
