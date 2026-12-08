'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync('ajuda-beta10.js','utf8'),html=fs.readFileSync('index.html','utf8');
const steps=JSON.parse(src.slice(src.indexOf(' const steps=')+13,src.indexOf(';\n const TOUR_KEY')));
assert.ok(steps.length>=17);
for(const s of steps){assert.ok(html.includes('id="'+s.target+'"'),s.target);assert.ok(html.includes('data-modulo="'+s.module+'"'),s.module);}
for(const id of ['cl33-commercial-open','cl33-signature-open','cl33-biz-contract','cl33-biz-invoices','btn-alterar-senha'])assert.ok(steps.some(s=>s.menu&&s.target===id),id);
assert.ok(src.includes("if(mark&&isVisible())home()"));assert.ok(src.includes("activateModule('financeiro')"));assert.ok(src.includes('menu.open=true'));assert.ok(src.includes('clim-central-lock'));assert.ok(src.includes('climatize_tour_v33_r144_'));
console.log('Tour static checks: '+steps.length+' steps, valid targets, menu and return home (no real DOM).');