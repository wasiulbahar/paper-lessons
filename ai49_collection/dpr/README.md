# Dense Passage Retrieval: Interactive Web Book

Lesson 21 of [Modern AI in 49 Papers](../). It teaches *Dense Passage Retrieval for Open-Domain Question Answering* (Karpukhin et al., EMNLP 2020) from absolute zero.

To answer a question from Wikipedia, a system first has to find the few passages, out of 21 million, that hold the answer. In 2020 that step was still done by counting shared words, with TF-IDF or BM25, which fails when the question and the passage say the same thing in different words. DPR trains two BERT encoders, one for questions and one for passages, so that a question's vector has a large dot product with the vectors of the passages that answer it. It needs nothing but question-passage pairs, plus one trick: every question is scored against every passage in its training batch. It finds an answer-bearing passage in the top 20 for 78.4% of Natural Questions test questions, against 59.1% for BM25.

- **Foundations.** Open-domain QA and its retrieve-then-read pipeline, passages, sparse vectors, TF-IDF and BM25 term by term, the inverted index, the vocabulary mismatch, dense vectors and maximum inner product search, cross- versus bi-encoders, softmax and negative log-likelihood, top-k accuracy, and what came before (DrQA, ORQA, REALM).
- **The method.** The dual encoder and its [CLS] vectors, the loss of Eq. (2), the choice of negatives, in-batch negatives as one matrix product, BM25 hard negatives, the batch layout of the code, the gradients, positive passages, the training set-up, FAISS indexing and the code's HNSW trick, the hybrid with BM25, the reader, and a map of the code. Every equation is unpacked term by term.
- **The toy.** Tiny Wiki, a made-up encyclopedia of people and towns, with reworded and copied questions; a toy BERT pre-trained on it; a toy DPR trained on its questions, and the paper's experiments rerun on it. You can also train one live in the page.
- **The paper's results.** Tables 1–7 with their exact numbers: the datasets, retrieval accuracy, the SQuAD exception, training data size, training schemes, similarity and loss, cross-dataset transfer, qualitative examples, speed, and end-to-end exact match.
- **Discussion.** Limits, what came after, and a one-page summary.

## What's inside

- 57 chapters in 5 parts, with a cheat sheet, a glossary and sources.
- 60 interactive widgets. Among them:
  - BM25 and the toy DPR side by side on the same question, and a search box over Tiny Wiki;
  - BM25 term by term, its saturation curves and an inverted index;
  - Eq. (2) for one question with random or BM25 negatives, and the in-batch score matrix;
  - the code's batch layout, the gradients pulling vectors together and apart, and the learning-rate schedule;
  - the HNSW inner-product trick and the hybrid score;
  - a toy DPR trained live in your browser;
  - the toy's Table 2, Figure 1, Table 3 and Table 6, the passage space, and where the toy fails;
  - every table of the paper redrawn, with a speed calculator.
- 115 self-check quiz questions.

## Sources

- **Paper:** Vladimir Karpukhin, Barlas Oğuz, Sewon Min, Patrick Lewis, Ledell Wu, Sergey Edunov, Danqi Chen and Wen-tau Yih, *Dense Passage Retrieval for Open-Domain Question Answering*, EMNLP 2020, pp. 6769–6781, [arXiv:2004.04906](https://arxiv.org/abs/2004.04906). Section, table and figure numbers follow the EMNLP version. The arXiv licence does not allow reuse, so no figure is copied; Figure 1 is described and its experiment repeated on the toy, and every table is redrawn from its printed content.
- **Code:** [facebookresearch/DPR](https://github.com/facebookresearch/DPR/tree/3d99998ac80862e5d0dd1fbab90744fd310ffd27) at commit 3d99998 (30 June 2020), CC-BY-NC 4.0. The book links to files and lines and copies no code; everything that runs is re-implemented from the paper.

This is an independent educational companion, not an official publication of the authors.

## What is exact and what is a toy

### Exact

Every number about the paper comes from the paper and is labelled with its table or section. These are in `paper-data.js`. Derived values (differences between table entries, speed ratios, updates per epoch) show their arithmetic. Figure 1 has no printed numbers, so the book describes it in words only.

### Toy

**Model.** Lesson 9's toy BERT design (2 layers, hidden size 32, 4 heads), with a new word-piece vocabulary of 154 pieces for Tiny Wiki, pre-trained here for 30,000 steps with masked-word and next-sentence prediction on the Tiny Wiki articles (`_work/pretrain.js`). `bert.js` is copied from lesson 9. The pre-training run was interrupted at step 21,000 and resumed from its step-20,000 checkpoint with fresh Adam moments and a 100-step learning-rate re-warm-up; the stored weights are the end of that resumed run. `dpr.js` adds the bi-encoder, the in-batch score matrix and Eq. (2), the triplet loss, L2 and cosine similarities, the code's batch layout with BM25 negatives, the linear schedule, dense search and the hybrid. Every new gradient (dot, L2 and cosine similarity, NLL and triplet loss, with and without in-batch negatives) is checked against finite differences (`_work/gradcheck.js`, largest relative error below 2·10⁻⁵).

**Data.** `wiki.js` writes Tiny Wiki: 100 people and 36 towns with invented names, 136 articles cut into 560 passages of two sentences, each starting with the title and [SEP]. Questions ask for a person's job, home town or birth town, or a town's river or mayor, and are split by entity (no person or town asked about in training is asked about in dev or test): 774 training, 114 dev and 228 test questions in reworded style, plus 76 copied-style test questions kept apart. A retrieved passage counts as correct when it contains the answer string, as in the paper; 8.9 passages contain each test question's answer on average.

**Runs.** 21 configurations × 3 seeds = 63 runs in node (`_work/mkjobs.js`, `_work/run.js`, `_work/runall.js`, then `_work/pack.js`). Main recipe: batch 32, in-batch negatives plus one BM25 negative per question, Adam, peak learning rate 5·10⁻³ with 10% warm-up and linear decay, gradient clipping 2.0, dropout 0.1, 80 epochs. Learning rate and epochs were chosen on dev top-1 from 7 probes; 120 epochs at 3·10⁻³ was 0.9 points higher on dev but slower, and 80 epochs was kept. The hybrid's λ is chosen on dev from a grid (0.25 for all three main seeds). Subset sizes and copied-question training get more epochs so every run makes the same number of updates.

**Toy results** (top-k accuracy % on the 228 reworded test questions, mean over 3 seeds; ± is the sd of top-1):

| Retriever | Top-1 | Top-3 | Top-5 |
|---|---|---|---|
| BM25 | 39.0 | 73.7 | 99.1 |
| Toy DPR (main) | 93.0 ± 3.0 | 96.4 | 96.9 |
| Hybrid | 99.0 ± 0.5 | 100.0 | 100.0 |
| In-batch only, batch 32 | 87.1 ± 2.4 | 90.8 | 96.8 |
| No in-batch, 7 gold | 25.0 ± 3.4 | 55.7 | 71.2 |
| No in-batch, 7 random | 6.9 ± 1.5 | 20.2 | 36.3 |
| No in-batch, 7 BM25 | 5.0 ± 1.3 | 18.9 | 25.7 |
| In-batch, batch 8 | 26.6 ± 3.8 | 47.4 | 68.6 |
| In-batch, batch 16 | 71.4 ± 2.0 | 89.9 | 94.0 |
| In-batch, batch 64 | 85.7 ± 3.4 | 93.4 | 96.8 |
| + 2 BM25 negatives | 92.1 ± 1.9 | 96.5 | 98.5 |
| L2 · NLL | 93.7 ± 2.8 | 97.5 | 98.3 |
| Cosine · NLL | 8.2 ± 1.8 | 20.5 | 30.3 |
| DP · triplet | 37.0 ± 30.3 | 63.4 | 77.5 |
| L2 · triplet | 48.1 ± 29.2 | 73.5 | 82.8 |
| 50 questions | 7.6 ± 0.3 | 21.6 | 32.8 |
| 100 questions | 30.4 ± 14.7 | 54.7 | 66.2 |
| 200 questions | 76.2 ± 5.6 | 92.3 | 95.6 |
| 400 questions | 90.8 ± 5.1 | 95.9 | 98.0 |
| Distant positives | 91.4 ± 1.1 | 97.5 | 99.1 |
| From random weights | 89.2 ± 4.4 | 94.0 | 95.2 |
| Self-mined negatives | 96.9 ± 0.8 | 99.1 | 99.4 |
| Trained on copied questions | 33.6 ± 6.2 | 64.5 | 73.7 |

On the 76 copied test questions: BM25 100.0, toy DPR 67.5, toy DPR trained on copied questions 90.3 top-1. The pre-trained toy BERT used directly as a retriever: 2.6 top-1.

**Where the toy agrees with the paper:**
- The toy DPR beats BM25 by a wide margin on reworded questions at top-1 and top-3, and the hybrid is best.
- On questions that copy the passage's words, BM25 wins (the SQuAD exception).
- A few hundred training questions already beat BM25; more keep helping.
- In-batch negatives are much better than a fixed handful; one BM25 negative on top helps; a second does not.
- Dot product and L2 are close; cosine is worse.
- Distant positives cost little.
- Most of the toy DPR's misses land on the wrong entity, the toy version of Appendix C's "Thoros of Myr".

**Where it disagrees, and the book says so where the numbers appear:**
- At top-5 BM25 is slightly ahead (99.1 against 96.9): with only a few passages per person, top-5 is nearly saturated, so the book reports top-1 and top-3 for the toy.
- Without in-batch training the paper ranks BM25 negatives best and gold worst; the toy reverses that. In Tiny Wiki the BM25 negatives are mostly the same person's other passages, so the model never learns to find the person (right entity at top-1 for 1.0% of questions).
- Cosine fails almost completely in the toy (8.2 top-1): without a temperature, scores in [−1, 1] keep the loss above about 2.25 with 64 candidates.
- The triplet loss is far less stable than NLL in the toy (sd about 30 points); the paper found them close.
- The toy passes BM25 with 100–200 training questions; the paper needed about 1,000. Scale does not transfer.
- Self-mined negatives (the later ANCE idea), not in the paper, give the best toy result.

**Reproduce.** From `_work/`: `node pretrain.js` (resumable), `node mkjobs.js '{"lr":5e-3,"epochs":80,"batch":32}'`, `node runall.js final.json out/final.json 7` (resumable; about 3.5 h with 7 workers), `node pack.js`, then `python build.py`.
