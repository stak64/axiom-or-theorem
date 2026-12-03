# Axiom or Theorem?

A single-player finite first-order logic game. Exactly four distinct named points a,b,c,d; unrestricted binary relation X (including directed edges and self-loops). Open `index.html` directly in a modern browser. No dependencies, accounts, server, or installation required.

## Run locally

Open the project folder in VS Code, then double-click `index.html` in Finder/File Explorer, or use a local HTTP server (`python3 -m http.server 8000` from this folder; open http://localhost:8000). The direct file method is sufficient. For automated engine tests, install Node.js if necessary and run `node tests.js` in this folder.

## Publish

Create a public GitHub repository `axiom-or-theorem`, upload all files directly into its root, commit to `main`, open Settings > Pages, choose Deploy from a branch > main > /(root) > Save. The Pages settings show the published URL. No custom domain needed. On GitHub Free, the repository must be public.

## Examples

- `a=b`: contradiction; the four names designate distinct points.
- `a!=b`: theorem; you lose.
- `X(a,b)`: independent at the start.
- `∀x ¬X(x,x)`: no self-relations.
- `∀x,y (X(x,y) ⇒ X(y,x))`: symmetry.
- `∀x,y,z ((X(x,y) ∧ X(y,z)) ⇒ X(x,z))`: transitivity.
- `∀x ∃y (x≠y ∧ X(x,y))`: every point relates to another distinct point.
- `∀x,y ¬X(x,y)`: one unique model; you win immediately from the start.

ASCII aliases: `forall`, `exists`, `not`, `and`, `or`, `->`, `<->`, `!=`. Quantifiers apply to the next unary expression; use parentheses for compound bodies. All variables must be bound; constants a,b,c,d need no quantifier. Fresh variable names only within nested scopes. Maximum 500 characters and six quantified variables; a further evaluation-cost limit prevents pathological input. This is a supported first-order syntax subset, not unrestricted textual mathematics.

## Files

- `index.html`: UI, script loading order.
- `style.css`: appearance and responsive layout.
- `parser.js`: tokenization, syntax, scope checks, formatting.
- `models.js`: finite model bitsets and classification.
- `evaluator.js`: first-order semantics over all four-point structures.
- `bot.js`: 64 candidate statements, independent-move guarantee via atomic fallback, non-aggressive preference.
- `game.js`: turn state, event handling, graphical/matrix models, transcript.
- `tests.js`: optional Node test suite.
- `.nojekyll`: static GitHub Pages deployment marker (optional).

The bot chooses an independent library statement preserving at least half the current models, or a majority-polarity atom that splits the model set. It never submits a theorem or contradiction when an independent statement exists. The human is unrestricted within the supported formula syntax. A complete system automatically ends the game.

All statements are evaluated relative to the four-element domain axiom; this is not a prover for unrestricted first-order logic. Refreshing resets the game; transcripts are available only at game end.
