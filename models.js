(function(){
  'use strict';
  const SIZE=65536;
  const WORDS=SIZE/32;
  function allModels(){const a=new Uint32Array(WORDS);a.fill(0xffffffff);return a;}
  function emptyModels(){return new Uint32Array(WORDS);}
  function count(a){let n=0;for(let x of a){x=x-((x>>>1)&0x55555555);x=(x&0x33333333)+((x>>>2)&0x33333333);n+=(((x+(x>>>4))&0x0f0f0f0f)*0x01010101)>>>24;}return n;}
  function intersect(a,b){const c=emptyModels();for(let i=0;i<WORDS;i++)c[i]=a[i]&b[i];return c;}
  function difference(a,b){const c=emptyModels();for(let i=0;i<WORDS;i++)c[i]=a[i]&~b[i];return c;}
  function first(a){for(let i=0;i<WORDS;i++)if(a[i])return i*32+31-Math.clz32(a[i]&-a[i]);return null;}
  function enumerate(a,limit=Infinity){const out=[];for(let i=0;i<WORDS&&out.length<limit;i++){let w=a[i];while(w&&out.length<limit){const b=31-Math.clz32(w&-w);out.push(i*32+b);w&=w-1;}}return out;}
  const atoms=Array.from({length:16},(_,b)=>{const a=emptyModels();for(let m=0;m<SIZE;m++)if(m&(1<<b))a[m>>>5]|=1<<(m&31);return a;});
  function classify(models,truth){const yes=intersect(models,truth),no=difference(models,truth);const y=count(yes),n=count(no);return {kind:y===0?'contradiction':n===0?'theorem':'independent',yes,no,y,n};}
  globalThis.Models={SIZE,WORDS,allModels,emptyModels,count,intersect,difference,first,enumerate,atoms,classify};
})();
