'use strict';
// Static smoke check only. No network, credentials or production writes.
const fs=require('node:fs'), assert=require('node:assert/strict'), cp=require('node:child_process');
const html=fs.readFileSync('index.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,'Duplicate HTML ids');
const scripts=[...new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1].split('?')[0]).filter(p=>!p.includes('://')))];
for(const path of scripts){assert.ok(fs.existsSync(path),path+' missing');cp.execFileSync(process.execPath,['--check',path],{stdio:'inherit'});const src=fs.readFileSync(path,'utf8');assert.ok(!/\.signUp\s*\(/.test(src),'Public signup: '+path);}
for(const id of ['form-login','form-recovery-email','form-recovery-password','btn-logout','btn-theme','financeChart','card-ocr','form-transacao','orc-form','agenda-form','cl33-greeting','cl33-menu','cl33-chart','cl33-client-search'])assert.ok(ids.includes(id),'Missing '+id);
const dynamicIds=new Set();
const control=fs.readFileSync('control-v24.js','utf8');
assert.ok(control.includes("locked.id='clim-central-lock'"),'Maintenance overlay creator missing');
assert.ok(control.includes('document.body.prepend(notice,locked)'),'Maintenance overlay insertion missing');
dynamicIds.add('clim-central-lock');
for(const p of ['climatize-v33.js','agenda-duracao-v33.js','financeiro-v23.js','modulos-v23.js','signature-v33.js','receipt-document-v33.js','service-completion-v33.js','warranty-document-v33.js','work-order-v33.js']){
const src=fs.readFileSync(p,'utf8');for(const m of src.matchAll(/(?:\$\(|getElementById\()['"]([a-zA-Z0-9_-]+)['"]\)/g))assert.ok(ids.includes(m[1])||dynamicIds.has(m[1]),p+' refers to missing '+m[1]);}
assert.equal((html.match(/role="tab" /g)||[]).length,5,'Five primary modules');
assert.ok(!ids.includes('form-register'),'Public registration form remains');
console.log('Static checks passed: '+scripts.length+' scripts, '+ids.length+' unique IDs, five primary tabs. No runtime or backend assurance.');

cp.execFileSync(process.execPath,['tests/commercial-v33.cjs'],{stdio:'inherit'});

cp.execFileSync(process.execPath,['tests/quote-document-v33.cjs'],{stdio:'inherit'});

cp.execFileSync(process.execPath,['tests/signature-v33.cjs'],{stdio:'inherit'});

cp.execFileSync(process.execPath,['tests/receipt-document-v33.cjs'],{stdio:'inherit'});

cp.execFileSync(process.execPath,['tests/service-completion-v33.cjs'],{stdio:'inherit'});

cp.execFileSync(process.execPath,['tests/warranty-document-v33.cjs'],{stdio:'inherit'});

cp.execFileSync(process.execPath,['tests/work-order-v33.cjs'],{stdio:'inherit'});

cp.execFileSync(process.execPath,['--check','reset-password.js'],{stdio:'inherit'});
cp.execFileSync(process.execPath,['tests/invite-v33.cjs'],{stdio:'inherit'});

cp.execFileSync(process.execPath,['tests/tour-v33.cjs'],{stdio:'inherit'});

cp.execFileSync(process.execPath,['tests/contract-copy-v33.cjs'],{stdio:'inherit'});
