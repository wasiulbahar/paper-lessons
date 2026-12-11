# Tree of Thoughts: Interactive Web Book

Lesson 16 of [Modern AI in 49 Papers](../). It teaches *Tree of Thoughts: Deliberate Problem Solving with Large Language Models* (Yao et al., NeurIPS 2023) from absolute zero: a language model proposes several next steps, judges how promising each partial solution is, and a search algorithm decides which to pursue, back up from or drop.

- **Foundations.** The Game of 24, how a language model commits to one word at a time, IO, chain-of-thought and self-consistency, trees and how fast they grow, breadth-first against depth-first search, and heuristics.
- **The method.** The four design questions; sampling against proposing thoughts; valuing states one by one against voting across them; Algorithms 1 (BFS) and 2 (DFS) unpacked line by line; the older methods as small trees; and the released code, with the exact prompts it builds.
- **The toy.** Two tiny GPTs (27,680 and 104,512 weights) trained here on Game of 24 text in the paper's four prompt formats, so one model can answer, write chains, propose and judge. They run live in the page: ask them anything, watch ToT-BFS and ToT-DFS search with the truth beside every step, and repeat Table 2, Figure 3, the evaluator ablations and the cost count.
- **The paper's results.** Tables 2–8 and Figures 3 and 5 with their exact numbers, beside the same rows recomputed from the authors' released logs, plus browsers for GPT-4's real search trees, writing plans and votes, and crossword DFS traces.
- **Discussion.** Related work, limits, what came next, and a summary.

## What's inside

- 36 chapters in 5 parts, plus a cheat sheet, a glossary and sources.
- 35 interactive widgets. Among them:
  - a playable Game of 24 with an exact solver; the propose and value prompts assembled exactly as `game24.py` builds them; the value map and duplicate rule of `bfs.py`;
  - steppers for Algorithms 1 and 2;
  - the signature widgets: a toy ToT-BFS you can run step by step with any beam, number of value samples, or an oracle or random judge, and a toy DFS with and without pruning;
  - every released Game of 24 search tree (100 games, every candidate, value and choice).
- 72 self-check quiz questions.

## Sources

- Paper: Shunyu Yao, Dian Yu, Jeffrey Zhao, Izhak Shafran, Thomas L. Griffiths, Yuan Cao and Karthik Narasimhan. *Tree of Thoughts: Deliberate Problem Solving with Large Language Models*. NeurIPS 2023, [arXiv:2305.10601v2](https://arxiv.org/abs/2305.10601). CC BY 4.0. Section, table, figure and appendix numbers follow this version.
- Code: [princeton-nlp/tree-of-thought-llm](https://github.com/princeton-nlp/tree-of-thought-llm/tree/8050e67d0e3a0fddc424d7fa5801538722a4c4cc) at commit 8050e67 (MIT): the search, the tasks and prompts, `run.py` and the scripts, cited by file and line.
- Released runs and prompts: `realruns.js` (numbers extracted from the repository's `logs/` for the Game of 24, creative writing and crosswords; puzzles from 4nums.com, writing inputs from randomwordgenerator.com and crosswords from GooBix as distributed with the code; no crossword answers), `realprompts.js` (the released prompts).
- Figures: Figures 1, 2, 4 and 6 of the paper are reproduced in `img/` under CC BY 4.0, credited in each caption. All other diagrams are original.

This is an independent educational companion, not an official publication of the authors.

## What is exact and what is a toy

- **Exact:** every number about GPT-4 comes from the paper or is recounted from the released logs, and is labelled as one or the other. Recounting reproduces every Game of 24 baseline (IO 7.34%, CoT 4.03%, CoT-SC 9%, best of 100 at 33% and 49%) and the crossword rows. The released ToT log is a re-run made after the paper: 69% counting a game solved if any of the 5 final states is right (as `run.py` does, and as the README reports), 62% counting only the top state. The paper's Table 7 lists 1.4k prompt tokens for ToT, which contradicts its own $0.74; the log's 13.9k does not. Both are shown.
- **Toy:** the data and the models.
  - Data: Game of 24 under a simpler rule (each step puts the bigger number first and gives a whole number from 0 to 50), which keeps all 100 test games solvable; 69 words. Training text in four formats (io, cot, propose, value), 400,000 examples; no io, cot or four-number propose example from a test game is ever trained on, and value examples are balanced.
  - Models: lesson 10's GPT with ALiBi positions, 2 layers, widths 32 and 64, trained by a numpy copy of `gpt.js`; both ship in `toy-weights.js`. The in-page decoder matches numpy to about 10⁻⁶ and reproduces 60 greedy outputs word for word.
  - Results on the main toy (100 test games): IO 6.9%, CoT 28.7%, CoT-SC 52%, ToT-BFS 52% (b = 1) and 74% (b = 5). 66% of CoT samples are lost at the first equation. Unlike GPT-4, the toy's CoT is often right, so best-of-k with a perfect checker beats ToT here; the book says so. A random evaluator drops ToT to 2%; an oracle evaluator helps at b = 1 (69%) but not at b = 5 (67%). DFS solves 66% with pruning and 79% without, because the toy's judge misses many live states.

## Files

- `index.html`: the book (built from `_work/parts/` by `_work/build.py`, which is not published).
- `gpt.js`: the toy GPT from lesson 10. `toy24.js`: the toy's rules, text formats and an exact solver. `common.js`: incremental decoding, the value map, ToT-BFS and ToT-DFS. `ui.js`: drawing helpers.
- `widgets-*.js`: the widgets (foundations, method, toy, paper).
- `paper-data.js`: every paper number the widgets use. `realprompts.js`, `realruns.js`: the released prompts and runs.
- `toy-weights.js`, `toy-results.js`: the stored toys and all toy experiments.
- `img/`: the paper's figures (CC BY 4.0).
