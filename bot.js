(function () {
  'use strict';
  const { points, parse, format } = LogicParser;

  function candidate(text, weight = 1) {
    const tree = parse(text);
    return { text: format(tree), truth: Evaluator.evaluate(tree), weight };
  }

  const preferred = [
    '∀x ¬X(x,x)',
    '∀x,y (X(x,y) ⇒ X(y,x))',
  ].map(text => candidate(text));

  const general = [
    '∀x X(x,x)', '∃x X(x,x)', '∃x ¬X(x,x)',
    '∀x,y (X(x,y) ⇒ ¬X(y,x))',
    '∀x,y ((X(x,y) ∧ X(y,x)) ⇒ x=y)',
    '∀x,y,z ((X(x,y) ∧ X(y,z)) ⇒ X(x,z))',
    '∀x ∃y X(x,y)', '∀x ∃y X(y,x)', '∃x ∀y X(x,y)', '∃x ∀y X(y,x)',
    '∃x ∀y ¬X(x,y)', '∃x ∀y ¬X(y,x)', '∀x ∃y (x≠y ∧ X(x,y))',
    '∃x,y (x≠y ∧ X(x,y))', '∃x,y (x≠y ∧ ¬X(x,y))',
    '∀x,y (x≠y ⇒ (X(x,y) ∨ X(y,x)))',
    '∃x,y (x≠y ∧ X(x,y) ∧ X(y,x))',
    '∃x,y,z (x≠y ∧ y≠z ∧ x≠z ∧ X(x,y) ∧ X(y,z) ∧ X(z,x))',
    '∀x,y,z ((X(x,y) ∧ X(x,z)) ⇒ y=z)',
    '∀x,y,z ((X(y,x) ∧ X(z,x)) ⇒ y=z)',
  ];
  const atoms = [];
  const pairs = [];

  for (const [i, p] of points.entries()) {
    general.push(
      `∀x X(${p},x)`, `∀x ¬X(${p},x)`, `∃x X(x,${p})`, `∃x X(${p},x)`,
      `∀x (X(${p},x) ⇒ X(x,${p}))`,
    );
    for (const [j, q] of points.entries()) {
      atoms.push(candidate(`X(${p},${q})`, 2));
      if (i === j) continue;
      pairs.push(`X(${p},${q}) ⇒ X(${q},${p})`);
      if (i < j) {
        pairs.push(`X(${p},${q}) ∨ X(${q},${p})`);
        general.push(`∃x (X(${p},x) ∧ X(${q},x))`);
      }
    }
  }

  const regular = [
    ...general.map(text => candidate(text, 3)),
    ...atoms,
    ...pairs.map(text => candidate(text)),
  ];

  function choose(models, rng = Math.random) {
    if (Models.count(models) <= 1) return null;

    // These axioms take priority even if they rule out more than half the models.
    const opening = preferred.find(move =>
      Models.classify(models, move.truth).kind === 'independent'
    );
    if (opening) return opening;

    const options = regular.filter(move => {
      const { kind, y, n } = Models.classify(models, move.truth);
      return kind === 'independent' && y >= n;
    });
    if (options.length) {
      let draw = rng() * options.reduce((total, move) => total + move.weight, 0);
      return options.find(move => (draw -= move.weight) < 0);
    }

    const fallback = [];
    for (const atom of atoms) {
      const { kind, y, n } = Models.classify(models, atom.truth);
      if (kind === 'independent') {
        fallback.push(y >= n ? atom : candidate('¬' + atom.text, atom.weight));
      }
    }
    if (!fallback.length) throw Error('Internal error: distinct models must disagree on an atom.');
    return fallback[Math.floor(rng() * fallback.length)];
  }

  globalThis.Bot = { choose, candidates: [...preferred, ...regular] };
})();
