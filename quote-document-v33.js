/* Climatize 3.3 — per-account, server-prepared quote versions (SQL10). */
(function(){
'use strict';
function text(v){return typeof v==='string'?v.trim():'';}
function identity(p){
 const rows=[['Nome comercial',p.business_name],['Responsável',p.responsible_name],['CNPJ',p.cnpj],['Telefone / WhatsApp',p.phone],['E-mail',p.email],['Endereço',p.address],['Cidade',p.city]];
 return rows.filter(([,v])=>text(v)).map(([k,v])=>k+': '+text(v));
}
function conditions(p){
 const out=[];
 if(p.entry_percent!==null&&p.entry_percent!==undefined&&p.entry_percent!=='')out.push('Entrada padrão: '+Number(p.entry_percent).toLocaleString('pt-BR')+'%, salvo acordo específico.');
 if(text(p.payment_terms))out.push(text(p.payment_terms));
 if(p.additional_warranty_days!==null&&p.additional_warranty_days!==undefined&&p.additional_warranty_days!=='')out.push('Garantia adicional informada: '+Number(p.additional_warranty_days)+' dia(s). Direitos legais preservados.');
 for(const key of ['warranty_terms','service_exclusions'])if(text(p[key]))out.push(text(p[key]));
 return out;
}
function defaults(p){const out={};if(p?.quote_validity_days!=null&&Number.isInteger(Number(p.quote_validity_days))&&Number(p.quote_validity_days)>=1&&Number(p.quote_validity_days)<=365)out.validity=Number(p.quote_validity_days);
 if(p?.cash_discount_percent!=null&&Number.isFinite(Number(p.cash_discount_percent))&&Number(p.cash_discount_percent)>=0&&Number(p.cash_discount_percent)<=100)out.discount=Number(p.cash_discount_percent);
 return out;}
async function request(db,q,uid,create=false){
 if(!uid||!q?.id||q.user_id!==uid||!q.atualizado_em)throw Error('Orçamento indisponível.');
 const r=await db.rpc('climatize_v33_quote_document',{p_quote_id:q.id,p_expected_revision:q.atualizado_em,p_create:create});
 if(r.error)throw Error('Não foi possível consultar a versão do orçamento. Atualize os registros ou procure o suporte.');
 const data=r.data;
 if(data?.status==='profile_required')return data;
 if(data?.status==='needs_issue'&&!create&&Number.isInteger(data.next_version)&&data.next_version>0)return data;
 const d=data?.document;
 if(data?.status!=='ready'||!d||d.user_id!==uid||d.quote_id!==q.id||d.quote_data?.id!==q.id||d.quote_data?.user_id!==uid||!Array.isArray(d.quote_data?.itens)||!d.commercial_data||!text(d.commercial_data.responsible_name)||d.template_version!=='quote-v33.1'||!Number.isInteger(d.version)||d.version<1||!d.id||!d.prepared_at)throw Error('Versão indisponível ou incompatível.');
 return data;
}
const api=Object.freeze({identity,conditions,defaults,request});
if(typeof module==='object'&&module.exports)module.exports=api;else window.ClimatizeQuoteDocument=api;
})();
