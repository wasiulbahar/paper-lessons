# Chain-of-Thought: Interactive Web Book

Lesson 12 of [Modern AI in 49 Papers](../). It teaches *Chain-of-Thought Prompting Elicits Reasoning in Large Language Models* (Wei et al., NeurIPS 2022) from absolute zero.

- **Foundations.** It starts with the idea (show worked examples, and the model writes worked answers), then covers tokens, vectors, neurons and layers, softmax, cross-entropy, gradient descent, next-token prediction, greedy decoding, few-shot prompting, the five model families of the paper and the solve rate.
- **Inside the model.** Attention, the causal mask, one Transformer block, the whole stack, and the key point: a model does a fixed amount of work per token, so writing steps is how it buys more computation.
- **The method.** The anatomy of a chain-of-thought exemplar, the paper's four properties, the eight hand-written exemplars, the five maths benchmarks, the models and how answers are parsed, and the commonsense and symbolic tasks.
- **Step World.** A toy world of short sums small enough to watch, written in seven styles (answer only, three writers' chains, equation only, dots, chain after the answer). Four toy GPTs of rising width were pre-trained on it; the reader prompts them in the page and trains a one-block toy live.
- **Results.** Every results table of the paper (Tables 1–7, Figures 2, 4, 7, 9 and the error analysis), each next to a toy re-run of the same experiment: scale, difficulty, error categories, an external calculator, ablations, other writers and exemplar sets, exemplar order and number, longer-than-seen inputs, and a test of whether the answer follows the chain.
- **Discussion.** Emergence (with a control toy that never read a worked page), the paper's limitations, when chain of thought helps, related work and what came next.

## What's inside

- 48 chapters in 6 parts (Foundations; Inside the model; The method; Step World; Results; Discussion), plus an equation cheat sheet, a glossary and sources.
- 64 interactive widgets. Among them:
  - the paper's two prompts side by side, a tokenizer, a loss lab, next-token and greedy-decoding explorers, a few-shot prompt builder and a solve-rate counter;
  - attention looking up a value on a chain line, the causal mask, a trace through a block of a stored toy, and a calculator of the passes and multiply-adds behind a direct answer and a chain;
  - an exemplar viewer for the paper's prompts, benchmark cards with standard errors, and the answer parser;
  - a Step World explorer that counts the problems of each length, training pages in every style, a playground for every stored toy and style, training curves, and a toy that trains live in the page;
  - Tables 1–7 and Figures 2, 4, 7 and 9 as interactive charts, an error-type what-if, an exemplar-order spread, an emergence lab, a when-to-use advisor, a related-work map and a timeline;
  - toy re-runs of Figure 4, Table 3, the App. D.2 error categories (sorted by a program), the calculator of Table 1, the ablations and robustness of Table 6, the number and order of exemplars, length generalisation, a planted-error faithfulness test, a no-chain control and an explorer over every toy result.
- 102 self-check quiz questions.

## Sources

- Paper: Jason Wei, Xuezhi Wang, Dale Schuurmans, Maarten Bosma, Brian Ichter, Fei Xia, Ed H. Chi, Quoc V. Le and Denny Zhou. *Chain-of-Thought Prompting Elicits Reasoning in Large Language Models*. NeurIPS 2022 ([arXiv:2201.11903v6](https://arxiv.org/abs/2201.11903v6)). CC BY 4.0. Section, table and appendix numbers follow arXiv v6.
- Code: the paper releases no code. The book cites, with line numbers, the public benchmark repositories it relies on:
  - [openai/grade-school-math](https://github.com/openai/grade-school-math/tree/3101c7d5072418e28b9008a6636bde82a006892c) at commit 3101c7d (MIT): GSM8K's answer format, answer extraction and calculator.
  - [google/BIG-bench](https://github.com/google/BIG-bench/tree/092b196c1f8f14a54bbc62f24759d43bde46dd3b) at commit 092b196 (Apache 2.0): the Date and Sports Understanding tasks.
- Figures: all diagrams are original redrawings. The paper's tables are transcribed into `paper-data.js`.

This is an independent educational companion, not an official publication of the authors or of Google.

## What is exact and what is a toy

- **Exact:** every number about the paper's models comes from the paper and is cited. Where the paper disagrees with itself (one or two coincidentally correct chains in §3.2 and App. D.1; 7 of 43 vs 1 + 5 in App. D.1; 17.3 vs 17.8; SVAMP 36.7 vs 37.5; StrategyQA 75.6 vs 77.8; LaMDA 422M vs 420M; the source of SVAMP's prior best), the book says so. `gpt.js` is the GPT architecture from lesson 10, with gradients checked against finite differences.
- **Toy:** the data and the models.
  - Data: "Step World", problems such as `Q 3 +4 x2 -5 ? A` over the numbers 0–19 (50 tokens). Pre-training pages hold problems of 1–4 steps in seven styles: answer only (34%), worked chains by three writers (24%, 9%, 9%), equation only, dots and the chain after the answer (8% each).
  - Models: toy-S, toy-M, toy-L and toy-XL have 2 blocks, 4 heads and widths 16, 32, 48 and 64 (11,488 to 119,680 weights). Each read 160,000 pages of 256 tokens with Adam, warm-up and cosine decay. A control of toy-XL's size read only answer, equation and dot pages. All runs were made by a numpy copy of `gpt.js` (in `_work/`, not published). Every result is greedy decoding after eight fixed exemplars, 200 questions per cell.
  - Results: on 4-step questions (answer only → chain of thought) toy-S stays at chance (7% → 7%), toy-M is hurt (18% → 12.5%), toy-L gains (65.5% → 99.5%) and toy-XL gains (80% → 100%), like the paper's pattern across model sizes. Equation only, dots and the chain after the answer do not help; other writers and exemplar sets work; the answer follows a planted wrong step in 200 of 200 cases; the control toy answers well in one pass (94%) but fails with worked exemplars (16%).
    - Unlike the paper, and the book says so: on questions longer than any exemplar (5 and 6 steps) chain of thought hurts the toys, because they stop one step early (toy-XL: 47% → 2% at 6 steps).

## Files

- `index.html`: the book (built from `_work/parts/` by `_work/build.py`, which is not published).
- `gpt.js`: the toy GPT (autograd, model, Adam, schedule, weight packing). `stepworld.js`: Step World, its styles, prompts and answer parser. `common.js`, `ui.js`: helpers and drawing.
- `widgets-*.js`: the widgets, one file per part.
- `paper-data.js`: the paper's Tables 1–7 and 12 and the App. D numbers.
- `toy-weights.js`, `toy-results.js`: the four stored toys and all toy experiments.
