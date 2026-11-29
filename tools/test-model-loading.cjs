const {readFileSync}=require('node:fs');
const vm=require('node:vm'),assert=require('node:assert/strict');
async function setup(lazyModels,saved={},embedded=false){
  const requests=[];let active=0,peak=0;
  const context=vm.createContext({console,Promise,Map,Set,Object,Array,Boolean,JSON,Math,RegExp,localStorage:{length:Object.keys(saved).length,key:i=>Object.keys(saved)[i],getItem:k=>JSON.stringify(saved[k])}});
  context.window=context;
  if(embedded)context.document={getElementById:id=>id==='house'?{}:null};
  context.CabinPublication={lazyModels};context.CabinExpressions={ready:Promise.resolve()};
  context.CabinGLTFLoader=class{load(url,done){requests.push(url);peak=Math.max(peak,++active);setImmediate(()=>{active--;done({scene:{userData:{},traverse(){}}});});}};
  vm.runInContext(readFileSync('bot-outfit.js','utf8'),context);
  vm.runInContext(readFileSync('bot-models.js','utf8'),context);
  await context.CabinOutfitModelsReady;return {context,requests,peak:()=>peak};
}
(async()=>{
  const first=await setup(true);assert.equal(first.requests.length,0,'fresh visitor must not fetch the wardrobe');
  await first.context.CabinModelLoader.shape('orb');assert(first.requests.length>0&&first.requests.length<30);assert(first.context.CabinWholeLooks.orb.orbVelvet);
  const count=first.requests.length;await first.context.CabinModelLoader.shape('orb');assert.equal(first.requests.length,count,'reuse loaded models');
  await first.context.CabinModelLoader.outfits([{outfit:{clothes:'pinkGingham'}}]);assert(first.context.CabinWholeLooks.star.pinkGingham);assert(first.peak()<=4);
  const saved=await setup(true,{'folkhouse-custom-bot-v1:test':{outfit:{clothes:'orbVelvet'}}});assert.equal(saved.requests.length,1);assert(saved.context.CabinWholeLooks.orb.orbVelvet);
  const embedded=await setup(undefined,{},true);assert.equal(embedded.requests.length,0,'embedded cabin opens without decoding the entire wardrobe');
  const unused=await setup(undefined,{'folkhouse-appearance-v1:unused':{outfit:{clothes:'orbVelvet'}}},true);
  assert.equal(unused.requests.length,0,'a stored but unworn appearance must not delay entry');
  const offline=await setup(false);assert(offline.context.CabinModelLoader.complete());assert(offline.requests.length>80);assert(offline.peak()<=4);
  console.log('PASS: fresh entry, saved outfits, per-shape loading, shared outfits, caching, offline compatibility and 4-request concurrency');
})().catch(error=>{console.error(error);process.exitCode=1;});
