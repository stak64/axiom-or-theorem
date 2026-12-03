// Convert a first-order sentence into a syntax tree.
(function () {
  'use strict';
  const points = ['a', 'b', 'c', 'd'];
  const aliases = {forall:'∀', exists:'∃', not:'¬', and:'∧', or:'∨', implies:'⇒', iff:'⇔'};
  function parse(source) {
    if (source.length > 500) throw Error('Use at most 500 characters per statement.');
    const tokens = [];
    let i = 0;
    while (i < source.length) {
      if (/\s/.test(source[i])) { i++; continue; }
      const m = source.slice(i).match(/^(<->|<=>|->|=>|!=|==|&&|\|\||[A-Za-z][A-Za-z0-9_]*|[∀∃¬∧∨⇒⇔→↔≠=(),.!~&|])/);
      if (!m) throw Error('Unrecognized symbol at character ' + (i+1) + ': ' + source[i]);
      const t = m[0];
      tokens.push((Object.hasOwn(aliases,t)?aliases[t]:undefined) || ({'->':'⇒','=>':'⇒','→':'⇒','<->':'⇔','<=>':'⇔','↔':'⇔','!=':'≠','==':'=','!':'¬','~':'¬','&&':'∧','&':'∧','||':'∨','|':'∨'})[t] || t);
      i += t.length;
    }
    let pos=0, quantifiers=0;
    const peek=()=>tokens[pos];
    const take=()=>tokens[pos++];
    const expect=t=>{if(peek()!==t) throw Error('Expected '+t+', found '+(peek()||'end of statement')+'.'); pos++;};
    function term(bound) {
      const t=take();
      if(points.includes(t)) return {constant:points.indexOf(t)};
      if(bound.includes(t)) return {variable:t};
      throw Error('Unknown or unquantified variable: '+(t||'end of statement')+'.');
    }
    function unary(bound) {
      const t=peek();
      if(t==='¬'){take();return {op:'¬',child:unary(bound)};}
      if(t==='∀'||t==='∃') {
        take(); const names=[];
        do {
          const v=take();
          if(!/^[a-z][a-z0-9_]*$/.test(v||'')||points.includes(v)||Object.hasOwn(aliases,v)||bound.includes(v)||names.includes(v)) throw Error('Use a fresh variable such as x, y, z or w; a, b, c, d are constants.');
          names.push(v);
          if(++quantifiers>6) throw Error('Use at most six quantified variables per statement.');
          if(peek()!==',') break;
          take();
        } while(true);
        // A quantifier governs the following unary expression. Parenthesize compound bodies.
        if(peek()==='.') take();
        let body=unary(bound.concat(names));
        for(let j=names.length-1;j>=0;j--) body={op:t,v:names[j],child:body};
        return body;
      }
      if(t==='('){take();const node=equiv(bound);expect(')');return node;}
      if(t==='X'){take();expect('(');const left=term(bound);expect(',');const right=term(bound);expect(')');return {op:'X',left,right};}
      const left=term(bound);const op=take();
      if(op!=='='&&op!=='≠') throw Error('Expected = or ≠ after a point or variable.');
      return {op,left,right:term(bound)};
    }
    function and(bound){let n=unary(bound);while(peek()==='∧'){take();n={op:'∧',left:n,right:unary(bound)};}return n;}
    function or(bound){let n=and(bound);while(peek()==='∨'){take();n={op:'∨',left:n,right:and(bound)};}return n;}
    function implies(bound){const n=or(bound);if(peek()==='⇒'){take();return {op:'⇒',left:n,right:implies(bound)};}return n;}
    function equiv(bound){let n=implies(bound);while(peek()==='⇔'){take();n={op:'⇔',left:n,right:implies(bound)};}return n;}
    if(!tokens.length) throw Error('Enter a statement first.');
    const tree=equiv([]);
    if(pos!==tokens.length) throw Error('Unexpected symbol: '+peek()+'.');
    function cost(n){
      if(n.op==='∀'||n.op==='∃')return 1+4*cost(n.child);
      if(n.op==='¬')return 1+cost(n.child);
      if(['∧','∨','⇒','⇔'].includes(n.op))return 1+cost(n.left)+cost(n.right);
      return 1;
    }
    if(cost(tree)>25000)throw Error('Statement is too expensive to evaluate. Simplify its quantifiers or connectives.');
    return tree;
  }
  // Render an unambiguous version with explicit grouping.
  function format(n){
    const t=v=>v.constant!==undefined?points[v.constant]:v.variable;
    switch(n.op){
      case 'X':return `X(${t(n.left)},${t(n.right)})`;
      case '=':case '≠':return `${t(n.left)} ${n.op} ${t(n.right)}`;
      case '¬':return `¬${format(n.child)}`;
      case '∀':case '∃':return `${n.op}${n.v} (${format(n.child)})`;
      default:return `(${format(n.left)} ${n.op} ${format(n.right)})`;
    }
  }
  globalThis.LogicParser={parse,format,points};
})();
