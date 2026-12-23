# ReconcileLens — evidence-first invoice reconciliation

A browser-only prototype for accounts-payable analysts who need to reconcile an invoice against payment records when several matches look plausible. It **chooses the next evidence to request**, rather than simply presenting a ranked fuzzy match.

> **Status and authorship:** AI-assisted learning/portfolio prototype generated with ChatGPT at the user's request. Synthetic examples only. No production customers, deployed accounting integrations, empirical accuracy claims or first-person claims of independent implementation. The user should understand, verify and extend the prototype before presenting it as their own work.

## Quick start

- Open `index.html` directly in a modern browser. No account, API key, external library, server or network request is needed for the demo.
- Alternatively run `python -m http.server 8000` from this directory and open http://localhost:8000/.
- Run `node tests.js` from this directory (Node 18+; no packages).
- Select scenario **Two payments, one invoice**. Review the ranked matches and expand the evidence trail.
- Click the first clarification question. Explore what-if branches; the initial probabilities split across similar candidates, but entering the confirmed reference improves the match.
- Confirm the demo answer `SI-7883`: the model changes the leading candidate to `PAY-902`. Inspect the audit log and export your review.
- Choose **Same purchase order, split delivery**: because the three candidates share invoice/PO/branch values, the bank UTR rises to first place despite higher retrieval effort.
- Choose **Wrong amount despite matching reference** to see a hard conflict warning rather than a green acceptance.
- Change an evidence effort estimate in the queue to see the recommended next question respond to changing cost.
- Download the example JSON, edit it with your **synthetic** data, and import it. The browser validates the schema and limits the number of candidate records.

## What makes this different

Existing accounting tools already match invoices, reconcile payments, surface exceptions and sometimes request supporting documents. ReconcileLens does **not** claim to invent those capabilities or that no other system offers uncertainty-driven evidence acquisition. Its distinguishing design combination for this prototype is:

1. A transparent field-by-field score and explicit background/no-match candidate.
2. A quantitative counterfactual answer model for each missing identifier.
3. Ranking by expected uncertainty reduction *per unit of retrieval effort*, including answers that might point outside the candidate set.
4. A lightweight human review trail and a conservative hard-conflict veto.

This is a decision-support demonstration, not tax advice, ledger software, an automatic payment service or a substitute for reconciliation controls.

## Architecture

```mermaid
flowchart LR
 A[Invoice + candidate payment records] --> B[Weighted feature comparisons]
 B --> C[Softmax over scores + no-match]
 C --> D[Shannon entropy]
 D --> E[Simulate each possible evidence answer]
 E --> F[Expected information gain / effort]
 F --> G[Ranked clarification queue + what-if branches]
 G --> H{Human verifies evidence}
 H -->|Confirmed value| B
 H --> I[Review audit log / export]
```

### Matching

Each available fact contributes a signed weight: positive for agreement, negative for conflict, neutral when missing. Amount and date support tolerance bands; vendor and identifiers use a simple normalized exact match. Each candidate's score is the sum of its feature contributions.

A softmax transforms relative scores into a distribution. A no-match hypothesis with fixed baseline score zero is included. Values are **model-relative** probabilities and are not calibrated real-world likelihoods. A material contradiction in vendor, amount, currency or populated identifying reference vetoes a strong-match label irrespective of score.

### Active clarification (information gain)

For a missing field Q, consider distinct observed candidate values plus an "other" outcome. Assume a candidate with a populated field returns its matching normalized value with probability 0.98 and distributes the remaining 0.02 over alternatives. Unknown fields and the no-match hypothesis receive a uniform answer distribution. The 98% is a deliberately transparent, untrained design assumption, not observed accuracy.

Given current candidate beliefs p(c):

- H(C) = -sum p(c) log2 p(c)
- p(a | Q) = sum p(a | c,Q) p(c)
- p(c | a,Q) = p(a | c,Q) p(c) / p(a | Q)
- H_after = sum p(a | Q) H(C | a,Q)
- IG(Q) = H(C) - H_after
- Utility(Q) = IG(Q) / effort(Q)

Rank by utility; tie-break deterministically by key. The simulator shows each hypothetical answer and its predicted leading hypothesis, chance and entropy. Once the human confirms an actual value, the system recomputes the candidate feature scores. The simulator's conditional distribution and the fresh score are distinct approximate models; do not compare predicted and observed probabilities as a calibration claim.

### Reproducible checks

On the included three-record demo, `node tests.js` gives:

- initial entropy: **1.352 bits**;
- top question: invoice reference, information gain **1.237 bits**;
- after confirming `SI-7883`: `PAY-902`, score-normalized probability **99.91%**, entropy **0.011 bits**.
- second scenario: bank reference wins because cheaper candidates repeat; raising reference cost in the first scenario makes PO preferable.
- third scenario: "Conflict — review" despite high score for a conflicting amount.
- 12 deterministic tests cover softmax, probability mass, question ranking, answer transitions, cost, ambiguity, veto, no-match, unknown values and schema validation.

These are synthetic scenarios for correctness checks, not accuracy benchmarks.

## Data format

```json
{
  "title": "Synthetic example",
  "invoice": {"id":"INV-1","vendor":"Demo Supplies","amount":11800,"currency":"INR","date":"2026-12-01"},
  "candidates": [
    {"id":"PAY-1","vendor":"Demo Supplies","amount":11800,"currency":"INR","date":"2026-12-02","reference":"REF-1","po":"PO-7","bankRef":"UTR-123","branch":"Noida"}
  ]
}
```

Required invoice keys: id, vendor, amount, currency. Supported optional fields: date (YYYY-MM-DD), reference, po, bankRef and branch. Candidate IDs must be unique; at most 30 candidate records. All amounts are positive; no currency conversion or GST calculations. Imported case data is held in page memory, not uploaded or persisted by this app. Review exports contain input data, score trails and evidence log; handle responsibly.

## Repository structure

- `index.html`: semantic interface
- `styles.css`: responsive design, no external assets
- `engine.js`: explainable matching, posterior, entropy, evidence likelihoods, ranking and schema validation
- `demo.js`: three fabricated cases
- `app.js`: UI, scenario switching, JSON import/export and confirmed evidence log
- `tests.js`: deterministic Node tests
- `README.md`: assumptions, setup, reproducible check and learning path

## Interview preparation / personal contribution plan

Work through these before claiming personal experience with this project:

1. Reproduce the three demo cases and explain why the amount, reference and date have different weights.
2. Calculate entropy for a 50/50 two-candidate example by hand (1 bit). Explain why duplicate answers have almost no ability to split the candidate set.
3. Change field weights and retrieval effort. Re-run `node tests.js` and document which recommendations change.
4. Create 10 new synthetic cases, including duplicate, partial payment and mismatched currencies. Label expected answers; report failures honestly.
5. A meaningful personal extension: add independent-vendor alias detection, or an optional payment split/sum matching algorithm. Add tests that initially fail, implement the extension and compare results before/after.

Example interview description after hands-on review: "This portfolio prototype explores active clarification in invoice matching. It calculates expected information gain for candidate evidence requests, ranks them by estimated retrieval cost, and gives the analyst counterfactual previews. Its assumptions are intentionally transparent and are not calibrated. I can explain and test the scoring and where it fails."

## Limitations / next steps

- Synthetic-data validation only; no verified business usage, production throughput or precision/recall.
- Candidate generation uses provided records; actual accounts-payable integrations and one-to-many reconciliation are not implemented.
- Heuristic independent-feature scores can double-count correlated signals; no-match baseline and answer reliability require tuning against labeled records.
- Effort is a subjective unit, not an observed monetary or time cost.
- The fixed candidate answer vocabulary misses aliases and many real possibilities.
- No automatic document OCR or LLM calls; this is an explainable, probabilistic active-learning-style system rather than a generative chatbot.
- Human confirmation is essential; this does not validate records itself.

## Synthetic policy comparison

Run `node evaluation.js` to reproduce a 24-case deterministic comparison. Each invented case has three same-vendor, same-amount payments, varying partitions of repeated reference/PO/branch values, and a unique bank reference. A noiseless synthetic answer oracle always returns the known target's field; both methods stop at the same model threshold (≥90% and no critical conflict). The fixed order is reference → PO → branch → bankRef; both policies use effort 1, 3, 2 and 5 respectively.

| Policy | Correct strong candidates | Wrong strong | Unresolved | Total retrieval effort | Total questions |
|---|---:|---:|---:|---:|---:|
| Information gain / effort | 24 | 0 | 0 | 59 | 36 |
| Fixed order | 24 | 0 | 0 | 78 | 44 |

That is 19 fewer synthetic effort units (24.4%) and 8 fewer questions (18.2%) in this narrow scenario family. It does **not** measure real analyst productivity, accuracy, or field costs. The synthetic oracle is noiseless and the case set is generated from known partitions; real-world evidence could be unavailable or wrong. A larger labeled evaluation using independently collected cases, a no-match class, incorrect answers and realistic costs is required before drawing conclusions.
