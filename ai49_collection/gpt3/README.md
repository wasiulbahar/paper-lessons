# GPT-3: Interactive Web Book

Lesson 10 of [Modern AI in 49 Papers](../). It teaches *Language Models are Few-Shot Learners* (Brown et al., NeurIPS 2020) from absolute zero.

- **Foundations.** It starts with what it means to give a model a task as text, then covers byte-pair tokens, vectors and embeddings, neurons and GELU, softmax, cross-entropy and perplexity, gradient descent, language models and sampling, pre-train-then-fine-tune, and the scores the paper reports (accuracy, exact match, F1, BLEU).
- **The model.** It rebuilds the GPT model: masked self-attention, the pre-norm block, the stack, the eight sizes with an exact parameter count (174.6 billion for the largest), the 2,048-token window, and locally banded sparse attention.
- **Pre-training.** It walks through the data, Common Crawl filtering, MinHash de-duplication, the objective, Adam with clipping, the warm-up and cosine schedule, compute in petaflop/s-days, and the power law in compute.
- **In-context learning.** This part is the heart of the book. A toy GPT, trained only to predict the next token of documents written in secret codes, becomes an in-context learner in the reader's browser. Its two-head look-up circuit can be opened up, tested on codes it never saw, and compared with fine-tuning on the same examples.
- **Results and caveats.** It goes through every result family of Section 3 and Table H.1, then contamination, limitations, misuse, bias, energy and what came next.

## What's inside

- 54 chapters in 6 parts (Foundations; The GPT model; Pre-training; In-context learning; Results; Caveats, impact and legacy), plus an equation cheat sheet, a glossary and sources.
- 77 interactive widgets. Among them:
  - a BPE trainer and a token-budget calculator;
  - a sampling lab with temperature, top-k and top-p;
  - a step-by-step attention and block trace on a real toy GPT, and a parameter calculator that reproduces Table 2.1;
  - a context-window fitter, and dense and banded attention with an experiment on the toy;
  - a data-mix explorer, a quality filter, MinHash, Adam and clipping, the learning-rate schedule, a compute calculator and a power-law fit;
  - a toy GPT you pre-train live;
  - a zero/one/few-shot prompt builder, the inner and outer loop on training checkpoints, and a prompt playground for the stored toy;
  - in-context learning curves against a perfect reader, Figure 1.2 redrawn next to the same picture for five toy sizes, an attention inspector, and a head knock-out test;
  - held-out codes, description-versus-examples conflicts, and live fine-tuning against few-shot;
  - multiple-choice scoring and beam search;
  - explorers for the results tables of Section 3, SuperGLUE, arithmetic, word scrambling, the news study and Table H.1;
  - 13-gram contamination, the bias metrics and an energy calculator.
- 162 self-check quiz questions.

## Sources

- Paper: Tom B. Brown, Benjamin Mann, Nick Ryder et al. *Language Models are Few-Shot Learners*. NeurIPS 2020. Quoted from [arXiv:2005.14165](https://arxiv.org/abs/2005.14165v4) (v4), with section, table, figure and appendix references.
- Code: GPT-3's model and training code were never released. The book cites two repositories:
  - [openai/gpt-3](https://github.com/openai/gpt-3/tree/d7a9bb505df6f630f9bab3b30c889e52f22eb9ea) at commit d7a9bb5, the paper's data release: synthetic datasets, statistics, samples and the model card.
  - [openai/gpt-2](https://github.com/openai/gpt-2/tree/9b63575ef42771a015060c964af2c3da4cf7c8ab) at commit 9b63575 (Modified MIT licence), the architecture GPT-3 extends, cited with line numbers.
- Figures: all diagrams are original. Figure 1.2 is redrawn from approximate read-offs and labelled as approximate. Tables H.1 and C.1 are transcribed from the paper by script.

This is an independent educational companion, not an official publication of the authors.

## What is exact and what is a toy

- **Exact:** `gpt.js` implements the GPT design of GPT-2 and GPT-3:
  - learned token and position embeddings, pre-norm blocks with masked multi-head self-attention and a GELU MLP, a final layer norm, and an output layer tied to the token embeddings;
  - the next-token loss;
  - Adam with β₁ 0.9, β₂ 0.95, ε 10⁻⁸, weight decay 0.1 and global-norm clipping at 1.0;
  - linear warm-up then cosine decay to 10%;
  - the locally banded attention mask.

  Its gradients are checked against finite differences. Every GPT-3 number in the book comes from the paper and is cited.
- **Toy:** the data and sizes.
  - Data: "Code World", documents of lines like `c>f;` where each document uses its own secret code for the letters a–h. Four named codes (same, next, prev, flip) may be announced by a description token. 8,264 of the 40,320 codes are held out of training. The vocabulary has 15 tokens and the window holds 37.
  - Sizes: five stored toys, all trained on the same 400,000 documents, offline, by a numpy copy of `gpt.js` that agrees with it to five decimals.

    | Toy | Blocks | Width | Weights | Right at K = 8, random codes |
    |---|---|---|---|---|
    | XS | 2 | 16 | 7,424 | 16% |
    | S | 2 | 24 | 15,744 | 48% |
    | M | 2 | 32 | 27,136 | 77% |
    | L (main) | 2 | 48 | 59,136 | 79% |
    | 1 | 1 | 32 | 14,432 | 25% |

    A perfect reader gets 78%.
  - Results: toy-L follows a perfect reader's curve from 11% with no examples to 79% with eight.
    - It does as well on held-out codes (76%) as on training codes.
    - It reads codes with two heads: a previous-token head in block 1 and an induction head in block 2. Switching off either drops it to 14–16%, against 12.5% for guessing.
    - When a description and the examples disagree, the examples win from K = 3.
    - With 1–4 examples, few-shot beats 40 fine-tuning steps on the same examples by 11–13 points.
  - Where the toy differs from the paper, and the book says so:
    - Its size effect is a threshold (the narrowest toy never learns the skill) rather than the smooth trend of Figure 1.2.
    - The skill appeared in a sudden jump during training, which the paper neither shows nor rules out.
    - The few-shot versus fine-tuning comparison is a toy experiment: the paper never fine-tunes GPT-3.

## Files

- `index.html`: the book (built from `_work/parts/` by `_work/build.py`, which is not published).
- `gpt.js`: the toy GPT (autograd, model, Adam, schedule, banded mask, head ablation, weight packing). `toy.js`: Code World and the look-up learner. `common.js`, `ui.js`: shared helpers and drawing.
- `widgets-*.js`: the widgets, one file per part.
- `paper-data.js`: Tables H.1 and C.1 of the paper.
- `toy-weights.js`, `toy-results.js`: the stored toys and the toy experiments, computed with `gpt.js`.
