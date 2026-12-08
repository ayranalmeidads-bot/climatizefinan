/* Climatize 3.3 — dashboard e navegação. Dados reais, consultas por titular. */
(() => {
'use strict';
const $=id=>document.getElementById(id), db=typeof supabase10==='undefined'?null:supabase10;
const money=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const monthKey=d=>dateKey(d).slice(0,7);
const visible=()=>!$('app-dashboard').classList.contains('hidden')&&!window.ClimatizeAuthFlow?.isBlockingDashboard();
const node=(tag,content,cls)=>{const e=document.createElement(tag);if(content!=null)e.textContent=content;if(cls)e.className=cls;return e;};
let generation=0, timer=null, chart=null, rows=[], owner=null, lastRefresh=0;
const menu=$('cl33-menu');
document.addEventListener('click',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus();}});
menu.addEventListener('click',e=>{if(e.target.closest('button'))menu.open=false;});
const go=module=>{document.querySelector('[data-modulo="'+module+'"]')?.click();};
$('cl33-support').addEventListener('click',()=>{go('ajuda');$('cl-feedback-form')?.scrollIntoView({block:'start'});});
function clear(message='Consultando suas informações…'){
 generation++; rows=[];owner=null;clearTimeout(timer);timer=null;
 $('cl33-greeting').textContent='Olá!';
 $('cl33-status').textContent=message;$('cl33-alerts').replaceChildren();$('cl33-next').replaceChildren();$('cl33-next').parentElement.hidden=true;
 $('cl33-clients-list').replaceChildren();$('cl33-client-status').textContent=message;
 $('cl33-projection-status').textContent=message;$('cl33-chart-wrap').hidden=true;if(chart){chart.destroy();chart=null;}
}
function schedule(){if(!visible())return;clearTimeout(timer);timer=setTimeout(refresh,200);}
async function all(table,columns,uid,order='id'){
 let data=[];
 for(let start=0;;start+=500){
  const r=await db.from(table).select(columns).eq('user_id',uid).order(order,{ascending:true}).range(start,start+499);
  if(r.error)throw r.error;
  if(!Array.isArray(r.data))throw Error('Consulta incompleta');
  if(r.data.some(x=>x.user_id!==uid))throw Error('Conta divergente');
  data.push(...r.data);if(r.data.length<500)return data;
  if(start>=49500)throw Error('Limite de consulta atingido');
 }
}
const ok=r=>r.status==='fulfilled';
const balance=(q,p)=>Math.max(0,Math.round((Number(q.total_realizado??q.total)-p.filter(r=>r.orcamento_id===q.id).reduce((s,r)=>s+Number(r.valor),0))*100)/100);
function renderClients(){
 const query=$('cl33-client-search').value.trim().toLocaleLowerCase('pt-BR'), filter=$('cl33-client-filter').value, box=$('cl33-clients-list');
 box.replaceChildren();
 const filtered=rows.filter(q=>(!query||[q.cliente_nome,q.cliente_telefone,q.id].some(v=>String(v||'').toLocaleLowerCase('pt-BR').includes(query)))&&(filter==='todos'||(filter==='realizado'?q.status==='realizado':q.pending>0&&['aprovado','agendado','realizado'].includes(q.status))));
 $('cl33-client-status').textContent=filtered.length?filtered.length+' atendimento(s). Registros exibidos separadamente para evitar unir homônimos.':'Nenhum atendimento correspondente.';
 filtered.forEach(q=>{const b=node('button',null,'btn-outline');b.type='button';b.append(node('strong',q.cliente_nome),node('small','Orçamento '+q.id.slice(0,8).toUpperCase()+' · '+q.emissao+' · '+q.status),node('small',q.pending===null?'Saldo não consultado':('Saldo do orçamento: '+money(q.pending))));b.onclick=()=>{if(visible()&&owner)window.dispatchEvent(new CustomEvent('cl33:open-quote',{detail:{id:q.id}}));};box.append(b);});
}
$('cl33-client-search').addEventListener('input',()=>{if(owner)renderClients();});
$('cl33-client-filter').addEventListener('change',()=>{if(owner)renderClients();});
function project(t){
 const now=new Date(), cur=monthKey(now), by=new Map();
 for(const x of t){const key=String(x.data).slice(0,7),v=Number(x.valor);if(!/^\d{4}-\d{2}$/.test(key)||!Number.isFinite(v)||!['entrada','saida'].includes(x.tipo))throw Error('Movimentação inválida');if(key>=cur)continue;by.set(key,(by.get(key)||0)+(x.tipo==='entrada'?1:-1)*Math.round(v*100));}
 const months=[];for(let i=6;i>=1;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);months.push({key:monthKey(d),label:d.toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}),value:by.get(monthKey(d))});}
 const first=months.findIndex(m=>m.value!==undefined), history=first<0?[]:months.slice(first);
 if(history.length<3||history.some(m=>m.value===undefined)){ $('cl33-projection-status').textContent='Histórico insuficiente: são necessários pelo menos 3 meses completos consecutivos com movimentação registrada.';return;}
 if(typeof Chart!=='function')throw Error('Gráfico indisponível');
 const average=history.reduce((s,m)=>s+m.value,0)/history.length/100;
 const future=Array.from({length:6},(_,i)=>new Date(now.getFullYear(),now.getMonth()+i+1,1).toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}));
 const labels=history.map(m=>m.label).concat([now.toLocaleDateString('pt-BR',{month:'short',year:'2-digit'})],future);
 const historical=history.map(m=>m.value/100).concat(Array(7).fill(null)), estimated=Array(history.length-1).fill(null).concat([history[history.length-1].value/100,null],Array(6).fill(average));
 if(chart)chart.destroy();$('cl33-chart-wrap').hidden=false;
 chart=new Chart($('cl33-chart'),{type:'line',data:{labels,datasets:[{label:'Realizado',data:historical,borderColor:'#16a394',tension:0},{label:'Estimativa',data:estimated,borderColor:'#168b8b',borderDash:[6,4],spanGaps:true,tension:0}]},options:{responsive:true,maintainAspectRatio:false,plugins:{tooltip:{callbacks:{label:c=>c.dataset.label+': '+money(c.parsed.y)}}},scales:{y:{ticks:{callback:v=>money(v)}}}}});
 $('cl33-projection-status').textContent='Estimativa média mensal: '+money(average)+' · '+history.length+' meses completos. O mês em curso não entra no cálculo.';
}
function alert(text,module,priority='info',id){const b=node('button',text);b.type='button';b.dataset.priority=priority;b.onclick=()=>{go(module);if(id)$(id)?.scrollIntoView({block:'start'});};$('cl33-alerts').append(b);}
async function refresh(){
 if(!db||!visible())return;lastRefresh=Date.now();const run=++generation;rows=[];owner=null;$('cl33-greeting').textContent='Olá!';$('cl33-status').textContent='Consultando…';$('cl33-alerts').replaceChildren();$('cl33-next').replaceChildren();$('cl33-next').parentElement.hidden=true;$('cl33-clients-list').replaceChildren();$('cl33-client-status').textContent='Consultando…';$('cl33-projection-status').textContent='Consultando…';$('cl33-chart-wrap').hidden=true;if(chart){chart.destroy();chart=null;}
 try{
  const u=await db.auth.getUser();if(u.error||!u.data?.user)throw Error('Sessão indisponível');const uid=u.data.user.id;
  const result=await Promise.allSettled([all('climatize_agenda_v2','id,user_id,titulo,inicio,fim',uid),all('climatize_orcamentos_v2','id,user_id,cliente_nome,cliente_telefone,status,total,total_realizado,emissao',uid),all('climatize_recebimentos_v2','id,user_id,orcamento_id,valor',uid),all('climatize_orcamentos_desconsiderados_v2','orcamento_id,user_id',uid,'orcamento_id'),all('climatize_feedback_beta10','id,user_id,replied_at',uid),all('transacoes','id,user_id,tipo,valor,data',uid),window.ClimatizeWorkOrder.afterSales(db,uid,50,0)]);
  const check=await db.auth.getUser();if(run!==generation||!visible()||check.error||check.data?.user?.id!==uid)return;
  owner=uid;const name=String(u.data.user.user_metadata?.nome||u.data.user.user_metadata?.full_name||u.data.user.email?.split('@')[0]||'').trim().slice(0,60);const h=new Date().getHours();$('cl33-greeting').textContent=(h<12?'Bom dia':h<18?'Boa tarde':'Boa noite')+(name?', '+name:'')+'!';
  const [a,q,p,x,f,t,post]=result;const now=new Date();$('hero-date').textContent=now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});let count=0;
  if(ok(a)){const today=a.value.filter(e=>Date.parse(e.inicio)<new Date(now.getFullYear(),now.getMonth(),now.getDate()+1).getTime()&&Date.parse(e.fim)>new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime());const next=a.value.filter(e=>Date.parse(e.fim)>now.getTime()).sort((m,n)=>Date.parse(m.inicio)-Date.parse(n.inicio));if(today.length){alert(today.length+' compromisso(s) hoje','agenda');count++;}if(next.length){$('cl33-next').parentElement.hidden=false;next.slice(0,5).forEach(e=>{const li=node('li',new Date(e.inicio).toLocaleString('pt-BR')+' · '+e.titulo);$('cl33-next').append(li);});$('cl33-next-summary').textContent='Próximo: '+next[0].titulo+' · '+new Date(next[0].inicio).toLocaleString('pt-BR');count++;}}
  if(ok(q)&&ok(x)){const ignored=new Set(x.value.map(v=>v.orcamento_id));const quotes=q.value.filter(v=>!ignored.has(v.id));const waiting=quotes.filter(v=>v.status==='enviado').length;if(waiting){alert(waiting+' orçamento(s) aguardando resposta','orcamentos');count++;}rows=quotes.map(v=>({...v,pending:ok(p)?balance(v,p.value):null}));renderClients();if(ok(p)){const open=rows.filter(v=>['aprovado','agendado','realizado'].includes(v.status)&&v.pending>0);if(open.length){alert(open.length+' recebimento(s) em aberto · '+money(open.reduce((s,v)=>s+v.pending,0)),'orcamentos','attention');count++;}}}else $('cl33-client-status').textContent='Não foi possível consultar os atendimentos.';
  if(ok(f)){const replies=f.value.filter(v=>v.replied_at).length;if(replies){alert(replies+' solicitação(ões) com resposta do suporte','ajuda');count++;}}
  if(ok(t)){try{project(t.value);}catch{$('cl33-projection-status').textContent='Não foi possível calcular a previsão.';}}else $('cl33-projection-status').textContent='Não foi possível consultar o histórico financeiro.';
  if(ok(post)){for(const r of post.value.rows){const b=node('button',r.message+' · '+r.customer);b.type='button';b.dataset.priority='attention';b.onclick=()=>{if(visible()&&owner===uid&&run===generation)window.dispatchEvent(new CustomEvent('cl33:open-quote',{detail:{id:r.quote_id}}));};$('cl33-alerts').append(b);count++;}if(post.value.total>post.value.rows.length){alert('Mais '+(post.value.total-post.value.rows.length)+' pendência(s) · consulte Orçamentos','orcamentos','attention');count++;}}
  const failures=result.slice(0,5).filter(v=>!ok(v)).length+(ok(post)?0:1);
  $('cl33-status').textContent=failures?'Consulta parcial ou indisponível. Nem todas as pendências puderam ser verificadas.':count?'Veja os compromissos e pendências identificados.':'Nenhuma pendência nas fontes consultadas. Vencimentos de garantia e contratos ainda não integrados.';
 }catch{if(run===generation){clear('Não foi possível consultar a central. Confira a conexão.');}}
}
$('cl33-refresh').addEventListener('click',refresh);
if(db){db.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(owner&&session?.user?.id!==owner)){clear('Sessão encerrada.');}if(event==='SIGNED_IN'||event==='INITIAL_SESSION')schedule();});}
new MutationObserver(()=>{if(visible())schedule();else clear('Sessão encerrada.');}).observe($('app-dashboard'),{attributes:true,attributeFilter:['class']});
window.addEventListener('cl33:data-changed',schedule);window.addEventListener('focus',()=>{if(Date.now()-lastRefresh>60000)schedule();});
for(const [m,id] of [['agenda','agenda-novo'],['orcamentos','orc-novo']])document.querySelector('.cl33-shortcuts [data-go-module="'+m+'"]')?.addEventListener('click',()=>$(id)?.click());
$('btn-logout').addEventListener('click',()=>clear('Encerrando sessão…'));
if(visible())schedule();
})();
