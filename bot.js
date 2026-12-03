(function(){
  'use strict';
  const library=[
    '∀x X(x,x)', '∀x ¬X(x,x)', '∃x X(x,x)', '∃x ¬X(x,x)',
    '∀x,y (X(x,y) ⇒ X(y,x))', '∀x,y (X(x,y) ⇒ ¬X(y,x))',
    '∀x,y ((X(x,y) ∧ X(y,x)) ⇒ x=y)',
    '∀x,y,z ((X(x,y) ∧ X(y,z)) ⇒ X(x,z))',
    '∀x ∃y X(x,y)', '∀x ∃y X(y,x)', '∃x ∀y X(x,y)', '∃x ∀y X(y,x)',
    '∃x ∀y ¬X(x,y)', '∃x ∀y ¬X(y,x)', '∀x ∃y (x≠y ∧ X(x,y))',
    '∀x,y (x≠y ⇒ (X(x,y) ∨ X(y,x)))',
    '∃x,y (x≠y ∧ X(x,y) ∧ X(y,x))',
    '∃x,y,z (x≠y ∧ y≠z ∧ x≠z ∧ X(x,y) ∧ X(y,z) ∧ X(z,x))',
    '∀x,y,z ((X(x,y) ∧ X(x,z)) ⇒ y=z)',
    '∀x,y,z ((X(y,x) ∧ X(z,x)) ⇒ y=z)'
  ];
  for(const p of LogicParser.points){
    library.push(`∀x X(${p},x)`,`∀x ¬X(${p},x)`,`∃x X(x,${p})`,`∃x X(${p},x)`,`∀x (X(${p},x) ⇒ X(x,${p}))`);
  }
  for(const p of LogicParser.points)for(const q of LogicParser.points)if(p!==q){
    library.push(`(X(${p},${q}) ⇒ X(${q},${p}))`,`(X(${p},${q}) ∨ X(${q},${p}))`);
  }
  const candidates=library.map(text=>{const tree=LogicParser.parse(text);return {text:LogicParser.format(tree),truth:Evaluator.evaluate(tree)};});
  function choose(models,rng=Math.random){
    const total=Models.count(models);
    if(total<=1)return null;
    const acceptable=[];
    for(const c of candidates){
      const r=Models.classify(models,c.truth);
      // Prefer interesting statements preserving at least half the models,
      // without applying that restriction to the human or the fallback.
      if(r.kind==='independent'&&r.y>=total/2&&r.y<total)acceptable.push(c);
    }
    if(acceptable.length)return acceptable[Math.floor(rng()*acceptable.length)];
    const fallback=[];
    for(let i=0;i<16;i++){
      const truth=Models.atoms[i],r=Models.classify(models,truth);
      if(r.kind!=='independent')continue;
      const atom=`X(${LogicParser.points[i>>2]},${LogicParser.points[i&3]})`;
      const text=r.y>=r.n?atom:'¬'+atom;
      fallback.push({text,truth:r.y>=r.n?truth:Evaluator.evaluate(LogicParser.parse(text))});
    }
    if(!fallback.length)throw Error('Internal error: distinct models must disagree on an atom.');
    return fallback[Math.floor(rng()*fallback.length)];
  }
  globalThis.Bot={choose,candidates};
})();
