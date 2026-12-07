// Convert a first-order sentence into a syntax tree.
(function () {
  'use strict';
  const points = ['a', 'b', 'c', 'd'];
  const aliases = {forall:'∀', exists:'∃', not:'¬', and:'∧', or:'∨', implies:'⇒', iff:'⇔'};
  const variableName = /^[a-z][a-z0-9_]*$/;
  function parse(source) {
    if (source.length > 500) throw Error('Use at most 500 characters per statement.');
    const tokens = [];
    let i = 0;
    while (i < source.length) {
      if (/\s/.test(source[i])) { i++; continue; }
      const m = source.slice(i).match(/^(<->|<=>|->|=>|!=|==|&&|\|\||[A-Za-z][A-Za-z0-9_]*|[∀∃¬∧∨⇒⇔→↔≠=(),.:!~&|])/);
      if (!m) throw Error('Unrecognized symbol at character ' + (i+1) + ': ' + source[i]);
      const t = m[0];
      tokens.push((Object.hasOwn(aliases,t)?aliases[t]:undefined) || ({'->':'⇒','=>':'⇒','→':'⇒','<->':'⇔','<=>':'⇔','↔':'⇔','!=':'≠','==':'=','!':'¬','~':'¬','&&':'∧','&':'∧','||':'∨','|':'∨'})[t] || t);
      i += t.length;
    }
    if(!tokens.length) throw Error('Enter a statement first.');
    const tree = parseWithScopes(tokens);
    function cost(n){
      if(n.op==='∀'||n.op==='∃')return 1+4*cost(n.child);
      if(n.op==='¬')return 1+cost(n.child);
      if(['∧','∨','⇒','⇔'].includes(n.op))return 1+cost(n.left)+cost(n.right);
      return 1;
    }
    if(cost(tree)>25000)throw Error('Statement is too expensive to evaluate. Simplify its quantifiers or connectives.');
    return tree;
  }

  function parseWithScopes(tokens) {
    const attempts = [new Set()];
    const tried = new Set(['']);
    let firstError, tree, widenedCount;
    for (const widened of attempts) {
      if (tree && widened.size > widenedCount) break;
      let candidate;
      try {
        candidate = parseTree(tokens, widened);
      } catch (error) {
        firstError ??= error;
        // Retry only scopes that could bind the missing variable, fewest extensions first.
        for (const position of error.scopeCandidates ?? []) {
          if (widened.has(position)) continue;
          const next = new Set(widened).add(position);
          const key = [...next].sort().join(',');
          if (tried.has(key)) continue;
          tried.add(key);
          attempts.push(next);
        }
        continue;
      }
      if (widened.size === 0) return candidate;
      if (tree && format(tree) !== format(candidate)) throw Error('Ambiguous quantifier scope. Use parentheses.');
      tree = candidate;
      widenedCount = widened.size;
    }
    if (!tree) throw firstError;
    return tree;
  }

  function parseTree(tokens, widened) {
    const extendableScopes = [];
    let pos=0, quantifiers=0;
    const peek=()=>tokens[pos];
    const take=()=>tokens[pos++];
    const expect=t=>{if(peek()!==t) throw Error('Expected '+t+', found '+(peek()||'end of statement')+'.'); pos++;};
    function term(bound) {
      const t=take();
      if(points.includes(t)) return {constant:points.indexOf(t)};
      if(bound.includes(t)) return {variable:t};
      const error = Error('Unknown or unquantified variable: '+(t||'end of statement')+'.');
      error.scopeCandidates = extendableScopes.filter(scope => scope.names.includes(t)).map(scope => scope.position);
      throw error;
    }
    function unary(bound) {
      const t=peek();
      if(t==='¬'){take();return {op:'¬',child:unary(bound)};}
      if(t==='∀'||t==='∃') {
        const position = pos;
        const binders = [];
        const names = [];
        do {
          const op = take();
          do {
            const v=take();
            if(!variableName.test(v||'')||points.includes(v)||bound.includes(v)||names.includes(v)) throw Error('Use a fresh variable such as x, y, z or w; a, b, c, d are constants.');
            names.push(v);
            binders.push({ op, v });
            if(++quantifiers>6) throw Error('Use at most six quantified variables per statement.');
            if (peek() === ',') take();
            // An identifier followed by equality starts the body, as in ∀x x = x.
            else if (!variableName.test(peek() || '') || tokens[pos+1] === '=' || tokens[pos+1] === '≠') break;
          } while (true);
          if (peek() === '.' || peek() === ':') take();
        } while (peek() === '∀' || peek() === '∃');

        const unparenthesized = peek() !== '(';
        if (unparenthesized) extendableScopes.push({ position, names });
        const scope = bound.concat(names);
        let body = unparenthesized && widened.has(position) ? equiv(scope) : unary(scope);
        for(let j=binders.length-1;j>=0;j--) body={...binders[j],child:body};
        return body;
      }
      if (t === '(') {
        take();
        const outerScopes = extendableScopes.length;
        const node = equiv(bound);
        expect(')');
        extendableScopes.length = outerScopes;
        return node;
      }
      if(t==='X'){take();expect('(');const left=term(bound);if(peek()===',')take();const right=term(bound);expect(')');return {op:'X',left,right};}
      const left=term(bound);const op=take();
      if(op!=='='&&op!=='≠') throw Error('Expected = or ≠ after a point or variable.');
      return {op,left,right:term(bound)};
    }
    function and(bound){let n=unary(bound);while(peek()==='∧'){take();n={op:'∧',left:n,right:unary(bound)};}return n;}
    function or(bound){let n=and(bound);while(peek()==='∨'){take();n={op:'∨',left:n,right:and(bound)};}return n;}
    function implies(bound){const n=or(bound);if(peek()==='⇒'){take();return {op:'⇒',left:n,right:implies(bound)};}return n;}
    function equiv(bound){let n=implies(bound);while(peek()==='⇔'){take();n={op:'⇔',left:n,right:implies(bound)};}return n;}
    const tree=equiv([]);
    if(pos!==tokens.length) throw Error('Unexpected symbol: '+peek()+'.');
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
