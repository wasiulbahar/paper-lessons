# Sentence-BERT: Interactive Web Book

Lesson 20 of [Modern AI in 49 Papers](../). It teaches *Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks* (Reimers and Gurevych, EMNLP 2019) from absolute zero.

BERT judges whether two sentences mean the same only when it reads them together. Finding the most similar pair among 10,000 sentences that way takes about 50 million passes, some 65 hours. BERT's outputs for one sentence on its own, averaged or taken at [CLS], make poor sentence vectors under cosine. SBERT fine-tunes BERT as a siamese network on NLI data so that each sentence gets one vector and cosine tracks human similarity. The 65 hours become about 5 seconds.

- **Foundations.** Vectors and cosine similarity, STS benchmarks and Spearman's ρ, BERT and the cross-encoder, the cost of comparing all pairs, averaged BERT and [CLS] and why they fail, earlier sentence embeddings (GloVe averages, Skip-Thought, InferSent, USE), and natural language inference.
- **The method.** Siamese networks, MEAN / MAX / CLS pooling and the attention mask, the classification objective and its (u, v, |u − v|) features, gradients through both towers, the regression and triplet objectives, the training set-up, the optimiser as the released code runs it, inference, smart batching, and a map of the code. Every equation is unpacked term by term.
- **The toy.** Lesson 9's pre-trained toy BERT fine-tuned as a toy SBERT on a world of sentences written from known meanings, and the paper's experiments rerun on it. You can also train one live in the page.
- **The paper's results.** Tables 1–7 with their exact numbers: unsupervised STS, why plain BERT fails with cosine, the STS benchmark, argument similarity, Wikipedia sections, SentEval, the ablation and speed.
- **Discussion.** Limits, what came after, and a one-page summary.

## What's inside

- 48 chapters in 5 parts, with a cheat sheet, a glossary and sources.
- 54 interactive widgets. Among them:
  - a search box over the toy SBERT next to plain toy BERT;
  - a pooling lab with the attention mask;
  - the classification objective's features, gradients through both towers, and the triplet hinge;
  - the warm-up schedule and one AdamW step as the code runs it;
  - smart batching measured on padding;
  - which dimensions make a cosine;
  - a toy SBERT trained live in your browser;
  - the toy's Table 2, ablation, triplet task, SentEval-style probe and clustering;
  - every table of the paper redrawn, with a retrieve-then-rerank calculator.
- 105 self-check quiz questions.

## Sources

- **Paper:** Nils Reimers and Iryna Gurevych, *Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks*, EMNLP-IJCNLP 2019, pp. 3982–3992, [arXiv:1908.10084](https://arxiv.org/abs/1908.10084). Section, table and figure numbers follow the EMNLP version. The arXiv licence does not allow reuse, so no figure is copied; Figures 1 and 2 and every table are redrawn from their printed content.
- **Code:** [UKPLab/sentence-transformers](https://github.com/UKPLab/sentence-transformers/tree/5cacadb058234af54d701f072c17559abb6918ac) at v0.2.3 (commit 5cacadb, August 2019), Apache License 2.0. The book links to files and lines.

This is an independent educational companion, not an official publication of the authors.

## What is exact and what is a toy

### Exact

Every number about the paper comes from the paper and is labelled with its table or section. These are in `paper-data.js`. Derived values (differences between table entries, speed ratios) show their arithmetic.

### Toy

**Model.** Lesson 9's toy BERT (2 layers, 32 dimensions, 4 heads, 97 tokens), pre-trained there with masked-word and next-sentence prediction. `bert.js` and `toy.js` are copied unchanged from lesson 9. `sbert.js` adds pooling, the siamese network, the three objectives, the training loop (AdamW as in the code: ε 10⁻⁶, no bias correction, weight decay 0.01 except biases and LayerNorm, gradient clipping at 1, linear warm-up over 10%), the cross-encoder, Spearman, toy GloVe and a logistic-regression probe. Every new autograd operation is checked against finite differences (largest relative error below 2·10⁻⁵).

**Data.** `world.js` writes sentences from known meanings (animal facts, a person and an animal, a day), so toy similarity scores (0–5) and toy NLI labels come from fixed rules. 64,000 toy NLI pairs, 6,000 toy STS training pairs, 500 dev and 1,500 test pairs, 16,000 toy triplets.

**Runs.** Every configuration is trained with 3 seeds in node (`_work/run.js`, `_work/runall.js`, 48 runs). The baselines, toy GloVe and the probe come from `_work/evalbase.js`. Peak learning rate 4·10⁻³ for NLI (from a sweep) and 2·10⁻³ for STS and triplets.

**Toy results** (Spearman ρ × 100 on the toy STS test set, mean ± sd over 3 seeds):

| Model | Toy | Paper (base) |
|---|---|---|
| Avg. toy GloVe | 54.7 | — |
| Avg. toy BERT | 69.4 | — |
| Toy SBERT-NLI | 72.1 ± 6.4 | — |
| Toy SBERT-STS | 90.3 ± 0.3 | 84.67 |
| Toy SBERT-NLI-STS | 91.0 ± 1.1 | 85.35 |
| Toy cross-encoder (STS) | 72.9 ± 4.4 | 84.30 |
| Toy cross-encoder (NLI, then STS) | 48.6 ± 20.3 | 88.33 |

**Where the toy agrees with the paper:**
- NLI before STS adds 0.7 points (the paper: 0.68).
- In the feature ablation, (u, v) alone is poor, |u − v| is the key ingredient, and u ∗ v does not help.
- MAX pooling is clearly worse with the regression objective.
- A model trained with the triplet objective wins the section-style task.
- A classifier on frozen plain-BERT vectors works almost perfectly while cosine on the same vectors does not.

**Where it disagrees, and the book says so where the numbers appear:**
- Averaged toy BERT beats averaged toy GloVe.
- With the classification objective, MEAN pooling is well ahead of MAX and CLS.
- The toy cross-encoder is weaker than the toy SBERT. It underfits (68.5 on its own training pairs, 69.1 on test), because 2 small layers cannot learn the comparison that cosine gives a bi-encoder for free. Training it on toy NLI first made it unstable.
- Toy NLI never pairs a day sentence with an animal sentence, so the NLI-only toy SBERT does not separate the two kinds. The search widgets therefore use the NLI-then-STS model.
