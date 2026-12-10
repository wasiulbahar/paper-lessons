# BERT: Interactive Web Book

Lesson 9 of [Modern AI in 49 Papers](../). It teaches *BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding* (Devlin et al., NAACL 2019) from absolute zero. It starts with what "understanding language" asks of a computer, tokens and WordPiece, vectors and dot products, embeddings, neurons and GELU, softmax and cross-entropy, learning by gradient descent, language models, transfer, and the metrics the paper reports (accuracy, F1, EM, correlation). It rebuilds the Transformer encoder (self-attention, multi-head attention, the layer, the stack, masks), then shows what came before BERT (feature-based ELMo, fine-tuned OpenAI GPT) and why a left-to-right model cannot simply look both ways. It then builds BERT piece by piece: the two-step recipe (Fig. 1), sizes and an exact parameter count (110M and 340M), [CLS], [SEP] and packing, token + segment + position embeddings (Fig. 2), the outputs, the masked LM with its output layer and the 80/10/10 rule, next sentence prediction, the data, the pre-training recipe and the optimiser. Fine-tuning covers the four input/output shapes (Fig. 4), the classification head, the hyperparameter grid, GLUE (Table 1), SQuAD v1.1 and v2.0 (Tables 2–3) and SWAG (Table 4). The last part walks through every ablation: Tables 5–8 and Figure 5, the differences from GPT, and the limits.

## What's inside

- 52 chapters in 7 parts (Foundations; The Transformer encoder; Before BERT; The BERT model; Pre-training; Fine-tuning; What matters), plus an equation cheat sheet, a glossary and sources.
- 62 interactive widgets. Among them:
  - a cloze game, a WordPiece tokenizer, attention and multi-head explorers on a real toy encoder;
  - a clickable redrawn Figure 1, a parameter calculator that lands on 109,482,240 and 335,141,888, a sequence packer, and a Figure 2 composer with the toy's real embedding rows;
  - the MLM output layer scoring the whole toy vocabulary, an 80/10/10 masking simulator, an NSP pair builder, cost and schedule calculators, and the three undocumented details of BERT's optimiser;
  - a toy BERT you pre-train live in the browser (MLM + NSP), a probe of the stored pre-trained toy, and its attention heads;
  - live fine-tuning of the pre-trained toy against one trained from scratch, a span scorer for question answering with its start/end grid, and a no-answer threshold for SQuAD 2.0;
  - explorers for Tables 1–8 and Figure 5, each with a toy version run on the book's own models.
- 115 self-check quiz questions.

## Sources

- Paper: Jacob Devlin, Ming-Wei Chang, Kenton Lee, Kristina Toutanova. *BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding*. NAACL 2019. Quoted from [arXiv:1810.04805](https://arxiv.org/abs/1810.04805) (v2, May 2019), with section, table, figure, appendix and footnote references.
- Code: the authors' [google-research/bert](https://github.com/google-research/bert/tree/eedf5716ce1268e56f0a50264a88cafad334ac61) (TensorFlow, Apache-2.0), cited at commit eedf571 (11 March 2020) with line numbers, mainly `modeling.py`, `run_pretraining.py`, `create_pretraining_data.py`, `optimization.py`, `tokenization.py`, `run_classifier.py` and `run_squad.py`. Where the code adds details the paper does not state (no Adam bias correction, gradient clipping, the pooler, the transform before the MLM output), the book says so.
- Figures: all diagrams are original. Figures 1, 2, 4 and 5 are redrawn as interactive diagrams; Figure 3 is described and compared in words and widgets.

This is an independent educational companion, not an official publication of the authors.

## What is exact and what is a toy

- **Exact:** `bert.js` implements the paper's model: greedy longest-match-first WordPiece, the sum of token, segment and position embeddings, bidirectional multi-head self-attention with padding masks, GELU feed-forward layers, post-norm residual layers, the pooler, the MLM output layer tied to the input embeddings, the NSP classifier, the 80/10/10 masking procedure, the summed pre-training loss, the code's AdamW (no bias correction, decoupled weight decay, clipping to global norm 1) with warmup and linear decay, and the fine-tuning heads (classification from C, span start/end vectors, the SQuAD 2.0 no-answer rule). Its gradients are checked against finite differences (relative error about 10⁻⁴ or smaller).
- **Toy:** the data and sizes.
  - Data: "Tiny World", a made-up corpus of short stories about five animals and about people's days (97 WordPiece tokens).
  - Sizes: the toy BERT has L = 2, H = 32, A = 4 (about 32,000 parameters, about 3,400 times smaller than BERT-Base), pre-trained 30,000 steps of 16 sentence pairs with the paper's recipe, a larger learning rate (2 × 10⁻³) and larger initial weights (standard deviation 0.1).
  - Results: the stored toy fills masked tokens correctly 81% of the time on held-out text (perplexity 1.51) and gets NSP right 81% of the time (29% of random partners come from a same-topic document, so about 86% is the ceiling). Fine-tuned on 64 labelled reviews, it classifies reviews with six adjectives it never saw labelled 100% correctly, against 55% for the same network trained from scratch. On toy QA with 150 labelled questions it reaches F1 46 against 35 from scratch; with 600 questions, scratch catches up.
  - Where the toy agrees with the paper: tiny toys (H = 16) learn nothing transferable; pre-training with only random replacements transfers nothing; the masked LM converges more slowly than the left-to-right model.
  - Where it does not, and the book says so: on toy QA the left-to-right toy beats the toy BERT (F1 66 vs 46); the 3-layer toy is not better than the 2-layer one; frozen features with one linear layer stay at the from-scratch level, so the toy Table 7 shows no layer ranking. Toy sentiment saturates at 100% for every pre-trained variant.

## Files

- `index.html`: the book (built from `_work/parts/` by `_work/build.py`, which is not published).
- `bert.js`: the toy BERT (matrix autograd, encoder, pre-training and fine-tuning heads, AdamW, schedule, weight packing).
- `toy.js`: Tiny World and its WordPiece vocabulary. `ft.js`: fine-tuning tasks and SQuAD-style scoring. `common.js`, `ui.js`: shared helpers and drawing.
- `toy-weights.js`, `toy-results.js`: the stored pre-trained and fine-tuned toys and the toy experiments.
- `widgets-*.js`: the widgets, one file per group of parts.
