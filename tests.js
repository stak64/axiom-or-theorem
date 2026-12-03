// Run with Node.js: node tests.js. Not needed to play the game.
'use strict';
const assert=require('node:assert/strict');
for(const f of ['parser','models','evaluator','bot'])require('./'+f+'.js');
const M=Models,P=LogicParser,E=Evaluator;
const truth=s=>E.evaluate(P.parse(s));
const n=s=>M.count(truth(s));
assert.equal(M.count(M.allModels()),65536);
assert.equal(M.count(M.emptyModels()),0);
assert.equal(M.first(M.emptyModels()),null);
assert.equal(M.first(M.allModels()),0);
assert.equal(M.enumerate(M.allModels()).length,65536);
assert.equal(M.enumerate(M.allModels()).at(-1),65535);
for(const [s,expected] of [
 ['a=b',0],['a=a',65536],['a!=d',65536],['X(a,b)',32768],['¬X(a,b)',32768],
 ['∀x ¬X(x,x)',4096],['∃x X(x,x)',61440],['∀x,y (X(x,y) ⇒ X(y,x))',1024],
 ['∀x ∃y X(x,y)',50625],['∃x ∀y X(x,y)',14911],['∀x,y ¬X(x,y)',1],
 ['forall x (X(x,a) or not X(x,a))',65536],['exists x (x=a and x=b)',0],
 ['X(a,b) -> X(c,d)',49152],['X(a,b) <-> X(c,d)',32768],['¬∃x X(x,x)',4096],
 ['∀x,y,z ((X(x,y) ∧ X(y,z)) ⇒ X(x,z))',3994],
])assert.equal(n(s),expected,s);
for(const s of ['', 'X(a)', 'X(x,a)', '∀a X(a,a)', 'X(a,b) and', 'X(a,e)', 'X(a,b))','∀x (X(x,a) ∧ X(y,a))','∀x ∀x X(x,x)'])assert.throws(()=>P.parse(s),undefined,s);
// An independently written scalar evaluator checks bitset semantics.
function scalar(node,mask,env={}){
 const t=v=>v.constant!==undefined?v.constant:env[v.variable];
 const evalNode=n=>scalar(n,mask,env);
 switch(node.op){
 case 'X':return !!(mask&(1<<(4*t(node.left)+t(node.right))));
 case '=':return t(node.left)===t(node.right);
 case '≠':return t(node.left)!==t(node.right);
 case '¬':return !evalNode(node.child);
 case '∀':return [0,1,2,3].every(v=>scalar(node.child,mask,{...env,[node.v]:v}));
 case '∃':return [0,1,2,3].some(v=>scalar(node.child,mask,{...env,[node.v]:v}));
 case '∧':return evalNode(node.left)&&evalNode(node.right);
 case '∨':return evalNode(node.left)||evalNode(node.right);
 case '⇒':return !evalNode(node.left)||evalNode(node.right);
 case '⇔':return evalNode(node.left)===evalNode(node.right);
 }
}
let seed=12345678;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
let comparisons=0;
for(const c of Bot.candidates){const ast=P.parse(c.text);for(let i=0;i<200;i++){const m=Math.floor(rand()*65536);assert.equal(Boolean(c.truth[m>>>5]&(1<<(m&31))),scalar(ast,m));comparisons++;}}
let models=M.allModels();
const r1=M.classify(models,truth('X(a,b)'));assert.equal(r1.kind,'independent');models=r1.yes;
assert.equal(M.classify(models,truth('X(a,b)')).kind,'theorem');assert.equal(M.classify(models,truth('¬X(a,b)')).kind,'contradiction');
let moves=0;
for(let trial=0;trial<30;trial++){
 let m=M.allModels();let turns=0;
 while(M.count(m)>1){const move=Bot.choose(m,rand);assert.ok(move);const r=M.classify(m,move.truth);assert.equal(r.kind,'independent');assert.ok(r.y>=M.count(m)/2);m=r.yes;turns++;moves++;assert.ok(turns<1000);}
 assert.equal(Bot.choose(m,rand),null);
}
console.log(`PASS: 65,536 models; logical counts; syntax rejection; ${comparisons} scalar comparisons; ${moves} bot moves over 30 complete games.`);
