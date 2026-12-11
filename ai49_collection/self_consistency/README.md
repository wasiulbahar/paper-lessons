# Self-Consistency: Interactive Web Book

Lesson 13 of [Modern AI in 49 Papers](../). It teaches *Self-Consistency Improves Chain of Thought Reasoning in Language Models* (Wang et al., ICLR 2023) from absolute zero: instead of taking a model's single most likely chain of thought, sample many, read off each final answer, and keep the answer most of them reach.

- **Foundations.** The idea, how a language model picks its next token, greedy decoding and where it goes wrong, sampling with temperature, top-k and nucleus, the probability of a whole solution, and why a majority vote over samples is more often right than one sample.
- **The method.** The three-step recipe, marginalising out the reasoning path, the five aggregation rules of Table 1, the answer parser, and the cost of sampling many paths.
- **Clock World.** A toy world of sums on a 20-hour clock, where one question has many correct worked answers. Small GPTs were pre-trained on it, and the paper's experiments are repeated on them: accuracy against the number of samples, weighting, sampling settings, sample-and-rank, beam search, prompt ensembles, consistency as confidence, prompt styles, model size and the cases where the vote fails.
- **The paper's results.** Every results table: arithmetic, commonsense and symbolic reasoning, the number of paths, tasks where chain of thought hurts, the rival methods, robustness, and the limits.
- **Discussion.** What came next, and a one-page summary.

## What's inside

- 34 chapters in 5 parts (Foundations; The method; Clock World; The paper's results; Discussion), plus an equation cheat sheet, a glossary and sources.
- 34 interactive widgets. Among them:
  - a two-step tree where greedy decoding goes wrong, a sampler with temperature, top-k and nucleus knobs, a sequence-probability calculator, and the exact probability that a vote of m samples is right;
  - a marginalisation estimator, a calculator for the five aggregation rules, the answer parser and a cost calculator;
  - a Clock World explorer that counts the correct worked answers, a toy that samples many paths live in the page, and the signature widget: majority votes over 1 to 40 recorded samples against greedy decoding, re-counted in the browser;
  - toy re-runs of Table 1, Figures 3, 4 and 5 and Tables 6, 7 and 8, the model-size and training-time scan, and a map of where the vote fails;
  - the paper's results tables (arithmetic, commonsense and symbolic, the number of paths, where chain of thought hurts, beam search, ensembles, robustness) as interactive charts.
- 73 self-check quiz questions.

## Sources

- Paper: Xuezhi Wang, Jason Wei, Dale Schuurmans, Quoc Le, Ed Chi, Sharan Narang, Aakanksha Chowdhery and Denny Zhou. *Self-Consistency Improves Chain of Thought Reasoning in Language Models*. ICLR 2023 ([arXiv:2203.11171v4](https://arxiv.org/abs/2203.11171v4)). CC BY 4.0. Section, table and appendix numbers follow arXiv v4.
- Code: the paper releases no code. Every toy in the book is built from the paper's description and equations.
- Figures: all diagrams are original. The paper's tables are transcribed into `paper-data.js`.

This is an independent educational companion, not an official publication of the authors or of Google.

## What is exact and what is a toy

- **Exact:** every number about the paper's models comes from the paper and is cited. `gpt.js` is the GPT architecture from lesson 10.
- **Toy:** the data and the models.
  - Data: "Clock World", questions such as `Q 17 -3 +5 +6 ?` on a clock of 20 hours (47 tokens). Pre-training pages hold questions of 1–6 steps, answered directly (35%), worked out with the steps in a random order (50%) or with the expression copied out (15%).
  - Models: toy-SC32, toy-SC48 and toy-SC64 have 2 blocks, 4 heads and widths 32, 48 and 64 (33,120 to 115,392 weights); a fixed-order control of toy-SC64's size read worked answers only in question order. Each read 160,000 pages. Only toy-SC64 learned the clock; the smaller two stayed at chance. All runs were made by a numpy copy of `gpt.js` (in `_work/`, not published). Every result uses four fixed worked exemplars, 200 questions per cell and 40 samples per question at T = 0.7 unless stated.
  - Results: on 7-step questions greedy decoding solves 83.0%, one sample 71.0% and a vote of 40 samples 96.5%; the vote of 40 fixes 27 questions and breaks none. The paper's orderings repeat: majority vote ≈ normalised weighted sum > unnormalised sum > weighted averages; vote > sample-and-rank (90.5%) > greedy; votes over beams (91.8%) and over 40 exemplar orders (84.8%) gain far less; consistency tracks accuracy; wrong numbers in the exemplars barely matter. The fixed-order toy, whose samples are near-copies, gains only 3.5 points.
    - Unlike the paper, and the book says so: the toy's top beam improves with beam width (83.0% → 90.5%), and answer-only and expression-only prompts are at chance, so the vote cannot help them.

## Files

- `index.html`: the book (built from `_work/parts/` by `_work/build.py`, which is not published).
- `gpt.js`: the toy GPT from lesson 12. `clockworld.js`: Clock World, its styles, prompts and answer parser. `common.js`: the key/value-cached sampler and vote helpers. `ui.js`: drawing helpers.
- `widgets-*.js`: the widgets (foundations and method, toy, paper).
- `paper-data.js`: the paper's Tables 1–11 and setup.
- `toy-weights.js`, `toy-results.js`: the stored toy-SC64 and all toy experiments.
