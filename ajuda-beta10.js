/* Climatize Beta 1.0: tour por conta/aparelho e suporte autenticado via Supabase/RLS. */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 const db=typeof supabase10!=='undefined'?supabase10:null;
 const steps=[
  {
    "module": "financeiro",
    "target": "cl33-greeting",
    "title": "Olá! Sua Central do Dia",
    "description": "Aqui você acompanha compromissos, pendências, orçamentos, recebimentos e alertas. Os seis atalhos logo abaixo levam às tarefas mais usadas. Esta é sua tela inicial."
  },
  {
    "module": "financeiro",
    "target": "financeChart",
    "title": "Financeiro e previsão",
    "description": "Veja entradas, saídas, saldo, histórico, filtros e exportação PDF/Excel. A previsão usa a movimentação real de meses completos; só aparece quando há dados suficientes."
  },
  {
    "module": "financeiro",
    "target": "card-novo-lancamento",
    "title": "Novo lançamento",
    "description": "Registre entradas e despesas com categoria, valor e data. Consulte e corrija os registros no histórico."
  },
  {
    "module": "financeiro",
    "target": "card-ocr",
    "title": "Ler nota fiscal (OCR)",
    "description": "Selecione a imagem da nota e confira os dados reconhecidos antes de confirmar o lançamento. Nenhuma leitura substitui a sua revisão."
  },
  {
    "module": "agenda",
    "target": "agenda-novo",
    "title": "Agenda de serviços",
    "description": "Agende visitas e serviços, escolha início e duração, consulte os compromissos e verifique conflitos. Serviços vinculados a orçamentos ajudam a organizar o dia."
  },
  {
    "module": "orcamentos",
    "target": "orc-novo",
    "title": "Orçamentos e propostas",
    "description": "Cadastre cliente, itens, valores, descontos e validade. Gere a proposta em PDF com as informações comerciais da sua conta e agende o serviço quando necessário."
  },
  {
    "module": "orcamentos",
    "target": "cl33-client-history",
    "title": "Histórico de clientes",
    "description": "Abra o histórico para pesquisar clientes, atendimentos, serviços realizados e valores a receber."
  },
  {
    "module": "orcamentos",
    "target": "orc-lista",
    "title": "Execução e pós-venda",
    "description": "Abra um orçamento para confirmar o serviço executado, gerar ordem de serviço e certificado de garantia, definir prazos e acompanhar os alertas de pós-venda."
  },
  {
    "module": "orcamentos",
    "target": "orc-lista",
    "title": "Recebimentos e recibos",
    "description": "Dentro do orçamento, registre o valor realmente recebido, inclusive pagamentos parciais. Confira o saldo a receber, vincule ao Financeiro e consulte as opções de recibo e correção. Cobrar não é receber."
  },
  {
    "module": "marketing",
    "target": "modulo-marketing",
    "title": "Marketing e fotos",
    "description": "Crie Story, Capa de Reels ou Post, escolha a composição, recorte as fotos e baixe a arte PNG. Fotos e ajustes ficam no navegador e não são guardados para editar depois."
  },
  {
    "module": "pix",
    "target": "pix-settings",
    "title": "Receber de clientes por Pix",
    "description": "Cadastre sua chave, gere QR Code, Pix Copia e Cola e cartão de pagamento para compartilhar ou baixar. Confirme o dinheiro no banco antes de lançar o recebimento."
  },
  {
    "module": "financeiro",
    "menu": true,
    "target": "cl33-commercial-open",
    "title": "Mais · Configurações comerciais",
    "description": "Abra ☰ Mais no cabeçalho para acessar os dados fixos da sua empresa: responsável, telefone, logo, Pix e textos padrão dos documentos. Não é preciso preencher tudo novamente a cada orçamento."
  },
  {
    "module": "financeiro",
    "menu": true,
    "target": "cl33-signature-open",
    "title": "Mais · Assinatura eletrônica",
    "description": "Cadastre, substitua ou desative sua assinatura manuscrita. Cadastrar não assina documentos automaticamente; cada utilização exige sua confirmação."
  },
  {
    "module": "financeiro",
    "menu": true,
    "target": "cl33-biz-contract",
    "title": "Mais · Meu contrato",
    "description": "Consulte seu contrato individual, termos e privacidade. Quando houver documentos publicados para você, revise e registre o aceite com confirmação expressa."
  },
  {
    "module": "financeiro",
    "menu": true,
    "target": "cl33-biz-invoices",
    "title": "Mais · Minhas faturas",
    "description": "Acompanhe sua licença, parcelas, saldo e comprovantes Pix. Quando houver recibo emitido e disponível, baixe o PDF. Esta área é separada dos recebimentos dos seus clientes."
  },
  {
    "module": "financeiro",
    "menu": true,
    "target": "btn-alterar-senha",
    "title": "Mais · Conta e aparência",
    "description": "Altere sua senha, escolha tema claro ou escuro e use Sair para encerrar a sessão. As opções ficam no mesmo menu Mais."
  },
  {
    "module": "ajuda",
    "target": "cl-tour-restart",
    "title": "Ajuda e suporte técnico",
    "description": "Pelo menu Mais, abra Ajuda ou Suporte técnico para consultar dúvidas, refazer este tour e acompanhar suas solicitações. Ao concluir, você volta à sua Central do Dia."
  }
];
 const TOUR_KEY='climatize_tour_v33_r144_';
 let tour=null,step=0,previousFocus=null,currentUser=null,autoStarted=false,autoPending=false,authEpoch=0,highlight=null;
 function clearHighlight(){highlight?.classList.remove('cl-tour-target');highlight=null;}
 function closeMenu(){const m=$('cl33-menu');if(m)m.open=false;}
 function home(){closeMenu();activateModule('financeiro');window.scrollTo({top:0,behavior:'instant'});$('cl33-greeting')?.scrollIntoView({block:'start',behavior:'instant'});document.querySelector('.module-tab[data-modulo="financeiro"]')?.focus({preventScroll:true});}
 function isVisible(){return !!$('app-dashboard') && !$('app-dashboard').classList.contains('hidden') && !!$('auth-screen')?.classList.contains('hidden') && !window.ClimatizeAuthFlow?.isBlockingDashboard() && $('clim-central-lock')?.hidden===true;}
 function activateModule(name){document.querySelector(`[data-modulo="${name}"]`)?.click();}
 function buildTour(){if(tour)return tour;
  tour=document.createElement('div');tour.className='cl-tour-dim';tour.id='cl-tour-overlay';tour.hidden=true;
  tour.innerHTML='<section class="cl-tour-card" role="dialog" aria-modal="true" aria-labelledby="cl-tour-title" aria-describedby="cl-tour-copy"><div class="cl-tour-kicker" id="cl-tour-progress"></div><h2 id="cl-tour-title"></h2><p id="cl-tour-copy"></p><div class="cl-tour-actions"><button class="btn-outline" type="button" id="cl-tour-skip">Pular tour</button><button class="btn-outline" type="button" id="cl-tour-prev">Voltar</button><button class="btn-primary" type="button" id="cl-tour-next">Próximo</button></div></section>';
  document.body.append(tour);$('cl-tour-skip').onclick=()=>closeTour(true);$('cl-tour-prev').onclick=()=>{step=Math.max(0,step-1);renderTour();};$('cl-tour-next').onclick=()=>{if(step===steps.length-1)closeTour(true);else{step++;renderTour();}};
  tour.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeTour(true);}if(e.key==='Tab'){const controls=[...tour.querySelectorAll('button')].filter(b=>!b.disabled);if(!controls.length)return;const first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});return tour;
 }
 function renderTour(){
  if(!isVisible()){closeTour(false);return;}
  const s=steps[step];clearHighlight();closeMenu();
  if(!document.querySelector('[data-modulo="'+s.module+'"]')?.classList.contains('is-active'))activateModule(s.module);
  const menu=$('cl33-menu');
  if(s.menu&&menu){window.scrollTo({top:0,behavior:'instant'});menu.open=true;}
  highlight=$(s.target);
  if(highlight){highlight.classList.add('cl-tour-target');if(!s.menu){if(s.target==='cl33-client-history'){const d=highlight.querySelector('details');if(d)d.open=true;}highlight.scrollIntoView({behavior:'instant',block:'start'});}}
  tour.classList.toggle('cl-tour-menu-step',!!s.menu);
  $('cl-tour-progress').textContent='PASSO '+(step+1)+' DE '+steps.length;
  $('cl-tour-title').textContent=s.title;$('cl-tour-copy').textContent=s.description;
  $('cl-tour-prev').hidden=step===0;$('cl-tour-next').textContent=step===steps.length-1?'Concluir tour':'Próximo';$('cl-tour-next').focus({preventScroll:true});
 }
 function startTour(){if(!isVisible())return;buildTour();if(!tour.hidden)return;previousFocus=document.activeElement;step=0;tour.hidden=false;renderTour();}
 function closeTour(mark){if(!tour||tour.hidden)return;tour.hidden=true;clearHighlight();closeMenu();if(mark&&currentUser){try{localStorage.setItem(TOUR_KEY+currentUser.id,'feito');}catch{}}if(mark&&isVisible())home();else if(isVisible()&&previousFocus?.isConnected)previousFocus.focus({preventScroll:true});previousFocus=null;}
 async function autoTour(){if(!db||!isVisible()||autoStarted||autoPending)return;autoPending=true;const run=authEpoch;let u=null;try{const r=await db.auth.getUser();u=r.data?.user;}catch{return;}finally{if(run===authEpoch)autoPending=false;}if(run!==authEpoch||!u||!isVisible())return;currentUser=u;try{if(localStorage.getItem(TOUR_KEY+u.id)==='feito'){autoStarted=true;return;}}catch{}autoStarted=true;setTimeout(()=>{if(run===authEpoch&&isVisible()&&currentUser?.id===u.id)startTour();},700);}
 function status(text,error=false){const el=$('cl-feedback-status');if(el){el.textContent=text;el.classList.toggle('cl-error',error);}}
 function shortDate(iso){try{return new Date(iso).toLocaleString('pt-BR');}catch{return '—';}}
 const statusNames={novo:'Recebida',em_analise:'Em análise',respondido:'Respondida',concluido:'Concluída'};
 function node(tag,text='',cl=''){const e=document.createElement(tag);e.textContent=text;if(cl)e.className=cl;return e;}
 async function getAuthUser(){if(!db)throw Error('Conexão indisponível. Atualize a página.');const {data,error}=await db.auth.getUser();if(error||!data?.user)throw Error('Faça login novamente para enviar mensagens.');return data.user;}
 let feedbackEpoch=0;
 async function loadMessages(){const box=$('cl-feedback-items');if(!box)return;const run=++feedbackEpoch;box.textContent='Consultando suas mensagens…';try{
  const user=await getAuthUser();const {data,error}=await db.from('climatize_feedback_beta10').select('id,user_id,category,module,subject,body,status,admin_reply,created_at,replied_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30);
  if(error)throw error;const current=await getAuthUser();if(run!==feedbackEpoch||current.id!==user.id||!isVisible())return;if(data?.some(m=>m.user_id!==user.id))throw Error('Conta divergente');box.replaceChildren();if(!data?.length){box.textContent='Nenhuma solicitação enviada ainda.';return;}
  data.forEach(m=>{const item=node('article','','cl-feedback-entry');item.append(node('small',`${shortDate(m.created_at)} · ${statusNames[m.status]||m.status||'Recebida'} · ${m.category||'Dúvida'}`),node('strong',m.subject),node('p',m.body));if(m.admin_reply){const reply=node('div','','cl-feedback-reply');reply.append(node('strong','Resposta do suporte'),node('p',m.admin_reply));item.append(reply);}box.append(item);});
 }catch(e){if(run!==feedbackEpoch)return;const msg=String(e.message||'');box.textContent=msg.includes('does not exist')||msg.includes('schema cache')||msg.includes('climatize_feedback_beta10')?'O envio de mensagens ainda não foi ativado. O administrador precisa executar o SQL 04 do pacote Beta 1.0.':'Não foi possível consultar as mensagens agora. Confira sua conexão e tente novamente.';}}
 async function submit(e){e.preventDefault();const button=$('cl-feedback-send');if(button.disabled)return;button.disabled=true;status('Enviando mensagem…');try{const user=await getAuthUser();const body=$('cl-feedback-message').value.trim(),subject=$('cl-feedback-subject').value.trim();if(body.length<12||subject.length<5)throw Error('Preencha um título e descreva a solicitação.');
 const {error}=await db.from('climatize_feedback_beta10').insert({user_id:user.id,category:$('cl-feedback-type').value,module:$('cl-feedback-module').value,subject,body});if(error)throw error;
 $('cl-feedback-form').reset();status('Mensagem recebida pelo sistema! Você poderá acompanhar a resposta em Minhas solicitações.');await loadMessages();
 }catch(err){const raw=String(err.message||'');status(raw.includes('climatize_feedback_beta10')||raw.includes('schema cache')?'Este recurso ainda não está habilitado no Supabase. Configure o SQL 04 antes de enviar.':raw.includes('limite')||raw.includes('Limite')?'Limite de mensagens atingido. Aguarde antes de tentar novamente.':'Não foi possível enviar agora. Confira sua conexão, aguarde um momento e tente novamente.',true);}finally{button.disabled=false;}}
 function init(){ $('cl-tour-restart')?.addEventListener('click',startTour);$('cl-feedback-form')?.addEventListener('submit',submit);$('cl-feedback-refresh')?.addEventListener('click',loadMessages);
  $('btn-ajuda-top')?.addEventListener('click',loadMessages);
  if(!db)return;
  function resetTour(){authEpoch++;autoPending=false;autoStarted=false;currentUser=null;closeTour(false);}
  const container=$('app-dashboard');if(container){const obs=new MutationObserver(()=>{if(isVisible())autoTour();else resetTour();});obs.observe(container,{attributes:true,attributeFilter:['class']});}
  const lock=$('clim-central-lock');if(lock)new MutationObserver(()=>{if(isVisible())autoTour();else resetTour();}).observe(lock,{attributes:true,attributeFilter:['hidden']});
  db.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(currentUser&&session?.user?.id!==currentUser.id)){feedbackEpoch++;$('cl-feedback-items').replaceChildren();$('cl-feedback-form').reset();resetTour();}if(event==='SIGNED_IN'&&session?.user)setTimeout(autoTour,600);});
  setTimeout(autoTour,900);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
