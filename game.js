
(function(){
  'use strict';
  const $=id=>document.getElementById(id),M=Models;
  const state={models:M.allModels(),axioms:[],history:[],turn:'You',over:false,winner:null,reason:'',view:0,remaining:[],timer:null};
  const form = $('move-form');
  const input=$('formula');
  function element(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}

  const contradictionExplanation = element('div');
  contradictionExplanation.id = 'contradiction-explanation';
  contradictionExplanation.setAttribute('aria-live', 'polite');
  $('feedback').after(contradictionExplanation);

  const theoremExplanation = element('div');
  theoremExplanation.id = 'theorem-explanation';
  $('winner').after(theoremExplanation);

  function translate(tree){
    const term=t=>t.constant!==undefined?LogicParser.points[t.constant]:t.variable;

    function atom(n,negated=false){
      const a=term(n.left),b=term(n.right);
      const subject=n.left.constant!==undefined?'point '+a:a;

      if(n.op==='X')return `${subject} is ${negated?'not ':''}connected to ${a===b?'itself':b}`;

      const unequal=(n.op==='≠')!==negated;
      return `${subject} ${unequal?'is different from':'is equal to'} ${b}`;
    }

    function phrase(n,nested=false){
      let text;

      switch(n.op){
        case 'X':
        case '=':
        case '≠':
          return atom(n);

        case '¬':
          if(['X','=','≠'].includes(n.child.op))return atom(n.child,true);
          return `it is not true that (${phrase(n.child)})`;

        case '∀':
        case '∃':{
          const names=[n.v],op=n.op;
          let body=n.child;

          while(body.op===op){
            names.push(body.v);
            body=body.child;
          }

          const list=names.length===1
            ?names[0]
            :names.slice(0,-1).join(', ')+' and '+names[names.length-1];

          const prefix=op==='∀'
            ?(names.length===1?'for every point ':'for all points ')
            :(names.length===1?'there exists a point ':'there exist points ');

          text=prefix+list+(op==='∀'?', ':' such that ')+phrase(body);
          break;
        }

        case '∧':
          text=`${phrase(n.left,true)} and ${phrase(n.right,true)}`;
          break;

        case '∨':
          text=`${phrase(n.left,true)} or ${phrase(n.right,true)} (or both)`;
          break;

        case '⇒':
          text=`if ${phrase(n.left,true)}, then ${phrase(n.right,true)}`;
          break;

        case '⇔':
          text=`${phrase(n.left,true)} if and only if ${phrase(n.right,true)}`;
          break;

        default:
          throw Error('Unknown logical operation: '+n.op);
      }

      return nested?'('+text+')':text;
    }

    const text=phrase(tree);
    return text[0].toUpperCase()+text.slice(1)+'.';
  }

  function feedback(text,kind){$('feedback').textContent=text;$('feedback').className=kind||'';}
  function setTurn(turn){state.turn=turn;$('turn').textContent=state.over?'Game over':turn==='You'?'Your turn':'Bot thinking…';const locked=state.over||turn!=='You';for(const e of form.querySelectorAll('button,textarea'))e.disabled=locked;}

  function addHistory(player,text,kind,english){
    state.history.push({player,text,kind,english});
    const li=element('li');
    li.append(
      element('span',player+': ','entry-meta'),
      element('span',text,'formula'),
      element('span',' — '+english,'entry-meta'),
      element('span',' — '+kind,kind)
    );
    $('history').append(li);
  }

  function minimalPremiseIndices(axioms, statementTruth, kind) {
    const premises = axioms.map((_, index) => index);
    for (let position = 0; position < premises.length;) {
      const remaining = premises.filter((_, index) => index !== position);
      const models = remaining.reduce((possible, index) => M.intersect(possible, axioms[index].truth), M.allModels());
      if (M.classify(models, statementTruth).kind === kind) {
        premises.splice(position, 1);
      } else {
        // Dropping more premises can only add models, so this premise will stay necessary.
        position++;
      }
    }
    return premises;
  }

  function showExplanation(container, truth, kind) {
    const premises = minimalPremiseIndices(state.axioms, truth, kind);
    const isTheorem = kind === 'theorem';
    const heading = element('h3', `Why is this a ${kind}?`);

    if (premises.length === 0) {
      const reason = isTheorem
        ? 'Your statement is true in every possible structure allowed by the starting conditions alone.'
        : 'Your statement is false in every possible structure allowed by the starting conditions alone.';
      container.replaceChildren(heading, element('p', reason));
      return;
    }

    const list = element('ul');
    for (const index of premises) {
      const { text, english } = state.axioms[index];
      const item = element('li');
      item.append(`Axiom ${index + 1}: `, element('span', text, 'formula'), ` — ${english}`);
      list.append(item);
    }
    const introduction = isTheorem
      ? 'Your statement follows from the following axioms:'
      : 'Your statement is inconsistent with the following axioms:';
    const conclusion = isTheorem
      ? 'Every possible structure satisfying these axioms also satisfies your statement.'
      : 'No possible structure satisfies these axioms and your statement simultaneously.';
    container.replaceChildren(heading, element('p', introduction), list, element('p', conclusion));
  }

  function apply(player,text,truth,tree){
    const r=M.classify(state.models,truth);
    if (r.kind === 'contradiction') {
      feedback(player + ': contradiction. Try again.', 'contradiction');
      if (player === 'You') {
        showExplanation(contradictionExplanation, truth, r.kind);
        input.focus();
      }
      return;
    }

    const english=translate(tree);
    addHistory(player,text,r.kind,english);
    if (player === 'You') input.value = '';

    if (r.kind === 'theorem') {
      if (player === 'You') showExplanation(theoremExplanation, truth, r.kind);
      finish(player==='You'?'Bot':'You',player+' submitted a theorem.');
      return;
    }

    state.models=r.yes;
    state.axioms.push({ text, truth, english });

    const li=element('li');
    li.append(
      element('span',text,'formula'),
      element('span',' — '+english,'entry-meta'),
      element('span',' — '+player,'entry-meta')
    );
    $('axioms').append(li);
    $('empty').hidden=true;

    if(r.y===1){finish(player,player+' completed the axiomatic system.');return;}
    feedback(player+' introduced an independent axiom.','independent');
    if(player==='You'){setTurn('Bot');state.timer=setTimeout(botTurn,350);}else{setTurn('You');input.focus();}
  }

  function botTurn(){
    if(state.over||state.turn!=='Bot')return;
    const move=Bot.choose(state.models);
    if(!move){finish('You','The bot has no independent move.');return;}
    apply('Bot',move.text,move.truth,LogicParser.parse(move.text));
  }

  input.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    if (!event.repeat) form.requestSubmit();
  });

  form.addEventListener('submit',e=>{
    e.preventDefault();if(state.over||state.turn!=='You')return;
    contradictionExplanation.replaceChildren();
    try{
      const tree=LogicParser.parse(input.value);
      const text=LogicParser.format(tree);
      const truth=Evaluator.evaluate(tree);
      apply('You',text,truth,tree);
    }catch(err){feedback(err.message,'invalid');}
  });

  function insert(s){const start=input.selectionStart,end=input.selectionEnd;input.setRangeText(s,start,end,'end');input.focus();}
  for (const symbol of ['∀','∃','¬','∧','∨','⇒','⇔','=','≠','X','(',')',',','a','b','c','d','x','y','z','w',' ']) {
    const isSpace = symbol === ' ';
    const button = element('button', isSpace ? 'space' : symbol, isSpace ? 'space-key' : undefined);
    button.type = 'button';
    button.addEventListener('click', () => insert(symbol));
    $('keyboard').append(button);
  }

  $('clear').addEventListener('click',()=>{input.value='';input.focus();});
  $('backspace').addEventListener('click',()=>{const start=input.selectionStart,end=input.selectionEnd;if(start!==end)input.setRangeText('',start,end,'end');else if(start>0)input.setRangeText('',start-1,start,'end');input.focus();});

  function matrix(mask){const table=element('table',undefined,'matrix');const head=element('tr');head.append(element('th','X'));for(const p of LogicParser.points)head.append(element('th',p));table.append(head);for(let i=0;i<4;i++){const row=element('tr');row.append(element('th',LogicParser.points[i]));for(let j=0;j<4;j++){const on=Boolean(mask&(1<<(4*i+j)));row.append(element('td',on?'1':'0',on?'on':''));}table.append(row);}return table;}

  function graph(mask){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 300 230');svg.setAttribute('class','graph');svg.setAttribute('role','img');svg.setAttribute('aria-label','Directed graph of the selected model');
    const add=(parent,tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e;};
    const id='arrow-'+(++graph.serial);const defs=add(svg,'defs',{});const mark=add(defs,'marker',{id,markerWidth:7,markerHeight:7,refX:6,refY:3,orient:'auto'});add(mark,'path',{d:'M0 0 L6 3 L0 6 Z',fill:'#333'});
    const p=[[75,60],[225,60],[225,170],[75,170]];
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)if(mask&(1<<(4*i+j))){
      const [x,y]=p[i],[u,v]=p[j];let d;
      if(i===j){const sign=i===0||i===3?-1:1;d=`M ${x+sign*11} ${y-10} C ${x+sign*48} ${y-43}, ${x+sign*48} ${y+43}, ${x+sign*11} ${y+10}`;}
      else{const dx=u-x,dy=v-y,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;const curve=(mask&(1<<(4*j+i)))?22:0;d=`M ${x+ux*17} ${y+uy*17} Q ${(x+u)/2-uy*curve} ${(y+v)/2+ux*curve} ${u-ux*19} ${v-uy*19}`;}
      add(svg,'path',{d,fill:'none',stroke:'#333','stroke-width':1.5,'marker-end':`url(#${id})`});
    }
    p.forEach(([x,y],i)=>{add(svg,'circle',{cx:x,cy:y,r:16,fill:'#fff',stroke:'#333','stroke-width':1.5});const label=add(svg,'text',{x,y:y+5,'text-anchor':'middle','font-size':16,fill:'#181818'});label.textContent=LogicParser.points[i];});return svg;
  }

  graph.serial=0;
  function showModel(){const n=state.remaining.length;$('model-index').textContent=`${state.view+1} / ${n.toLocaleString()}`;$('model-view').replaceChildren(graph(state.remaining[state.view]),matrix(state.remaining[state.view]));$('prev-model').disabled=state.view===0;$('next-model').disabled=state.view===n-1;}
  $('prev-model').addEventListener('click',()=>{if(state.view>0){state.view--;showModel();}});
  $('next-model').addEventListener('click',()=>{if(state.view+1<state.remaining.length){state.view++;showModel();}});

  function finish(winner,reason){
    state.over=true;state.winner=winner;state.reason=reason;clearTimeout(state.timer);setTurn(state.turn);
    const play = $('play');
    play.after($('feedback'));
    play.hidden = true;
    feedback(reason,winner==='You'?'independent':'theorem');
    $('winner').textContent=winner==='You'?'You win!':'The bot wins.';state.remaining=M.enumerate(state.models);state.view=0;
    showModel();$('results').hidden=false;$('results').scrollIntoView({behavior:'smooth'});
  }

  $('download').addEventListener('click',()=>{
    const lines = [
      'AXIOM OR THEOREM?',
      'Domain: exactly four distinct points a,b,c,d.',
      'X: unrestricted binary relation.',
      '',
      state.reason,
      `Winner: ${state.winner}`,
      '',
      'MOVE HISTORY',
      ...state.history.map(({ player, text, kind, english }, index) => `${index + 1}. ${player}: ${text} — ${english} — ${kind}`),
      '',
      state.winner === 'You' ? 'Player wins.' : 'Player loses.',
    ];
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
    const link = element('a');
    link.href = url;
    link.download = 'axiom-or-theorem-transcript.txt';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $('restart').addEventListener('click',()=>location.reload());
  setTurn('You');
})();
