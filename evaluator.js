// Evaluate a sentence simultaneously in all 65,536 models using bitsets.
(function(){
  'use strict';
  const M=Models;
  const yes=M.allModels(),no=M.emptyModels();
  function evaluate(tree){
    const env=Object.create(null);
    const term=t=>t.constant!==undefined?t.constant:env[t.variable];
    function visit(n){
      switch(n.op){
        case 'X':return M.atoms[4*term(n.left)+term(n.right)];
        case '=':return term(n.left)===term(n.right)?yes:no;
        case '≠':return term(n.left)!==term(n.right)?yes:no;
        case '¬':{const a=visit(n.child),r=M.emptyModels();for(let i=0;i<M.WORDS;i++)r[i]=~a[i];return r;}
        case '∀':case '∃':{
          const r=n.op==='∀'?M.allModels():M.emptyModels();
          for(let v=0;v<4;v++){
            env[n.v]=v;const a=visit(n.child);
            for(let i=0;i<M.WORDS;i++)r[i]=n.op==='∀'?r[i]&a[i]:r[i]|a[i];
          }
          delete env[n.v];return r;
        }
        default:{const a=visit(n.left),b=visit(n.right),r=M.emptyModels();for(let i=0;i<M.WORDS;i++){
          switch(n.op){case '∧':r[i]=a[i]&b[i];break;case '∨':r[i]=a[i]|b[i];break;case '⇒':r[i]=~a[i]|b[i];break;case '⇔':r[i]=~(a[i]^b[i]);break;default:throw Error('Invalid operator');}
        }return r;}
      }
    }
    return visit(tree);
  }
  globalThis.Evaluator={evaluate};
})();
