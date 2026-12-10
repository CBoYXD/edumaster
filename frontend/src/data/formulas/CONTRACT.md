# Formula catalog contract (steps 1–3 and partial physics corrections)

This file is the hand-over for the next catalog stages. It describes the rules the code enforces
and what is still open. It is not a completion claim for the catalog.

## Card fields added in step 1

All are optional; the defaults are safe and checked by the validator.

| Field | Meaning |
|---|---|
| `relation` | `{ kind, connector, conditions? }`. `kind` is one of `equality`, `equivalence`, `inequality`, `implication`, `standalone`. `connector` is the LaTeX drawn between the premise (`lhs`) and the result (`rhsTokens`); `null` only for `standalone`. `conditions` is LaTeX shown with the question. |
| `dimension` | `2` or `3` for coordinate statements. Any `;`-separated coordinate list in `rhsTokens` must have that many coordinates. |
| `answerFamily` | Cards with the same value can state overlapping facts under their conditions. A family member is never a distractor for another member, whatever its text. |
| `rhsAliases` | Audited equivalent right-hand fragments, excluded from fragment distractors. Coverage is explicit and remains partial. |
| `answerScope` | Ukrainian sentence appended to prompts that select an answer, e.g. a time-domain restriction on variables. |
| `vettedWrong` | Reviewed false statements. Used only when the eligible candidate pool cannot supply enough wrong options. Never used by `find_error`, where every other option must be true. |

## Card fields added in step 2

| Field | Meaning |
|---|---|
| `sources` | Ids from `sources.json`. Every card in `math_algebra_7_9.json`, `math_geometry.json` and the grade-9 cards of `math_vectors_stereo.json` must list at least one resolvable id (`foundations.test.ts`). |

`sources.json` records each named source with a `status`: `fetched`, `partial`, `unverified` or
`derived`. The MON programs for grades 7–9 were retrieved through a content viewer after direct host requests returned HTTP 403. Selected placements were checked; a full card-by-card grade audit remains open.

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

## Step 3 coverage (advanced mathematics: grades 10–11 and NMT sections)

- Grades follow the standard program for grades 10–11 (copy read 2026-12-10). Logarithms,
  derivatives, primitives and integrals, the 3D coordinate cards and the polyhedra and bodies are
  grade 11; trig reductions, periods, functions, roots and space incidence are grade 10. The
  committed step-2 grades are in `frontend/src/engine/fixtures/formula-grades.step2.json`;
  `ledger.gradeChanges` lists all 39 changes against it, and `mathAdvanced.test.ts` requires that
  list to match.
- New topics: `alg-fn10` (grade 10: functions and roots) and `geo-space` (grade 10: incidence in
  space). `alg-log`, `alg-deriv` and `geo-stereo-poly` moved to grade 11.
- New cards: `m-trig-b13`–`b20`, `m-trig-p1`–`p2`, `m-trig-t1`–`t4`, `m-trig-a26`, `m-exp-1`–`6`,
  `m-comb-9`–`13`, `m-fn10-1`–`8`, `m-root-1`–`2`, `m-der-18`–`24`, `m-int-12`–`17`,
  `m-vec-13`–`20`, `m-str-10`–`15`, `m-sp-1`–`10`, `m-vsp-1`–`4`, `m-ext-12`. The IDs `m-vec-13`–`19`
  are the grade-9 plane siblings of the 3D cards `m-vec-1`–`4`, `m-vec-8`–`10`; `m-vec-11` is the
  circle only, and the sphere is `m-vec-20`.
- Every math card now has `sources` (`foundations.test.ts` checks the grade-9 foundations;
  `mathAdvanced.test.ts` checks every math card) and a non-empty `variables` list (`engine.test.ts`
  requires it for every card).
- `ledger.nmtMatching` maps the six NMT 2026 sections to topics.
  `ledger.referenceSheet` maps the rows of the NMT reference sheet (`nmt-ref-sheet`, the 2022 file)
  to cards; a row with no card carries a note. The right-triangle block, garbled by `pdftotext`,
  was later checked against the rendered third page of the PDF.
- `ledger.sourceCoverage` now names every math card in at least one row. The triple-angle and
  product-to-sum rows are `beyond-program` (not on the NMT sheet); the cards stay in the catalog.

## Step 3 known limits

- The grade-7–9 programs are now accessible through a content viewer. Only selected card grades have been checked against them; the complete grade audit remains open. The placement of `m-vec-12` (grade 10, no program line) remains unverified. `ledger.openCoverage` names open work.
- Thirty-eight inherited math cards that had only the unavailable program or
  derived-source markers now also cite checked references for their primary
  mathematical relations. These references do not verify Ukrainian grade placement.
- The NMT 2026 page gives six section headings only. The topic lists in `nmtMatching` are a mapping
  by this catalog, not a published subtopic list.
- The 2022 reference sheet has no fractions, percents, linear systems, inequalities, functions,
  tangents or transformations. Those sections are matched by topic, not by the sheet.
- Diagrams (space figures and sections, the frequency chart) have no card type. Their description is
  in `intuition`.
- At step 3 only four special-angle values had cards; later additions cover all 18 defined cells of the five-angle physics sheet, with its two undefined cells explained as concepts.

## Physics handoff (step 3 → physics-and-integration stage)

- The token/LaTeX mismatches on `p-dc-4`, `p-opt-2`, `p-rq-3`, `p-rq-5` and `p-ext-7`
  have been corrected. `ledger.openValidationIssues` is empty; this validator does not establish
  scientific correctness or complete coverage.
- At the step-3 handoff, none of the 78 physics cards had a `sources` field. Later source links are recorded below; `mathAdvanced.test.ts` still filters to math.
- `ledger.physicsHandoff` lists what the physics stage inherits.

## Partial physics corrections; integration remains open

At the partial-corrections checkpoint, some inherited physics records stated the relevant signs and restrictions, and the three grade
changes were recorded in `ledger.gradeChanges`. `physicsCorrections.test.ts` checks rendering and
propagation of the revised conditions and feedback. No new physics cards were added in that checkpoint. The 78 physics
cards still need individual explanatory, condition and grade audits, the missing school and NMT outcomes
still need cards or documented non-formula treatments, and the whole-catalog equivalence and
browser evidence required for integration have not been completed. The existing open physics
coverage entry remains open. Mechanical pendulums are assigned to grade 10 under the adopted audit
program; full-circuit current is in grade 11 in the standard physics program.
The latter placement is listed in the [MON standard-level physics program](https://mon.gov.ua/static-objects/mon/sites/1/zagalna%20serednya/programy-10-11-klas/2018-2019/fizika-10-11-avtorskij-kolektiv-pid-kerivnicztvom-lokteva-vm.pdf),
page 20 of the PDF. The [UCEQA 2026 physics reference sheet](https://testportal.gov.ua/wp-content/uploads/2026/01/Fizyka_dovidkovi-materialy_2026.pdf)
is now mapped in grouped rows on all four pages, with explicit open notes in `physics-sheet-coverage.json`.

## Known limits (step 2)

- Two true statements about one shape can appear as each other's distractor. The right-triangle
  facts `R = c/2` (`m-tri-11`) and `m_c = c/2` (`m-tri-30`) now share a conservative answer
  family because both hold in the same figure. This does not resolve all such cases.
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
- In find-error questions, the target's condition is shown below the prompt and each
  alternative true statement carries its own conditions, split across lines. The
  options remain single-tap; this does not prove all authored distractors correct.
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

## Ledger (`frontend/src/data/formulas/ledger.json`, schema 3)

- `fixed`: corrections made in steps 1–3, each covered by tests.
- `openValidationIssues`: validator findings not yet resolved. After step 3 only physics entries remain.
- `addedCardIds`: IDs added in steps 2–3 (`foundations.test.ts` requires the grade-9 foundations to match).
- `topicChanges`: topic grade, description and new-topic changes.
- `gradeChanges`: every grade change since the step-2 commit, with a reason (`mathAdvanced.test.ts`).
- `sourceCoverage`: checklist rows mapped to cards; statuses `covered`, `claim-removed`,
  `handed-forward`, `audited`, `beyond-program`.
- `nmtMatching`: the six NMT 2026 sections mapped to topics. `referenceSheet`: rows of the reference
  sheet mapped to cards.
- `openCoverage`: catalog work owned by later stages. Each entry names its stage.
- `physicsHandoff`: what the physics stage inherits.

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

## Physics reference sheet: first-page additions

The 2026 physics reference sheet was inspected visually on page 1. Cards
`p-kin-10`–`p-kin-18`, `p-dyn-7`–`p-dyn-8` and `p-stat-6`–`p-stat-8` add
missing relations from that page; `physicsSheet.test.ts` checks their links and
rendering. The sheet does not assign school grades, so the grades of these new
cards require verification against the adopted programs. All four pages have now been visually inspected, and 31 further sheet relations were added. Complete row mapping, inherited-card source audit and integration checks remain open. Source metadata applies to the added relations, not a claim that the
whole catalog has been audited.

The adopted MON grades 7–9 physics program places moments, work, power,
mechanical energy and efficiency in grade 8, topic 1 (PDF p. 25). The six
inherited cards `p-stat-2` and `p-cons-2`–`p-cons-6` were moved from grade 7
to grade 8 without changing their IDs. This check does not audit the grades of
the other inherited cards.

The NMT sheet's current-in-media block now has a dedicated `phy-media` topic:
`p-med-1`–`p-med-4` cover drift speed, the linear temperature dependence of
resistance, electrolysis mass and the electrochemical equivalent. The school
program also requires explanations of carriers, discharges and the p–n
junction; later explanations address these non-formula outcomes while related
experimental work remains open. The new topic is included by the existing subject preset, which
is generated from `TOPICS`.

## Additional physics relations: isoprocesses and radioactive decay

`p-mkt-16`–`p-mkt-18` distinguish the isothermal, isobaric and isochoric
ideal-gas relations for a fixed amount of gas, with positive absolute
temperatures where division by temperature occurs. `p-rq-10` and `p-rq-11`
add activity and its relation to half-life. These cards cite the checked
OpenStax explanations recorded in `sources.json`; they do not complete the
school-program and exam outcome audit. `physicsProcesses.test.ts` checks their
source links, rendering, condition propagation, and selected boundary cases.

Page 4 of the 2026 physics reference sheet also supplies `p-emw-6`–
`p-emw-7`, `p-opt-8`, and `p-rq-12`: vacuum wave speed, transformer
efficiency, wavelength ratios at an interface, and rest-energy change.

The sheet relations for elastic stress and complete-wetting capillarity,
separate heat terms, charge conservation, field work, EMF and ideal
series/parallel circuits and capacitors are represented by `p-mkt-19`–
`p-mkt-20`, `p-th-7`–`p-th-9`, `p-es-9`–`p-es-14` and `p-dc-8`–
`p-dc-13`. Conditions on source and circuit models remain part of each card.

The inherited cards whose principal relations appear on the four rendered
pages of the 2026 physics sheet now link to that sheet. This is evidence of
matching the displayed relations, not an audit of each card's explanations,
distractors, grade or full domain; those checks remain open. The sheet does not
assign grades and omits many necessary conditions. The inherited cards without
that source need another directly checked source.

The eight remaining inherited physics relations have separate scientific
source links in `sources.json`: free fall, projectiles, circular orbits,
Coulomb's law in an idealized dielectric, parallel resistance, Galilean
velocity addition, apparent weight and special relativity. Adding those links
checks the primary relations only; individual explanatory, grade, distractor
and domain audits remain open. The orbital, dielectric and Galilean cards now
state additional model conditions.

`physics-inherited-sources.json` enumerates all 78 inherited physics IDs and
their checked primary sources; 70 link to page-specific sheet groups and eight
to other checked scientific sources. This trace is not a complete independent
review of every explanation, grade, domain or distractor.

`physics-sheet-coverage.json` maps visually checked groups from all four
reference-sheet pages to existing stable IDs. Rows with an `open` note are
partial or missing and cannot be counted as covered. The mapping does not
assert a full scientific audit or grade-by-grade syllabus coverage.

Additional standalone sheet cards cover isobaric work (`p-th-10`), vector
field definition, point charge and uniform field (`p-es-15`–`p-es-17`),
series resistance (`p-dc-14`), and ideal LC energy maxima (`p-emw-8`).

Five further sourced relations cover absolute hydrostatic pressure, gravitational
acceleration, charged-particle orbit radius, reflection and absorbed dose
(`p-stat-9`, `p-dyn-9`, `p-mag-8`, `p-opt-9`, `p-rq-13`). Grade placement
and the rest of the source program audit remain open.

The inherited mechanics and thermal audit also records projection conventions
for `p-kin-1`, `p-kin-2`, `p-kin-4`, `p-kin-5`; model boundaries for the
spring, friction, hydraulic press, humidity and transformer cards; and clearer
heat, energy and Carnot-cycle explanations. These changes do not complete the
remaining inherited-card audit.

`catalogSweep.test.ts` renders all catalog LaTeX fields and sweeps three fixed
seeds through the formula task modes, checking IDs, topic links, conditions and
feedback. Its option-ID assertion is structural only; it does not prove that
other displayed choices are scientifically false or mutually exclusive.
Source-backed semantic uniqueness across the catalog remains open.

Topic grade labels now include grade-8 electrostatics and describe the optical
cards as grades 9–11, consistent with their catalog entries. These labels are
not a substitute for the still-open per-card grade audit.

The adopted grade-9 program (PDF p. 32) explicitly teaches temperature
dependence of resistance and Faraday electrolysis laws. `p-med-2`–`p-med-4`
are now grade 9 with stable IDs; the carrier-drift formula stays at grade 11
pending a separate placement check.

Search, formula sheets and flashcards now display declared conditions and
source references; unverified and partially checked sources are labeled.
Search intersects the subject and grade filters, covered by
`curriculumSearch.test.ts`. Flashcard conditions are visible before flipping.

The adopted grade-7 model program teaches momentum conservation for motion
along one line (PDF p. 22); `p-cons-11` and `p-cons-12` give that scoped
practice separately from the general vector statements. The grade-10 standard
program places uniformly accelerated motion and Newton's laws in mechanics
(PDF p. 16), while the grade-8 model program covers mechanical energy and
moments (PDF p. 25). Affected inherited grade changes are in the ledger; IDs
remain unchanged. The grade-7 and general momentum-conservation drills share
an answer family so their statements cannot distract from one another.

The current-in-media topic description provides a non-formula explanation of
charge carriers, gas discharge and the p–n junction, as requested in the
adopted grade-9 program (PDF p. 32). More detailed diagrams and exercises for
these concepts are not yet present.

The standard program also places special relativity in grade 10 (PDF p. 17).
The rest-energy, relativistic velocity and total-energy cards and the inherited
relativistic momentum/time card are aligned to that section; inherited IDs
and saved progress are retained.

`phy-measure` exposes the SI-prefix table as explanatory content rather than
pretending that a table is one formula. `p-meas-1`–`p-meas-3` provide scale
resolution, absolute error against a known true value, and relative uncertainty;
the latter two are distinct concepts. Later cards provide prefix-conversion exercises. The new topic is included in the dynamically generated physics
preset and has cards, so it is not an empty chapter.

The two NMT reference sheets' special-angle table now has all 18 defined
numeric cells as cards (`m-trig-t1`–`m-trig-t18`). The undefined tangent at
90° and cotangent at 0° are stated as concepts in the trigonometry topic
rather than represented as numeric formulas.

A further inherited-card pass states model and denominator boundaries across
mechanics, ideal-gas, circuit, magnetic, optical and quantum relations. In
particular the finite-difference self-induction expression on `p-mag-5` is now
explicitly an average, the normal-incidence Snell ratio is not claimed to be
defined, and the zero-frequency capacitive limit is distinguished from the
formula's domain. Additional auditing and source coverage remain open.

Five additional relations cover floating equilibrium (`p-stat-10`), particle
concentration (`p-mkt-21`), adiabatic and isothermal first-law cases
(`p-th-11`–`p-th-12`) and point-charge potential (`p-es-18`). Each lists its
model or sign conventions and a checked source.

`p-mkt-22` supplies the signed capillary-height relation for a general contact
angle; it shares an answer family with the fully wetting case. `p-emw-9` and
`p-emw-10` add sinusoidal average power and series-RLC resonance with their
model assumptions.

`physics-concepts.json` holds grade-tagged explanatory text for non-formula
outcomes, including carriers, discharge, the p–n junction, wave polarization,
ray optics and radiation types. The topic reference modal exposes these under
“Пояснення”; they are not included in formula drills or SRS formula counts.
This is a partial set of explanations, not a claim that every practical or
experimental outcome has been implemented.

`physics-program-coverage.json` records a partial grade-by-grade and NMT
syllabus mapping to stable formula and explanation IDs. All entries retain an
open note for unverified or missing individual outcomes, practical work and
diagrams; it is an inventory and handoff, not a full coverage claim.

Field-work and induction cards now show their vacuum, geometry, loss and
coherence assumptions in the question, as well as in the explanation.

Signed charge, point-charge energy in a uniform dielectric, an ammeter shunt
and a voltmeter's series resistance are now separate drills (`p-es-19`–
`p-es-20`, `p-dc-15`–`p-dc-16`). The dielectric and vacuum energy cards share
an answer family to guard the vacuum limit.

`p-meas-4`–`p-meas-7` add conversion practice for kilo, milli and micro
prefixes and for a squared unit. The remaining prefixes are explained in the
measurement topic. Subsequent cards `p-meas-8`–`p-meas-18` provide conversion
practice for the remaining eleven printed prefixes; `p-meas-6` is the separate
squared-unit example. This covers table entries, not the full card audit.

Answer-key normalization preserves text in mathematical subscripts: useful
and total work, or fluid and body density, are different quantities. The
buoyancy and efficiency decoys were revised for floating equilibrium and the
ideal 100% boundary respectively; those limiting cases no longer make the
specific decoys equal to the target relation.

Answer-family exclusions also cover overlapping general and special cases for
heat terms, gas laws, LC energy, relativistic energy, charge quantization and
electric work. The grouped relations need not be identical in every context;
the shared tag deliberately prevents them from appearing as distractors when
their stated assumptions overlap. This is a targeted safeguard, not a full
semantic equivalence audit.

Selected incorrect choices were also checked in limiting cases: the
resistance-temperature decoy differs at ΔT=0, the magnification decoy differs
at |f|=d, and the point-charge energy decoys violate the declared zero-energy reference
for both charge signs and zero charge.

The inherited-card review further clarifies projectile launch-angle limits,
impulse versus its conservation law, signed electrical work, heat-engine
wording and the no-net-work condition for mechanical-energy conservation.
Selected wrong choices were changed where equality of piston areas, identical
refractive indices, transformer ratios or an energy reference made them true.

Candidate selection also excludes other catalog cards with the same normalized
left-hand premise. This conservative guard reduces ambiguous alternate forms;
it does not establish catalog-wide mathematical equivalence.

The optics explanation includes a thin-lens sign diagram. It uses the catalog's
notation (d for object distance, f for signed image distance, F for signed
focal length) and labels real and virtual image positions as alternatives.

The moment, kinetic-energy, Ampère-force and heat-engine cards now state the
assumptions needed for their relations. The decay card describes an ensemble
average rather than the exact outcome for one nucleus. The nuclear explanation
adds alpha, beta-minus and gamma changes in A and Z, checked against OpenStax.

The physics proportionality questions now state fixed parameters and positive
starting values where zero would make a claimed factor change ambiguous. This
pass does not establish semantic uniqueness for all formula choices.

The NMT inventory also links explanations of measurement instruments, simple
machines, equilibrium, sound and radio communication. These descriptions do
not replace the still-open diagram, experiment and combined-problem exercises.

`physics-nmt-outcomes.json` expands the NMT inventory into grouped outcomes
from the visually inspected syllabus pages 2–16. Each group links concrete
cards or explanations, and explicit open notes identify absent practical or
conceptual work. This is still partial and does not certify card correctness.
The later explanatory pass adds dew point and engines, plasma and
semiconductors, superconductivity, magnetic materials, infrasound and
ultrasound, light pressure, atomic spectra, lasers and nuclear energy. Graph,
apparatus and experiment exercises remain open where the inventory says so.
Further explanations cover a worked momentum-conservation example for reactive
motion, crystal anisotropy, electromagnetic bands and radiation detectors.
The concept inventory also includes worked motion-graph, isothermal and nuclear
examples, lens construction, spectral analysis and a light-pressure experiment;
the linked outcome rows retain notes where interactive exercises are missing.

`p-stat-11` and `p-stat-12` add the ideal inclined plane's work and force
relations, with force direction and friction assumptions. `p-th-13` adds a
linear approximation for thermal expansion as grade-8 enrichment alongside
the model program's qualitative thermal-expansion outcome.

The math reference sheet's rendered right-triangle block confirms `m-tri-2`
and `m-tri-27`–`m-tri-29`. Their prompts now identify the sides, and the three
trigonometric decoys remain false for an isosceles right triangle as well.
The rendered math sheet's eight additional entries at 180°, 270° and 360°
are `m-trig-t19`–`m-trig-t26`; together with the previous cards, all 22
defined sin/cos/tan cells are represented, while tan 90° and tan 270° are
identified as undefined in the topic explanation.
Audited `rhsAliases` on the angle cards exclude equivalent numeric fragments,
including the sheet's 1/√3 and its rationalized √3/3 representation. Other
relations still require their own equivalence review.
For all 38 special-angle cards, a separate numerical oracle evaluates supported
integer, decimal, fraction and radical answer fragments over 50 seeds. It does
not interpret general symbolic expressions and is not a whole-catalog proof.
Circle and polygon cards now declare their radii, angle ranges and integer
side counts. Selected distractors remain distinct at zero angle, zero inner
radius and the square's 45° half-angle.

Condition rendering wraps top-level comma- and semicolon-separated LaTeX
clauses in the curriculum and session views. The underlying task condition is
unchanged; the catalog test renders every resulting clause independently.

The grade-10 standard program's harmonic-oscillation and vector-momentum
outcomes place `p-osc-5` and `p-cons-1` in grade 10; their inherited IDs are
unchanged and the moves are recorded in the ledger. The adopted grade-9 model
program covers electromagnetic waves and their speed–frequency relationship,
so `p-emw-6` is now grade 9. A grade-7 oscillation explanation sits with the
existing grade-7 period cards, making it reachable through the grade filter.
The adopted grade-8 program also teaches heat-engine efficiency: `p-th-14`
provides its general cycle formula and a worked example, distinct from the
grade-10 Carnot upper bound; the overlapping cards share an answer family.

The inherited-card pass distinguishes Coulomb's constant from permittivity,
states charge and voltage conventions for capacitance, labels average current,
and corrects the full-circuit short-circuit claim to refer to current magnitude.
These corrections do not complete the inherited-card audit.
`physics-school-outcomes.json` adds 56 grouped grade-specific outcomes with
one-based program PDF pages and links to matching cards or explanations. It is
an inventory rather than a claim that every laboratory skill or program
outcome has been audited; the parent sections retain their open notes.
All 78 inherited physics cards now have explicit checks for the symbols in
their variable rows, including units and signed quantities where applicable.
The list is checked against the base IDs; variable coverage alone does not
prove every physical condition, grade or distractor. Added mechanics, thermal,
electrical, wave and quantum cards now also identify their relation symbols and
units; this does not certify their complete domains, grades or distractors.
Magnetic flux, LC radiation and RMS heating explanations now state their
geometry or comparison assumptions. The grating, full-circuit, Carnot and
decay distractors were checked at zero-order, zero-EMF, equal-temperature
and initial-time boundaries respectively.
The authored false statements for displacement, work, magnetic force and flux
now add a nonzero quantity in the correct unit, so they cannot become true at
zero motion or at 45°. The three sparse-pool displacement alternatives use
different nonzero offsets. Other pool-generated alternatives and other cards'
boundary cases still need independent equivalence review.

The retrieved grade-9 algebra program (PDF pp. 35–36) covers classical
probability, counting rules and statistical characteristics. This supports
`m-comb-4` and `m-comb-8`; the complementary-event rule `m-comb-5` follows
from the classical definition. Placement of `m-vec-12` remains unverified.

The two exact duplicate voltage relations have deliberate instructional
contexts: `p-dc-11`/`p-dc-12` teach grade-8 circuits, while
`p-es-12`/`p-es-13` teach grade-10 capacitor connections. The respective
series and parallel pairs have shared answer families and are excluded as one
another's distractors. The exact-text duplicate check does not establish that
all semantically equivalent but differently written cards have been found.

The independent radical-value oracle also sweeps every catalog target whose
result is a supported literal number (49 at this revision) over 50 fixed
seeds. This additional numerical check does not interpret general symbolic
answers and does not close the catalog-wide equivalence audit.

The energy-of-binding and rest-energy-change cards use different physical
meanings for Δm, but their right-hand fragments Δm·c² and Δmc² are algebraic
aliases. Their curated `rhsAliases` prevent both fragments appearing in the
same terminal question; the complete statements remain separate cards.
The half-angle expression for sin α and the plain sin α fragment have curated
aliases, with the former's restricted domain retained; integer 2 and 2/1 are
also excluded as alternate fragments. The statements using these fragments
remain separate when their instructional contexts differ.

`p-dyn-12` supplies the grade-7 weight relation for an unaccelerated
horizontal support, distinct from the force of gravity on the body. Its
answer family also covers the accelerated-support case `p-ext-2`; the
`weight-weightlessness` explanation distinguishes the force on the support
from gravity during free fall. The adopted grade-7 program includes both
weight and weightlessness (PDF pp. 22–23).

`p-dyn-13` and `p-dyn-14` cover the adopted grade-7 program's explicit
collinear-force calculations, including equal opposing forces. They share an
answer family with the general vector resultant `p-dyn-7` so overlapping
relations are not offered as distractors.

The adopted grade-9 model program explicitly includes radioactive activity,
its formula and units (PDF pp. 40–41). The added activity card `p-rq-10` is
therefore placed in grade 9 and linked to that program; its stable ID is
unchanged. The separate half-life relation remains in the senior group.

`p-emw-11` adds the adopted grade-9 program's radio-location calculation:
the signal travels to the reflector and back, so the one-way range is half
the vacuum speed times the measured travel time. The card declares its
stationary-target and negligible-instrument-delay model.
