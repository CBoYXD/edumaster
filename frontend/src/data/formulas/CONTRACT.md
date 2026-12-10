# Formula catalog contract (step 1)

This file is the hand-over for the next catalog stages. It describes the rules the code enforces
and what is still open. It is not a completion claim for the catalog.

## Card fields added in step 1

All are optional; the defaults are safe and checked by the validator.

| Field | Meaning |
|---|---|
| `relation` | `{ kind, connector, conditions? }`. `kind` is one of `equality`, `equivalence`, `inequality`, `implication`, `standalone`. `connector` is the LaTeX drawn between the premise (`lhs`) and the result (`rhsTokens`); `null` only for `standalone`. `conditions` is LaTeX shown with the question. |
| `dimension` | `2` or `3` for coordinate statements. Any `;`-separated coordinate list in `rhsTokens` must have that many coordinates. |
| `answerFamily` | Cards with the same value state the same fact under their conditions. A family member is never a distractor for another member, whatever its text. |
| `answerScope` | Ukrainian sentence appended to prompts that select an answer, e.g. a time-domain restriction on variables. |
| `vettedWrong` | Reviewed false statements. Used only when the eligible candidate pool cannot supply enough wrong options. Never used by `find_error`, where every other option must be true. |

## Card fields added in step 2

| Field | Meaning |
|---|---|
| `sources` | Ids from `sources.json`. Every card in `math_algebra_7_9.json`, `math_geometry.json` and the grade-9 cards of `math_vectors_stereo.json` must list at least one resolvable id (`foundations.test.ts`). |

`sources.json` records each named source with a `status`: `fetched`, `partial`, `unverified` or
`derived`. The MON programs for grades 7–9 are `unverified` (HTTP 403 from the work host), so the
grade placement of every step-2 card is unverified too.

## Step 2 coverage (math foundations, grades 7–9 and NMT foundation items)

- New topics: `alg-num`, `alg-linear`, `alg-rat`, `alg-func`, `geo-angles`, `geo-transf`. `topics.ts`
  also drops the variance claim from `alg-comb`; grade-9 statistics cards sit under that topic.
- Corrections of existing cards: domain conditions (`relation.conditions`) on powers, roots,
  quadratic formulas, progressions and planimetry; `m-quad-10` is now the perpendicular product only;
  `m-quad-g8` is now the tangential rule only (the cyclic rule is `m-quad-g12`); `m-vec-2` states
  its three equalities. The `ledger.json` `fixed` list records each change.
- Stable IDs: step 2 adds IDs and removes none. `ledger.addedCardIds` lists the new ones.
- `ledger.sourceCoverage` maps each checklist row to its cards. Rows that belong to the senior
  sweep are `handed-forward` with a stage, not duplicated as cards.

## Known limits (step 2)

- Two true statements about one shape can appear as each other's distractor, for example
  `R = c/2` (`m-tri-11`) and `m_c = c/2` (`m-tri-30`) in a right triangle. They are different
  facts, so neither is an alias of the other, but a learner can be misled. Tag them only if they
  are the same fact under the same condition.
- Diagrams (transformations, tangents, parallel lines, the frequency chart) have no card type.
  Cards carry the description in `intuition` only.
- A relation whose kind is `standalone` draws no connector. A card that uses `standalone` must have
  a result that makes sense without a premise (the general line equation, `m-quad-17`).

## Relation inference (no `relation` field)

`inferRelation` draws `=` only when every top-level connector in `latex` is `=` (a single equation
or a chain). Any other connector, or none, yields `standalone` with no connector. The generator
therefore never draws an equals sign the card does not state. The validator reports cards without
an explicit relation whose latex has a non-`=` top-level connector (`relation-implicit`).

## Generator rules (`frontend/src/engine/taskGenerator.ts`)

- Assembly: the correct sequence is exactly `rhsTokens`. Nothing is inserted. The premise and
  connector (`premiseLatex`) are shown above the answer area; `conditionLatex` is shown below it.
- Terminal: the fragment offered is `rhsTokens` joined; the prompt shows premise plus `[ ??? ]`.
- Choice options (sapper, treasure, tower, bureau, terminal, find-error) use `pickDistractorLabels`.
  A candidate is eligible only if it is not the target, not in the target's answer family, not a
  text-key alias of the target (sums compared with terms sorted), and not a duplicate of the
  target's authored `wrongLatex`.
- Candidate order: same topic, same subject in the pool, same subject globally (these three are
  shuffled eagerly, as before this change, so seeds keep their random stream), then other subject
  (shuffled only if the earlier groups do not supply enough eligible cards). Vetted statements
  follow, only where allowed.
- Every formula-backed mode is produced by `buildFormulaTask`; `generateSessionTasks` dispatches to it.
- The question sentence is `GameTask.questionText`. Renderers read that field; it replaces the
  earlier `prompt` key, which the publication gate reads as transcript text.

## Validation (`frontend/src/engine/formulaContract.ts`)

`validateFormulaSeeds` returns issues with codes: `duplicate-id`, `empty-result`,
`relation-implicit`, `connector-not-in-latex`, `token-not-in-latex`, `dimension-mismatch`.

The test `formulaContract.test.ts` requires the catalog's issues to equal `ledger.openValidationIssues`
exactly, and requires the corrected cards to have none. A new catalog issue therefore fails the test
until it is fixed or added to the ledger with a note.

## Stable identifiers

`frontend/src/engine/fixtures/formula-ids.base.json` lists the 280 card IDs at the step-1 base commit.
SRS records are keyed by these IDs, so a test requires every base ID to stay present. Later stages
may add IDs; they must not remove or rename one.

## Ledger (`frontend/src/data/formulas/ledger.json`)

- `fixed`: corrections made in step 1, each covered by tests.
- `openValidationIssues`: validator findings not yet resolved (see the ledger file).
- `openCoverage`: catalog work owned by later stages. Each entry names its stage.

## Known limits

- Families are the authority for equivalence. The text key only catches reordered sums and
  formatting differences. A true alias with a different text and no family tag is not detected.
- Conditional truths across cards (for example a velocity card whose free-fall case equals a
  displacement card) are detected only where a family tag has been added.
- No CAS is used. Correctness of a new distractor is a review decision, recorded by tagging it or
  by adding a `vettedWrong` statement.

## Adding a card or fixing one

1. Give the card an explicit `relation` whenever its latex has any connector other than a plain `=`.
2. Tag shared facts with `answerFamily`; add `conditions` for every restriction the card needs.
3. Add `dimension` for coordinate statements.
4. Run `bun test` in `frontend/`; the validator and ledger tests show what to acknowledge.
5. Update `ledger.json` (`fixed` or `openValidationIssues`) in the same change.
