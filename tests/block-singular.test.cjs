const {readFileSync}=require('node:fs');const vm=require('node:vm');const assert=require('node:assert/strict');
const code=readFileSync('block/singular-integration.js','utf8');
async function run({entry='one-clipboard',enabled=true,ios=true,throwSdk=false,ready=true,checked=true,testOnly=false,writeFails=false,invalidPayload=false,clipboardAvailable=true}={}){
 const calls=[],buttons=[0,1].map(()=>({href:'https://www.google.com/',addEventListener(t,f){this.click=f}}));
 const notice={hidden:true},status={},root={dataset:{}},head={appendChild(s){calls.push(['load',s.src]);if(ready)s.onload();}};
 const config={enabled,testOnly,sdkKey:'offline-test',sdkSecret:'offline-test',productId:'com.scltdhk.block.web',iosBaseLink:'https://unit.sng.link/A/test'};
 const context={URL,document:{documentElement:root,head,createElement:()=>({}),querySelectorAll:()=>buttons,querySelector:s=>s==='#clipboard-notice'?notice:s==='#clipboard-status'?status:{checked}},location:{href:'https://www.scltdhk.com/block/?entry='+entry,origin:'https://www.scltdhk.com',assign(url){calls.push(['navigate',url]);}},navigator:{userAgent:ios?'iPhone':'Desktop',platform:'',maxTouchPoints:0,clipboard:clipboardAvailable?{async writeText(payload){calls.push(['write',payload]);if(writeFails)throw Error();}}:undefined},window:{BLOCK_SINGULAR_CONFIG:config,isSecureContext:true}};
 context.window.SingularConfig=class{withInitFinishedCallback(f){this.f=f;return this}};
 context.window.singularSdk={init(c){c.f()},buildWebToAppLink(...a){calls.push(['build',...a]);if(throwSdk)throw Error();return 'https://unit.sng.link/A/test?_ddl=x';},enrichUrlWithClipboardDdlFlow(u){calls.push(['clipboard']);return invalidPayload?u:u+'&ecid='+encodeURIComponent('https://www.scltdhk.com/__singular_ddl__/offline-test');}};
 vm.runInNewContext(code,context);await buttons[1].click?.({preventDefault(){calls.push(['prevent']);}});return{calls,buttons,notice,status,state:root.dataset};
}
(async () => {
let r=await run();assert.equal(r.calls.filter(x=>x[0]==='clipboard').length,1);assert.equal(r.calls.find(x=>x[0]==='build')[4],'blockdoku-bdki://startup?policy=first_ad_1&v=1');assert.equal(r.calls.find(x=>x[0]==='build')[3],'block_startup_v1:clipboard');
r=await run({entry:'two-ordinary'});assert.equal(r.calls.find(x=>x[0]==='build')[4],'blockdoku-bdki://startup?policy=first_ad_2&v=1');assert(!r.calls.some(x=>x[0]==='clipboard'));
for(const options of [{ios:false},{checked:false}]){r=await run(options);assert.equal(r.calls.find(x=>x[0]==='build')[3],'block_startup_v1:ordinary');assert(!r.calls.some(x=>x[0]==='clipboard'));}
for(const entry of ['bad','one-clipboard&entry=two-clipboard','']){r=await run({entry});assert.equal(r.calls.find(x=>x[0]==='build')[2],undefined);assert(!r.calls.some(x=>x[0]==='clipboard'));}
for(const options of [{enabled:false},{ready:false},{throwSdk:true}]){r=await run(options);assert.equal(r.buttons[1].href,'https://www.google.com/');}
r=await run({enabled:false});assert.equal(r.calls.length,0);assert.equal(r.state.singularState,'disabled');
r=await run({entry:'',testOnly:true});assert.equal(r.calls.length,0);assert.equal(r.state.singularState,'test_entry_required');
r=await run({testOnly:true});assert.equal(r.calls.find(x=>x[0]==='build')[2],'blockdoku-bdki://navigate?page=daily&v=1');
assert.deepEqual(r.calls.map(x=>x[0]),['load','prevent','build','clipboard','write','navigate']);
assert.equal(r.calls.find(x=>x[0]==='write')[1],'https://www.scltdhk.com/__singular_ddl__/offline-test');
assert.equal(r.state.singularLastAction,'clipboard_written');
for(const options of [{ready:false},{writeFails:true},{invalidPayload:true},{clipboardAvailable:false},{throwSdk:true}]){
  r=await run(options);
  assert(r.calls.some(x=>x[0]==='prevent'));
  assert(!r.calls.some(x=>x[0]==='navigate'));
  assert.match(r.status.textContent,/loading|could not|unavailable/);
}
console.log('PASS: route selection, write confirmation before navigation, blocked failure paths and ordinary-link behavior.');
})().catch(error => {console.error(error);process.exitCode=1;});
