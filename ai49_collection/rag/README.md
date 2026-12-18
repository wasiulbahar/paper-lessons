# Retrieval-Augmented Generation: Interactive Web Book

Lesson 22 of [Modern AI in 49 Papers](../). It teaches *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks* (Lewis et al., NeurIPS 2020) from absolute zero.

A language model stores what it knows in its weights. It cannot show where an answer came from, cannot be corrected without retraining, and makes up facts it never learned. RAG gives a pre-trained sequence-to-sequence model (BART) a second memory: a dense index of 21 million Wikipedia passages, searched with DPR's question encoder. The model reads the top passages and treats "which passage" as a hidden variable, summing over them either once per answer (RAG-Sequence) or at every token (RAG-Token). Retriever and generator are fine-tuned together from input–output pairs alone. RAG set the state of the art on three open-domain QA datasets, wrote more specific and factual text than BART, and could be updated by swapping its index.

- **Foundations.** Knowledge-intensive tasks, parametric and non-parametric memory, language models and the chain rule, teacher forcing, sequence-to-sequence models, BART and span corruption, a recap of DPR, latent variables and mixtures, log-sum-exp, top-k as an approximation, what came before (REALM, ORQA, closed-book T5), and the metrics.
- **The method.** Figure 1 as a live diagram, the prior p(z|x), how the passage and input are joined, RAG-Sequence and RAG-Token term by term, when they differ, the posterior, the exact gradients for both parts, why the document encoder stays fixed, the training recipe, both decoders (Thorough and Fast), the index, parameter counts, retrieval collapse, and a map of the code.
- **The toy.** Tiny Wiki from lesson 21, three toy tasks (questions, two-fact clues, claims), a toy generator pre-trained on it, and the paper's experiments rerun on the toy. You can also train a toy RAG live in the page.
- **The paper's results.** Tables 1–7 with their exact numbers: open-domain QA, generation and classification, examples, human judgements, diversity, the retrieval ablations, Figure 3, index hot-swapping and FEVER retrieval.
- **Discussion.** Limits, what came after, and a one-page summary.

## What's inside

- 54 chapters in 5 parts, with a cheat sheet, a glossary and sources.
- 56 interactive widgets. Among them:
  - a toy RAG answering live, with its retrieved passages and their prior;
  - RAG-Sequence and RAG-Token computed term by term on the same example, and where they disagree;
  - the posterior, the gradients of both parts, and gradient descent on the question encoder;
  - both decoders, the index cost, and parameter counts;
  - a toy RAG trained live in your browser;
  - the toy's Tables 1 and 6, Figure 2, Figure 3, FEVER and hot-swap, and a playground;
  - every table of the paper redrawn.
- 108 self-check quiz questions.

## Sources

- **Paper:** Patrick Lewis, Ethan Perez, Aleksandra Piktus, Fabio Petroni, Vladimir Karpukhin, Naman Goyal, Heinrich Küttler, Mike Lewis, Wen-tau Yih, Tim Rocktäschel, Sebastian Riedel and Douwe Kiela, *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks*, NeurIPS 2020, [arXiv:2005.11401](https://arxiv.org/abs/2005.11401). Main text and Tables 1–6 follow the NeurIPS version; Appendices A–I and Table 7 follow arXiv v4. The arXiv licence does not allow reuse, so no figure is copied: Figure 1 is redrawn as a live diagram of the toy, Figures 2 and 3 are described and their experiments repeated on the toy, and every table is redrawn from its printed content.
- **Code:** [huggingface/transformers](https://github.com/huggingface/transformers/tree/818878dc881a32c949844f734af5a8ce25385660) at commit 818878d (v3.5.0, November 2020), Apache-2.0: `modeling_rag.py`, `retrieval_rag.py`, `configuration_rag.py` and `examples/rag/`, the port the authors released (Appendix C). The original Fairseq code was not released. The book links to files and lines and copies no code; everything that runs is re-implemented from the paper.

This is an independent educational companion, not an official publication of the authors.

## What is exact and what is a toy

### Exact

Every number about the paper comes from the paper and is labelled with its table, section or appendix. These are in `paper-data.js`. Derived values show their arithmetic. Where the text and a table disagree (§4.2's 11.7% against Table 4's 17.0%), the book shows both.

### Toy

**Models.** The retriever is lesson 21's toy DPR (two BERT encoders, 2 layers, hidden size 32), copied with `bert.js`, `wiki.js` and `dpr.js`. The passage encoder and index stay fixed. The generator is lesson 11's toy T5 (`t5.js`, with three marked changes) at 2 encoder and 2 decoder layers, hidden size 48, 4 heads, 170 tokens, 138,016 parameters, pre-trained here for 30,000 steps with span corruption on every Tiny Wiki article (`_work/pretrain-gen.js`). It recalls 36% of masked facts with nothing retrieved. `rag.js` adds the BM25 and dense retrievers, RAG-Sequence and RAG-Token with exact joint gradients (checked against finite differences in `_work/gradcheck.js`, largest relative error 1.8·10⁻⁶), both decoders, the toy tasks and the hot-swap world.

**Data.** Tiny Wiki: 100 people and 36 towns, 136 articles, 560 passages. Three tasks, split by entity (no test entity appears in training):
- **Questions:** 774 / 114 / 228 train / dev / test.
- **Two-fact clues:** 282 / 42 / 84, a Jeopardy stand-in; trained together with the QA questions.
- **Two-way claims:** 1,548 / 76 / 152, a FEVER stand-in; training uses every wording of every fact.

The hot-swap world moves every town's mayor to the next town (36 passages change; 108 mayor questions).

**Runs.** 16 configurations × 3 seeds = 48 runs in node (`_work/mkjobs.js`, `_work/run.js`, `_work/runall.js`, then `_work/pack.js`). Recipe: K = 5, batch 8, Adam, peak learning rate 3·10⁻³ for the generator and 10⁻⁴ for the question encoder, 10% warm-up, linear decay, clip 1, 10 epochs (20 for claims). Learning rates were chosen on QA dev from 7 probes. Probes also showed:
- 30 closed-book epochs scored worse than 10.
- Clue training alone learned the clue wording but not to copy facts.
- One claim per fact was memorised (claim accuracy stayed at chance).

**Toy results** (test, mean of 3 seeds, ± sd):

| Configuration | Exact match / accuracy | Answer in top 5 |
|---|---|---|
| QA closed book | 7.3 ± 2.1 | — |
| QA RAG-Sequence, learned | 58.3 ± 3.8 | 96.4 |
| QA RAG-Sequence, frozen DPR | 58.8 ± 5.9 | 96.5 |
| QA RAG-Sequence, BM25 | 18.9 ± 1.9 | 99.1 |
| QA RAG-Sequence, untrained question encoder | 5.1 ± 2.6 | 23.3 |
| QA RAG-Token, learned | 56.3 ± 2.5 | 96.5 |
| QA RAG-Token, frozen DPR | 61.6 ± 0.9 | 96.5 |
| QA RAG-Token, BM25 | 16.2 ± 1.6 | 99.1 |
| QA RAG-Token, untrained question encoder | 6.3 ± 1.4 | 22.1 |
| Claims closed book | 51.7 ± 1.4 | — |
| Claims RAG, BM25 | 66.9 ± 2.3 | — |
| Claims RAG, frozen DPR | 54.2 ± 2.3 | — |
| Claims RAG, learned | 59.2 ± 2.9 | — |

Clues (whole clue right / facts right / distinct tri-grams):
- closed book 0.4 / 7.7 / 41.9;
- RAG-Sequence 11.5 / 32.1 / 41.1;
- RAG-Token 5.9 / 27.0 / 39.4.

Hot-swap (RAG-Sequence, learned): 76.2% right with the old index on old mayors, 57.1% with the new index on new mayors, 2.5% and 0.0% when index and question disagree. The closed-book toy gives the old mayor 67.6% of the time and the new one never.

**Where the toy agrees with the paper:**
- Retrieval beats closed book on every task, by far the most on questions.
- RAG-Sequence and RAG-Token are close on questions.
- BM25 is the worst retriever for questions and the best for claims.
- Answers follow the index after a hot-swap.
- A retriever that starts badly drifts towards collapse instead of learning (Appendix F).

**Where it disagrees, and the book says so where the numbers appear:**
- Fine-tuning the retriever does not beat keeping it frozen on questions. The toy DPR already has 96% answer recall, and RAG training leaves it unchanged. For claims, training does improve which article is retrieved first.
- The toy is never right when no passage contains the answer; the paper is right 11.8% of the time.
- K at test time hardly matters with dense retrieval, because the toy's prior is very confident.
- On clues, RAG-Sequence beats RAG-Token; in Table 2 RAG-Token is best. For the same reason the posterior rarely switches passage mid-clue, so the toy's version of Figure 2 mostly shows one passage.
- Diversity cannot be compared: toy clues follow a few templates.

**Reproduce.** From `_work/`:
1. `node pretrain-gen.js '{"steps":30000}'` (resumable).
2. `node mkjobs.js`
3. `node runall.js final.json final-out.json 6` (about 2 h with 6 workers).
4. `node pack.js`
5. `python build.py`
