'use strict';
const assert=require('node:assert/strict'),{webcrypto}=require('node:crypto'),w=require('../warranty-document-v33.js');
(async()=>{
 let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++},throws=f=>{assert.throws(f);checks++},reject=async f=>{await assert.rejects(f);checks++};
 const [uid,q,c,s,d,b]=Array.from({length:6},(_,i)=>'00000000-0000-4000-8000-00000000000'+(i+1));
 const strokes=[[[10,20],[40,35],[70,40],[90,65],[120,80],[200,90]]],sh=Buffer.from(await webcrypto.subtle.digest('SHA-256',new TextEncoder().encode('strokes-v1:'+JSON.stringify(strokes).replace(/,/g,', ')))).toString('hex'),h='a'.repeat(64),at='2026-12-06T20:00:00Z';
 const e={user_id:uid,quote_id:q,completion_id:c,completion_version:1,completion_sha256:'b'.repeat(64)},snap={...e,template_version:'warranty-v33.1',legal_warranty_preserved:true,completed_on:'2026-12-04',additional_warranty_days:30,warranty_terms:'QA',exclusions:'',customer:{name:'Cliente sintético',service_address:''},commercial_data:{responsible_name:'Ensaio'},items:[{description:'Instalação',quantity:'1'}],signature_version_id:s,signature_sha256:sh};
 const p={status:'preview',snapshot:snap,preview_hash:h,signature_strokes:strokes},v={status:'valid',document:{...snap,id:d,issued_at:at,preview_sha256:h,signature:{confirmed:true,user_id:uid,document_id:d,method:'handwritten-electronic',asset_version_id:s,sha256:sh,confirmed_at:at,format:'strokes-v1',strokes}}};
 eq(w.preview(p,e).additional_days,30);eq(w.documentModel(v,e).id,d);eq(w.sections(w.documentModel(v,e)).flat(2).includes('Este certificado não comprova pagamento ou quitação.'),true);
 for(const patch of [{user_id:b},{quote_id:b},{completion_id:b},{completion_version:2},{completion_sha256:h},{legal_warranty_preserved:false},{completed_on:'2026-02-30'},{additional_warranty_days:-1},{additional_warranty_days:3651},{items:[]},{commercial_data:{}},{items:[{description:'QA',quantity:'0'}]}])throws(()=>w.preview({...p,snapshot:{...snap,...patch}},e));
 throws(()=>w.documentModel({...v,document:{...v.document,signature:{...v.document.signature,confirmed:false}}},e));throws(()=>w.documentModel({status:'superseded'},e));
 let data=p,calls=[];const db={rpc:async(n,args)=>{calls.push([n,args]);return {data,error:null};}};
 eq((await w.request(db,e)).status,'preview');eq(calls[0][1].p_confirm_hash,null);data=v;eq((await w.request(db,e,h)).status,'valid');await reject(w.request(db,e,'c'.repeat(64)));data=p;await reject(w.request(db,e,h));
 data={status:'invalidated'};eq((await w.request(db,e)).status,'invalidated');
 data={status:'history',user_id:uid,quote_id:q,documents:[{id:d,completion_id:c,completion_version:1,issued_at:at,status:'superseded'}]};eq((await w.history(db,e))[0].status,'superseded');data={...data,user_id:b};await reject(w.history(db,e));
 class PDF{constructor(){this.lines=[];}setFillColor(){}rect(){}setTextColor(){}setFont(){}setFontSize(){}text(v){this.lines.push(v);}addImage(){}addPage(){}splitTextToSize(v){return [v];}setDrawColor(){}setLineWidth(){}line(){}}
 let n=0;const pdf=await w.render({jsPDF:PDF,envelope:v,expected:e,logoData:'synthetic',verifyCurrent:async()=>{n++;return true;},cryptoProvider:webcrypto});
 eq(n,2);eq(pdf.lines.includes('CERTIFICADO DE GARANTIA'),true);eq(pdf.lines.includes('Este certificado não comprova pagamento ou quitação.'),true);
 await reject(w.render({jsPDF:PDF,envelope:v,expected:e,logoData:'synthetic',verifyCurrent:async()=>false,cryptoProvider:webcrypto}));
 let i=0;await reject(w.render({jsPDF:PDF,envelope:v,expected:e,logoData:'synthetic',verifyCurrent:async()=>++i===1,cryptoProvider:webcrypto}));
 const bad={...v,document:{...v.document,signature_sha256:'f'.repeat(64),signature:{...v.document.signature,sha256:'f'.repeat(64)}}};await reject(w.render({jsPDF:PDF,envelope:bad,expected:e,logoData:'synthetic',verifyCurrent:async()=>true,cryptoProvider:webcrypto}));
 console.log(checks+' warranty checks passed (mock RPC/PDF, no browser/backend).');
})().catch(e=>{console.error(e);process.exitCode=1;});
