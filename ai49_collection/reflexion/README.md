# Reflexion: Interactive Web Book

Lesson 17 of [Modern AI in 49 Papers](../). It teaches *Reflexion: Language Agents with Verbal Reinforcement Learning* (Shinn et al., NeurIPS 2023) from absolute zero. A language-model agent fails a task. It writes a few sentences about what went wrong, keeps that note in memory and reads it before the next attempt. No weights change.

- **Foundations.** What an agent, a trajectory and a reward are, and why reinforcement learning needs thousands of attempts. The credit-assignment problem a written reflection side-steps. ReAct, the actor most of the paper builds on.
- **The method.** The three models (Actor, Evaluator, Self-Reflection) and Algorithm 1 unpacked line by line. The paper's evaluators:
  - the ALFWorld heuristic;
  - HotpotQA exact match, with the released normaliser;
  - self-written unit tests.

  Also the reflection prompts exactly as the released code builds them, the memory bound Ω, and the programming loop in `reflexion.py`.
- **The toy.** Two tiny GPTs (26,624 and 102,400 weights) trained here to search a room for an object and to write reflections on their own failed searches. They run live in the page: retry with no memory, with their own reflections, with the last trajectory only, or with perfect reflections, and watch the curves, the failure kinds and the reflections themselves.
- **The paper's results.** ALFWorld, HotpotQA, the episodic-memory ablation, code (Tables 1–3, with the false-positive arithmetic of Table 2 worked out), the test and reflection ablations, the weaker models, and WebShop. Each comes with its exact numbers, beside the same curves recomputed from the authors' released logs.
- **Discussion.** Limits, where Reflexion sits among related methods, and a summary.

## What's inside

- 30 chapters in 5 parts, plus a cheat sheet, a glossary and sources.
- 32 interactive widgets. Among them:
  - a room you search yourself, writing your own reflections;
  - a REINFORCE-against-memory simulation;
  - Algorithm 1 stepped one line at a time on the toy;
  - the three evaluators run on inputs you change;
  - the released ALFWorld memories, HotpotQA failures with their reflections and next tries, and HumanEval reflections;
  - a Table 2 calculator.
- 60 self-check quiz questions.

## Sources

- Paper: Noah Shinn, Federico Cassano, Ashwin Gopinath, Karthik Narasimhan and Shunyu Yao. *Reflexion: Language Agents with Verbal Reinforcement Learning*. NeurIPS 2023, [arXiv:2303.11366v4](https://arxiv.org/abs/2303.11366). CC BY 4.0. Section, table, figure and appendix numbers follow this version.
- Code: [noahshinn/reflexion](https://github.com/noahshinn/reflexion/tree/218cf0ef1df84b05ce379dd4a8e47f17766733a0) at commit 218cf0e (MIT). The ALFWorld, HotpotQA, WebShop and programming runs, prompts and loops are cited by file and line.
- Released runs and prompts:
  - `realruns.js`: numbers and examples extracted from the repository's run logs. HotpotQA questions come from Wikipedia (CC BY-SA 3.0) and HumanEval problems are MIT-licensed.
  - `realprompts.js`: the released prompts.
- Figures: Figures 1 and 2 of the paper are reproduced in `img/` under CC BY 4.0 and credited in each caption. All other diagrams are original.

This is an independent educational companion, not an official publication of the authors.

## What is exact and what is a toy

### Exact

Every number about the paper's models comes from the paper or is recounted from the released logs, and is labelled as one or the other.

The logs reproduce:
- ALFWorld 130 of 134 at trial 11;
- the HotpotQA curves, including the 8-point gap of the episodic-memory ablation (62 → 66 against 63 → 74);
- Table 1's Reflexion column to within rounding.

Where they disagree with the paper, both are shown:
- the HumanEval Python base logs give 86.0, while the paper quotes 80.1 from the GPT-4 report;
- the pinned code generates 1 internal test, while the paper says up to 6.

Table 2's rates are conditional on the test result. The book derives the share of programs that end right after reflecting (about 0.40 for MBPP Python, 0.74 for HumanEval Python) and labels those values as derived.

### Toy

**World.** One room with ten places and six kinds of object. The task is to find an object and take it, in at most 4 actions per trial, with a fixed common-sense prior over places. The vocabulary has 36 words.

**Training text.** Written by a scripted agent that reads its memory: 300,000 documents of actor text and reflection text.

**Models.** Lesson 10's GPT, at widths 32 and 64, trained by a numpy copy of `gpt.js`; both ship in `toy-weights.js`. The in-page decoder matches numpy to about 10⁻⁶ and reproduces 40 greedy trials and 40 reflections word for word. The in-page room matches the Python room in 639 of 639 cases.

**Results on the main toy** (200 test rooms, 10 trials, actor at temperature 0.7):

| memory | trial 1 | trial 2 | later |
|---|---|---|---|
| retry, no memory | 55% | | 67.5% at trial 10 |
| own reflections | 55% | 87.5% | 99.5% from trial 3 |
| last trajectory (episodic) | 55% | 88.5% | stops at 97% |

- With the last trajectory only, the agent goes back to places an earlier trial found empty 47% of the time, against 7% with reflections.
- Hallucinations fall from 14% of rooms in trial 1 to about 0 with any memory.
- Ω = 1 stops at 97%.
- The main toy's reflections are exactly right 93% of the time. The book shows one of its wrong ones.

The toy's world is far smaller than ALFWorld, so it reaches its ceiling in 3 trials, not 12. The book says so.

## Files

- `index.html`: the book. It is built from `_work/parts/` by `_work/build.py`, which is not published.
- `gpt.js`: the toy GPT from lesson 10.
- `toyroom.js`: the toy's room, texts, reflections and scripted agent.
- `common.js`: incremental decoding, trials, reflections and the Reflexion loop.
- `ui.js`: drawing helpers.
- `widgets-*.js`: the widgets (foundations, method, toy, paper).
- `paper-data.js`: every paper number the widgets use.
- `realprompts.js`, `realruns.js`: the released prompts and runs.
- `toy-weights.js`, `toy-results.js`: the stored toys and all toy experiments.
- `img/`: the paper's figures (CC BY 4.0).
