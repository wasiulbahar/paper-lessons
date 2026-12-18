# HyDE: Interactive Web Book

Lesson 23 of [Modern AI in 49 Papers](../). It teaches *Precise Zero-Shot Dense Retrieval without Relevance Labels* (Gao, Ma, Lin and Callan, ACL 2023), the HyDE paper, from absolute zero.

Dense retrievers work best when trained on many labelled query–document pairs, and on a new kind of search there are none. HyDE splits the problem in two. First, an instruction-following language model (InstructGPT) writes a few *hypothetical* documents that answer the query. They may be wrong in their details. Then an unsupervised contrastive encoder (Contriever) turns those documents into vectors, and their average searches the real corpus. Neither model is trained for search. With no relevance labels, HyDE lifted Contriever from 44.5 to 61.3 nDCG@10 on TREC DL19. It also improved Contriever on every BEIR set and Mr.TyDi language the paper tried.

- **Foundations.** What a search engine does; BM25; vectors and the inner product; dense retrieval; the contrastive loss; zero-shot search; Contriever; mean pooling; temperature; language models and the chain rule; instruction following; nDCG, mAP, MRR and recall.
- **The method.** Figure 1 as a live pipeline, and why the problem factors into a writer and an encoder. Equations 1–9 term by term: generation, the expectation, averaging N samples, including the query, the similarity. Also the bottleneck argument, where the "no labels" claim stands, a map of the released code (with the paper's and the code's prompts compared word by word), and the cost.
- **The toy.** Tiny Wiki from lesson 21, with three toy query sets (questions, claims, lists), a toy Contriever and a toy instruction-tuned writer, and the paper's experiments rerun on the toy. You can train both models live in the page, check their gradients, and search freely.
- **The paper's results.** Tables 1–6 with their exact numbers (web search, low-resource BEIR with nDCG and recall, Mr.TyDi, other writers, few-shot Contriever, fine-tuned encoders), Figure 3 recomputed on the toy with t-SNE, and an overview of the gains.
- **Discussion.** Limits (bias towards what the writer knows, latency, reliance on a closed model), what came after, and a one-page summary.

## What's inside

- 49 chapters in 5 parts, with a cheat sheet, a glossary and sources.
- 54 interactive widgets. Among them:
  - HyDE running on the toy step by step, with its drafts, its vector and its ranking;
  - BM25, inner products, InfoNCE, mean pooling, temperature and the metrics, all computed live;
  - Equations 6–8 on real toy vectors, and the bottleneck shown on one query;
  - a toy Contriever and a toy writer trained live in your browser, plus a gradient check;
  - the toy's Tables 1, 4 and 6, the right-versus-wrong-facts experiment, N and the query, corpus access, a temperature sweep, PCA and t-SNE pictures, and a playground;
  - every table of the paper redrawn.
- 98 self-check quiz questions.

## Sources

- **Paper:** Luyu Gao, Xueguang Ma, Jimmy Lin and Jamie Callan, *Precise Zero-Shot Dense Retrieval without Relevance Labels*, ACL 2023, pages 1762–1777, [arXiv:2212.10496](https://arxiv.org/abs/2212.10496). Section, table and figure numbers follow the ACL version. The arXiv licence does not allow reuse, so no figure is copied: Figure 1 runs live on the toy, Figure 2's examples are described, Figure 3's method is rerun on the toy's own vectors, and every table is redrawn from its printed content.
- **Code:** [texttron/hyde](https://github.com/texttron/hyde/tree/74101c5157e04f7b57559e7da8ef4a4e5b6da82b) at commit 74101c5 (January 2023): `src/hyde/hyde.py`, `promptor.py` and `generator.py`. The repository has no licence, so the book links to files and lines and copies no code; everything that runs is re-implemented from the paper.

This is an independent educational companion, not an official publication of the authors.

## What is exact and what is a toy

### Exact

Every number about the paper comes from the paper and is labelled with its table, section, appendix or footnote. These numbers are in `paper-data.js`; derived values show their arithmetic.

### Toy

**Models:**
- **Encoder.** Lesson 21's toy BERT (2 layers, hidden size 32, 34,396 parameters; copied with `bert.js`, `wiki.js` and `dpr.js`), mean-pooled. It is trained the Contriever way on random crop pairs of Tiny Wiki articles: InfoNCE, in-batch negatives, τ = 0.2, 4,000 steps of 32 pairs, no questions.
- **Contriever-ft.** The same encoder, fine-tuned on Tiny Wiki's 774 training questions.
- **Writer.** Lesson 22's toy T5 design (`t5.js`, `rag.js`): 2+2 layers, hidden size 48, 138,016 parameters. It is instruction-tuned on 1,568 (instruction token, query, relevant passage) examples from *another* Tiny Wiki (seed 7: same names, different facts), so it knows the form of a relevant passage but not the searched corpus's facts.
- `hyde.js` implements mean pooling with its gradient, the contrastive and fine-tuning trainers, sampling, HyDE (Equations 7–9) and the metrics. Gradients are checked against finite differences in `_work/gradcheck.js` (largest relative error 5.4·10⁻⁸).

**Data:** Tiny Wiki (seed 21), 136 articles cut into 560 passages, searched with three query sets on its test people and towns:
- 228 questions with one relevant passage each (the web-search stand-in);
- 76 claims worded unlike the passages (the SciFact and Climate-FEVER stand-in);
- 80 list questions with 3.8 relevant passages on average (the DBPedia stand-in).

**Runs:** 3 seeds of everything, in node (`_work/mkjobs.js`, `run.js`, `eval.js`, `runall.js`, then `pack.js`):
- 18 training runs: encoders on two corpora and four writers;
- 3 fine-tuning runs;
- 15 evaluations with 8 drafts per query at temperature 0.7, as in the released code.

**Toy results** (nDCG@10, test, mean ± sd over 3 seeds; BM25 and lesson 21's DPR are single fixed models):

| System | Questions | Claims | Lists |
|---|---|---|---|
| BM25 | 68.9 | 74.5 | 62.5 |
| toy Contriever, query alone | 59.1 ± 1.1 | 57.5 ± 1.4 | 2.6 ± 0.4 |
| HyDE (Eq. 8) | 63.3 ± 2.3 | 62.9 ± 2.1 | 2.7 ± 0.9 |
| HyDE (Eq. 7, drafts only) | 64.3 ± 2.9 | 63.5 ± 3.1 | 2.6 ± 0.9 |
| toy Contriever-ft | 63.7 ± 1.2 | 58.0 ± 1.6 | 2.9 ± 0.5 |
| toy Contriever-ft + HyDE | 65.3 ± 0.3 | 65.4 ± 0.6 | 2.9 ± 0.4 |
| toy DPR (lesson 21) | 93.6 | 52.4 | 1.5 |
| toy DPR + HyDE | 93.5 ± 0.5 | 90.6 ± 1.3 | 5.7 ± 1.5 |

The writer's drafts name the query's person 100% of the time but state the true answer only 3.1% of the time. Even so, they score like a hand-made passage with a wrong answer (63.8) and below one with the true answer (71.0).

Other writers (questions, Eq. 8):
- 16-dim 51.8 ± 4.9 (it never fits its data);
- 32-dim 62.7 ± 2.3;
- 48-dim 63.3 ± 2.3;
- 48-dim pre-trained on the searched corpus 63.8 ± 2.2 (true answer in 6.3% of drafts).

An encoder trained on another Tiny Wiki scores 56.2 alone and 63.9 with HyDE.

**Where the toy agrees with the paper:**
- HyDE improves its unsupervised encoder on questions and claims without any labels for the searched corpus.
- Mostly wrong hypothetical documents still help, because they have the form of a relevant document.
- A better writer helps.
- HyDE adds little to encoders supervised on the same kind of query.
- HyDE vectors sit closer to the relevant passage than query vectors (19 of 20 questions and 20 of 20 claims checked).

**Where it disagrees, and the book says so where the numbers appear:**
- HyDE stays below BM25 on toy questions and claims; in the paper it beats BM25 by a wide margin on web search and most BEIR sets. Tiny Wiki is unusually kind to BM25, because every query names a person or town that its relevant passage repeats.
- HyDE does not help toy list queries. The draft must invent a person, and the toy encoder weighs names above everything else. In the paper HyDE improves DBPedia.
- One draft already gives all of the toy's gain on questions, and adding the query (Eq. 8) changes little. The paper reports neither comparison.
- A writer too weak to write passage-like text makes search worse than the query alone.

**Reproduce.** From `_work/`:
1. `node mkjobs.js`
2. `sh final.sh` (stages 1–3, about 1 h with 6 workers)
3. `node pack.js`
4. `python build.py`
