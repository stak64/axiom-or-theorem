// Run with Node.js: node tests.js. Not needed to play the game.
'use strict';
const assert=require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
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

const symmetry = '∀x,y (X(x,y) ⇒ X(y,x))';
for (const [variation, canonical] of [
  ['∀x,y X(x,y) ⇒ X(y,x)', symmetry],
  ['∀x y X(x,y) ⇒ X(y,x)', symmetry],
  ['∀x∀y X(x,y) ⇒ X(y,x)', symmetry],
  ['∀x y: X(x y) → X(y x)', symmetry],
  ['\t∀ x , y :\n X ( x , y ) → X ( y x )\t', symmetry],
  ['∀x ∃y X(x y) → X(y x)', '∀x (∃y (X(x,y) ⇒ X(y,x)))'],
  ['∀x: X(x,x)', '∀x X(x,x)'],
  ['∀x. X(x,x)', '∀x X(x,x)'],
  ['∀x y x = y', '∀x,y (x = y)'],
  ['∀x x ≠ a', '∀x (x ≠ a)'],
  ['X(a, b)', 'X(a,b)'],
  ['X(a b)', 'X(a,b)'],
  ['X(a b) ↔ X(b a)', 'X(a,b) ⇔ X(b,a)'],
  ['(∀x X(x,a) → X(a,x)) ∨ X(b,b)', '(∀x (X(x,a) ⇒ X(a,x))) ∨ X(b,b)'],
  ['∀x X(x,x) ∧ (∀y X(y,a) → X(a,y))', '(∀x (X(x,x))) ∧ (∀y (X(y,a) ⇒ X(a,y)))'],
  ['∀x X(x,x) ⇒ X(a,a)', '(∀x (X(x,x))) ⇒ X(a,a)'],
  ['∀x (X(x,x)) ⇒ X(a,a)', '(∀x (X(x,x))) ⇒ X(a,a)'],
]) {
  assert.deepEqual(P.parse(variation), P.parse(canonical), variation);
  assert.deepEqual(truth(variation), truth(canonical), variation);
}
assert.notDeepEqual(truth('∀x X(x,x) ⇒ X(a,a)'), truth('∀x (X(x,x) ⇒ X(a,a))'));
for (const statement of [
  '∀x (X(x,a)) ⇒ X(a,x)', '(∀x X(x,a)) ⇒ X(a,x)', '(∀x X(x,a) ⇒ X(a,x)) ∧ X(x,a)',
  '∀x X(x,a) ⇒ X(a,y)', '∀x y = x', '∀x x X(x,x)', '∀x a X(x,a)', '∀x:: X(x,x)', '∀x, X(x,x)',
  '∀x y', 'X(ab)', 'X(a,b c)', 'X(a,,b)', 'Y(a b)', 'X(a X(b c))',
]) assert.throws(() => P.parse(statement), undefined, statement);
assert.throws(() => P.parse('∀x y z u v w t: X(x,t)'), /six quantified variables/);
assert.throws(() => P.parse('∀x y z u v w: (' + Array(8).fill('X(x y)').join(' ∧ ') + ')'), /too expensive/);
assert.throws(() => P.parse('X(a b)' + ' '.repeat(500)), /500 characters/);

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
for(const c of Bot.candidates){const ast=P.parse(c.text);assert.deepEqual(E.evaluate(ast),c.truth,c.text);for(let i=0;i<200;i++){const m=Math.floor(rand()*65536);assert.equal(Boolean(c.truth[m>>>5]&(1<<(m&31))),scalar(ast,m));comparisons++;}}
let models=M.allModels();
const r1=M.classify(models,truth('X(a,b)'));assert.equal(r1.kind,'independent');models=r1.yes;
assert.equal(M.classify(models,truth('X(a,b)')).kind,'theorem');assert.equal(M.classify(models,truth('¬X(a,b)')).kind,'contradiction');

const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const gameScript = new vm.Script(fs.readFileSync(__dirname + '/game.js', 'utf8'));

function playAxioms(axioms, bot) {
  function element(tag) {
    return {
      tag, children: [], listeners: {},
      addEventListener(type, listener) { this.listeners[type] = listener; },
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
      after(node) { this.nextElementSibling = node; },
      querySelectorAll() { return []; },
      setAttribute() {},
      scrollIntoView() {},
      focus() {},
    };
  }

  const nodes = new Map(Array.from(html.matchAll(/\bid="([^"]+)"/g), ([, id]) => [id, element()]));
  const get = id => nodes.get(id);
  let timer;
  const botMoves = axioms.filter((_, index) => index % 2 === 1);
  gameScript.runInNewContext({
    Models: M, LogicParser: P, Evaluator: E,
    Bot: bot ?? { choose(models) {
      const tree = P.parse(botMoves.shift());
      const truth = E.evaluate(tree);
      assert.equal(M.classify(models, truth).kind, 'independent');
      return { text: P.format(tree), truth };
    } },
    document: { getElementById: get, createElement: element, createElementNS: (_, tag) => element(tag) },
    setTimeout(callback) { timer = callback; },
    clearTimeout() { timer = undefined; },
  });

  const contradiction = get('feedback').nextElementSibling;
  const theorem = get('winner').nextElementSibling;
  function submit(statement) {
    get('formula').value = statement;
    get('move-form').listeners.submit({ preventDefault() {} });
    const botTurn = timer;
    timer = undefined;
    botTurn?.();
  }

  axioms.filter((_, index) => index % 2 === 0).forEach(submit);
  return { submit, get, contradiction, theorem };
}

function checkPremises(axioms, statement, kind, expected) {
  const axiomTruths = axioms.map(truth);
  const axiomSnapshots = axiomTruths.map(bitset => bitset.slice());
  const statementTruth = truth(statement);
  const statementSnapshot = statementTruth.slice();
  const modelsFor = indices => indices.reduce((possible, index) => M.intersect(possible, axiomTruths[index]), M.allModels());
  const activeModels = modelsFor(axioms.map((_, index) => index));
  assert.equal(M.classify(activeModels, statementTruth).kind, kind);
  const game = playAxioms(axioms);
  game.submit(statement);
  const [heading, reason, list] = game[kind].children;
  assert.equal(heading.textContent, `Why is this a ${kind}?`);
  const indices = list ? list.children.map(item => Number(item.children[0].match(/^Axiom (\d+): /)[1]) - 1) : [];
  if (!list) assert.match(reason.textContent, /starting conditions alone/);
  assert.deepEqual(indices, expected);
  assert.equal(M.classify(modelsFor(indices), statementTruth).kind, kind);
  for (const index of indices) {
    const reduced = modelsFor(indices.filter(other => other !== index));
    assert.equal(M.classify(reduced, statementTruth).kind, 'independent');
  }
  assert.deepEqual(axiomTruths, axiomSnapshots);
  assert.deepEqual(statementTruth, statementSnapshot);
}

checkPremises([], 'a ≠ b', 'theorem', []);
checkPremises([], 'a = b', 'contradiction', []);
checkPremises(['X(a,b)', 'X(c,d)'], 'a ≠ b', 'theorem', []);
checkPremises(['X(a,b)', 'X(c,d)'], 'a = b', 'contradiction', []);
checkPremises(['X(a,b)', 'X(c,d)'], '∃x X(a,x)', 'theorem', [0]);
checkPremises(['X(a,b)', '∃x X(x,x)'], '∀x ¬X(x,x)', 'contradiction', [1]);

const axioms = ['X(a,b) ∨ X(b,c)', 'X(c,d)', 'X(a,b)', 'X(a,b) ⇒ X(b,c)'];
checkPremises(axioms, 'X(a,b) ∧ X(b,c)', 'theorem', [2, 3]);
checkPremises(axioms, '¬(X(a,b) ∧ X(b,c))', 'contradiction', [2, 3]);

// This order leaves two necessary premises even though the first axiom suffices on its own.
checkPremises(['X(b,c)', 'X(a,b) ⇔ X(b,c)', 'X(a,b) ∧ X(c,d)', 'X(d,a)'], 'X(b,c)', 'theorem', [1, 2]);

const retries = playAxioms(['X(a,b)', 'X(c,d)']);
retries.submit('¬X(a,b)');
assert.match(retries.contradiction.children[2].children[0].children[0], /^Axiom 1:/);
retries.submit('¬X(c,d)');
assert.match(retries.contradiction.children[2].children[0].children[0], /^Axiom 2:/);
assert.equal(retries.get('formula').value, '¬X(c,d)');
assert.equal(retries.get('turn').textContent, 'Your turn');
assert.equal(retries.get('history').children.length, 2);
retries.submit('X(asd,a)');
assert.equal(retries.contradiction.children.length, 0);

const preferredMoves = ['∀x ¬X(x,x)', symmetry].map(text => P.format(P.parse(text)));
const openingModels = M.allModels();
assert.equal(Bot.choose(openingModels, () => 0).text, preferredMoves[0]);
assert.equal(Bot.choose(openingModels, () => 0.999).text, preferredMoves[0]);
for (const [premise, expected] of [
  [preferredMoves[0], preferredMoves[1]],
  [preferredMoves[1], preferredMoves[0]],
  ['X(a,a)', preferredMoves[1]],
  ['X(a,b) ∧ ¬X(b,a)', preferredMoves[0]],
]) {
  assert.equal(Bot.choose(truth(premise), () => 0.999).text, expected);
}

const openingGame = playAxioms(['X(a,b)'], Bot);
assert.equal(openingGame.get('history').children[1].children[1].textContent, preferredMoves[0]);
openingGame.submit('X(a,a)');
assert.equal(openingGame.get('history').children.length, 2);
openingGame.submit('X(b,c)');
assert.equal(openingGame.get('history').children[3].children[1].textContent, preferredMoves[1]);
openingGame.submit('X(c,b)');
assert.equal(openingGame.get('winner').textContent, 'The bot wins.');

const regularModels = M.intersect(...preferredMoves.map(truth));
const regularMoves = Array.from({ length: 100 }, (_, i) =>
  Bot.choose(regularModels, () => (i + 0.5) / 100).text
);
const reciprocalDisjunctions = regularMoves.filter(text => /^\(X\(.* ∨ X\(/.test(text));
const directConnections = regularMoves.filter(text => /^X\([a-d],[a-d]\)$/.test(text));
assert.ok(reciprocalDisjunctions.length > 0);
assert.ok(directConnections.length > reciprocalDisjunctions.length);

let moves=0;
for(let trial=0;trial<30;trial++){
 let m=M.allModels();let turns=0;
 while (M.count(m) > 1) {
   const move = Bot.choose(m, rand);
   assert.ok(move);
   const result = M.classify(m, move.truth);
   assert.equal(result.kind, 'independent');
   if (!preferredMoves.includes(move.text)) assert.ok(result.y >= result.n);
   m = result.yes;
   turns++;
   moves++;
   assert.ok(turns < 1000);
 }
 assert.equal(Bot.choose(m,rand),null);
}
console.log(`PASS: 65,536 models; logical counts; syntax rejection; ${comparisons} scalar comparisons; ${moves} bot moves over 30 complete games.`);
