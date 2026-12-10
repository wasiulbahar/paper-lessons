# T5: Interactive Web Book

Lesson 11 of [Modern AI in 49 Papers](../). It teaches *Exploring the Limits of Transfer Learning with a Unified Text-to-Text Transformer* (Raffel et al., JMLR 2020) from absolute zero.

- **Foundations.** It starts with the text-to-text idea (every task as text in, text out), then covers sub-word tokens, vectors and embeddings, neurons and ReLU, softmax, cross-entropy, gradient descent, transfer learning, encoders and decoders, teacher forcing, every metric the paper reports, and how the paper tells a real difference from noise.
- **The model.** It rebuilds T5's network as its code builds it: attention without the 1/√d factor, the three masks, relative position buckets, RMS normalisation, the encoder and decoder blocks, the whole stack, the five sizes with a parameter calculator, and model parallelism on a TPU pod.
- **Data, tasks and the baseline.** C4 and its cleaning rules, three-sentence de-duplication, the benchmarks and their text format, the baseline denoising objective, the SentencePiece vocabulary, Adafactor, the inverse-square-root schedule, the token budget and Table 1.
- **Tiny Zoo.** A toy world of 16 animals and a tiny T5 (237,184 weights) that the reader fine-tunes live in the browser, from a stored pre-trained toy or from random weights.
- **The systematic study.** Every table of Section 3 (architectures, objectives, corruption rates, span lengths, data sets, repetition, fine-tuning methods, multi-task mixing, scaling), each next to a toy re-run of the same experiment, and an explorer over every row.
- **T5 and after.** The final recipe, beam search, Table 14, Table 15, the paper's conclusions and the models that followed.

## What's inside

- 56 chapters in 6 parts (Foundations; The model; Data, tasks and the baseline; Tiny Zoo; The systematic study; T5 and after), plus an equation cheat sheet, a glossary and sources.
- 80 interactive widgets. Among them:
  - a task formatter that writes all of the paper's task formats, a greedy sub-word tokenizer, and a metric lab (accuracy, F1, Matthews, Pearson and Spearman, exact match, BLEU, ROUGE) with the bold-within-two-sd rule;
  - attention, mask and relative-position-bucket explorers, the biases the toy actually learned, RMS norm, a trace through a real encoder block, and a step-by-step greedy decode of the toy;
  - a parameter calculator for the five sizes and a mesh-splitting diagram;
  - a C4 line-filter lab, three-sentence de-duplication, the STS-B rounding, the WSC format and a span corrupter that follows the T5 library function by function;
  - Adafactor's memory and update, the learning-rate schedule, the token budget and sequence packing;
  - a tiny T5 that fine-tunes live in the page, and the toy's own Table 1 over five seeds;
  - Tables 2 and 4–15 as interactive bar charts with the two-sd rule, toy re-runs of Tables 2, 4–7, 9, 11 and 12, and an explorer over every row of the study;
  - an adapter-size calculator, gradual unfreezing, mixing rates, the compute-budget split and beam search with the length penalty.
- 141 self-check quiz questions.

## Sources

- Paper: Colin Raffel, Noam Shazeer, Adam Roberts, Katherine Lee, Sharan Narang, Michael Matena, Yanqi Zhou, Wei Li and Peter J. Liu. *Exploring the Limits of Transfer Learning with a Unified Text-to-Text Transformer*. JMLR 21(140):1–67, 2020 ([PDF](https://jmlr.org/papers/volume21/20-074/20-074.pdf); [arXiv:1910.10683](https://arxiv.org/abs/1910.10683)). CC-BY 4.0. Section, table and appendix numbers follow the JMLR version.
- Code, cited with line numbers:
  - [google-research/text-to-text-transfer-transformer](https://github.com/google-research/text-to-text-transfer-transformer/tree/42909aa15d1fbd16c69333aa474a00ae8ed9fde4) at commit 42909aa (Apache 2.0): task formats, noise masks, sentinels, objectives, metrics.
  - [tensorflow/mesh](https://github.com/tensorflow/mesh/tree/e6798a2610a2c2f4c4cd236d8214422cb1ecc00a) at commit e6798a2 (Apache 2.0): the Transformer, relative position buckets, Adafactor, the learning-rate schedule.
- Figures: all diagrams are original redrawings. The paper's tables are transcribed into `paper-data.js`.

This is an independent educational companion, not an official publication of the authors or of Google.

## What is exact and what is a toy

- **Exact:** `t5.js` implements T5's design as the Mesh TensorFlow code builds it: pre-norm blocks with RMS normalisation (ε 10⁻⁶) and no biases, multi-head attention without the 1/√d factor, relative position buckets (32 buckets, maximum distance 128, bidirectional in the encoder, causal in the decoder) shared across layers, ReLU feed-forward layers, an output layer tied to the embedding with a d^−½ scale, teacher-forced cross-entropy, greedy decoding, and Adafactor with T5's defaults. Its gradients are checked against finite differences, and on the stored weights its probabilities match the numpy trainer to about 10⁻⁷. Every T5 number in the book comes from the paper and is cited. Where the paper and the code disagree (the MNLI field order, the STS-B rounding) or the paper looks inconsistent (Table 10's d = 2,048 row, the 770M size of T5-Large), the book says so.
- **Toy:** the data and sizes.
  - Data: "Tiny Zoo", sentences written by a small grammar from a hidden table of facts about 16 animals (106 tokens). Three tasks: closed-book questions about animals unseen in fine-tuning (ask), grammar judgements (gram) and translation into a made-up language (trans).
  - Model: 2 + 2 blocks, width 64, 4 heads, d_ff 256: 237,184 weights. Pre-training is 2,000 steps of 32 documents; fine-tuning is 600 steps of 16 examples at a constant rate of 0.003. All 42 offline runs were made by a numpy copy of `t5.js` (`_work/t5np.py`, not published).
  - Results: pre-training lifts the toy from 31% to 69% (mean of 5 seeds, sd 5) on questions about animals it was never asked about in fine-tuning, from 58% to 97% on grammar, and from 47% to 60% on translation (sd 11).
    - Like the paper: deshuffling is the worst objective; the decoder-only language model is the weakest shape on translation; heavily repeated pre-training data is memorised and hurts; mixing tasks without fine-tuning falls short, with a sweet spot for K; multi-task pre-training then fine-tuning matches the baseline; supervised-only pre-training is much worse.
    - Unlike the paper, and the book says so: the language-modelling objective matched or beat denoising on the fact task; 50% corruption did not hurt; leaving the fact task out of a multi-task mixture hurt it badly. Mean span lengths 3, 5 and 10 give identical runs, because toy documents hold at most 4 noise tokens.

## Files

- `index.html`: the book (built from `_work/parts/` by `_work/build.py`, which is not published).
- `t5.js`: the toy T5 (autograd, model, relative buckets, Adafactor, greedy decoding, weight packing). `zoo.js`, `toy-world.js`: Tiny Zoo and the corruption objectives. `common.js`, `ui.js`: helpers and drawing.
- `widgets-*.js`: the widgets, one file per part.
- `paper-data.js`: Tables 1, 2 and 4–15 of the paper.
- `toy-weights.js`, `toy-results.js`: the stored toy and the 42 toy experiments.
