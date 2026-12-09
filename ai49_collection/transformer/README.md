# The Transformer: Interactive Web Book

Lesson 8 of [Modern AI in 49 Papers](../). It teaches *Attention Is All You Need* (Vaswani et al., NeurIPS 2017), the paper that introduced the Transformer, from absolute zero. It starts with tokens and byte-pair encoding, vectors, dot products, matrices, embeddings, softmax, neurons, learning by gradient descent and next-token prediction. It then shows why recurrence and convolution are slow or far-sighted only in steps, and builds the paper's answer piece by piece: queries, keys and values, scaled dot-product attention (Eq. 1) and why the 1/√d_k scale is needed (footnote 4), the matrix form, masks, multi-head attention, the three uses of attention, the feed-forward network (Eq. 2), residual connections, layer normalisation, shared embeddings, and the sinusoidal positional encoding with its relative-position rotation (§3.5). It traces the whole encoder–decoder (Fig. 1) with real shapes and parameter counts, compares layer types (Table 1), and covers the training recipe (§5: batching, hardware, Adam with β₂ = 0.98, the warmup schedule of Eq. 3, dropout, label smoothing), decoding (beam search, length penalty, checkpoint averaging), BLEU, and every table: Tables 1–3, plus Table 4 and the parsing experiment of the later arXiv versions.

## What's inside

- 53 chapters in 7 parts (Foundations; Why a new architecture; Attention; The rest of a layer; The whole machine; Training; Decoding and evidence), plus an equation cheat sheet, a glossary and sources.
- 71 interactive widgets. Among them:
  - a scaled dot-product attention stepper, a √d_k variance experiment and a softmax-saturation explorer;
  - a multi-head explorer, a causal-mask demo, and every head of a trained toy Transformer with measured habits;
  - positional-encoding explorers (curves, heatmap, rotation), and a sinusoidal-vs-learned extrapolation test;
  - encoder and decoder traces with real numbers, an interactive Fig. 1 with tensor shapes, a parameter calculator checked against Table 3's counts;
  - a Transformer you train live in the browser on digit copy/reverse/sort, with its attention forming as it learns;
  - learning-rate schedule, Adam β₂, dropout and label-smoothing explorers, a beam-search visualiser, a BLEU calculator, a FLOPs estimator;
  - explorers for Tables 1–4, and a toy Table 3 run on the book's own translator.
- 123 self-check quiz questions.

## Sources

- Paper: Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Łukasz Kaiser, Illia Polosukhin. *Attention Is All You Need*. NeurIPS 2017. Quoted from the [proceedings version](https://proceedings.neurips.cc/paper_files/paper/2017/file/3f5ee243547dee91fbd053c1c4a845aa-Paper.pdf). Items only in later [arXiv versions](https://arxiv.org/abs/1706.03762) (§6.3 parsing, Table 4, the appendix attention figures, EN-FR 41.8) are marked "arXiv version".
- Code: the authors' [tensor2tensor](https://github.com/tensorflow/tensor2tensor/tree/e34d6642a1b8c928d20a949b66b327d72908578b) (TensorFlow, Apache-2.0), named in the paper's conclusion, cited at release v1.0.3 (commit e34d664, 20 June 2017) with line numbers, mainly `models/transformer.py`, `models/common_attention.py`, `models/common_layers.py`, `models/modality.py`, `utils/trainer_utils.py` and `utils/beam_search.py`. Where the code and the paper differ (the learning-rate constant, sin/cos order, the first decoder input), the book says so.
- Figures: all diagrams are original. Figs. 1 and 2 are redrawn as interactive diagrams; the arXiv appendix figures are described in words, not reproduced.

This is an independent educational companion, not an official publication of the authors.

## What is exact and what is a toy

- **Exact:** `tf.js` implements the paper's equations: scaled dot-product and multi-head attention with masks, the position-wise feed-forward network, post-norm residual layers, shared and scaled embeddings, sinusoidal (or learned) positions, the label-smoothed loss, Adam with the paper's settings, the schedule of Eq. 3, beam search with the GNMT length penalty, and corpus BLEU. Its gradients are checked against finite differences (relative error ≈ 10⁻⁸).
- **Toy:** the data and sizes.
  - Data: "Petit monde", a made-up English–French language (117 tokens in a shared vocabulary), and digit lists for the live trainer.
  - Sizes: the toy translator has d_model 32, h 4, d_ff 128, N 2 (62,368 parameters), trained 4,000 steps with the paper's recipe scaled down (batches of about 300 tokens, warmup 400, learning rate Eq. 3 × 2). The digit models have d_model 32, h 4, d_ff 64, N 1 (21,408 parameters).
  - Results: the toy translator gets 99.3 toy BLEU and 96% of held-out sentences exactly right. The toy Table 3 reproduces the need for the 1/√d_k scale and for width, and the lower-loss-but-not-better-BLEU effect of turning off label smoothing; with one run per row, its other differences are noise. In the toy, sinusoidal positions do not extrapolate to longer sentences than learned ones, and the book says so.

## Files

- `index.html`: the book (built from `_work/parts/` by `_work/build.py`, which is not published).
- `tf.js`: the Transformer (matrix autograd, attention, masks, positional encodings, layer norm, encoder–decoder, loss), Adam, Eq. 3, beam search, BLEU and weight packing.
- `toy.js`: the toy English–French language and the digit tasks. `common.js`: shared helpers for the widgets.
- `toy-weights.js`, `toy-results.js`: the stored trained toys (one translator, three digit models) and their experiments.
- `ui.js` and `widgets-*.js`: drawing helpers and widgets.
