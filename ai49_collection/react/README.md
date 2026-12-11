# ReAct: Interactive Web Book

Lesson 15 of [Modern AI in 49 Papers](../). It teaches *ReAct: Synergizing Reasoning and Acting in Language Models* (Yao et al., ICLR 2023) from absolute zero: a language model writes a thought, takes an action with a tool, reads what comes back, and thinks again, all in one text.

- **Foundations.** Answering from memory against searching, prompts and few-shot exemplars, the agent–environment loop of §2, thoughts as actions that change nothing outside, the program around the model, the deliberately weak Wikipedia tool and exact-match scoring.
- **The method.** Baselines built by deleting parts of the same trajectories, the kinds of thought, the two back-off rules that combine ReAct with CoT-SC, bootstrapped finetuning, and the ALFWorld and WebShop set-ups.
- **Atlas, the toy.** Small GPTs trained in the paper's finetuning style on an invented encyclopedia, in all four styles, run live in the page: memory against search for rare and never-seen people, hallucinated thoughts, facts that change after training, Act against ReAct, failure modes, Figure 2 re-run, editing a thought, and model size.
- **The paper's results.** Tables 1–5 and Figures 2–4 with their exact numbers, and the authors' released GPT-3 runs (500 Fever trajectories, 500 WebShop episodes) parsed and counted.
- **Discussion.** Related work, limits and risks (from the paper's own conclusion and ethics statement), what came next, and a summary.

## What's inside

- 35 chapters in 5 parts, plus a cheat sheet, a glossary and sources.
- 33 interactive widgets. Among them:
  - the released prompts, assembled exactly as the notebook sends them; one exemplar step by step; JavaScript twins of the tool's `get_page_obs` / lookup and of `normalize_answer` / `f1_score`;
  - a check that the released Act and Standard prompts are the ReAct prompts with parts deleted (all 9 Act exemplars match exactly; the CoT prompts are a rewrite);
  - the signature widgets: a tiny model answering the same question in all four styles, live, and an agent you can drive token by token, see the five most likely next words, move a person's birth city or rewrite a thought;
  - every number of Tables 1–5 as charts, and the 500 released Fever runs as counts and readable trajectories.
- 70 self-check quiz questions.

## Sources

- Paper: Shunyu Yao, Jeffrey Zhao, Dian Yu, Nan Du, Izhak Shafran, Karthik Narasimhan and Yuan Cao. *ReAct: Synergizing Reasoning and Acting in Language Models*. ICLR 2023, [arXiv:2210.03629v3](https://arxiv.org/abs/2210.03629). CC BY 4.0. Section, table, figure and appendix numbers follow this version.
- Code: [ysymyth/ReAct](https://github.com/ysymyth/ReAct/tree/6bdb3a1fd38b8188fc7ba4102969fe483df8fdc9) at commit 6bdb3a1 (MIT): the Wikipedia tool, scoring, prompts and the GPT-3 notebooks with their saved outputs, cited by file and line.
- Real prompts and runs: `realprompts.js` (HotpotQA, Fever and ALFWorld prompts from `prompts/`), `realruns.js` (the Fever and WebShop runs parsed from the notebooks' outputs; Fever claims from the Fever dataset, observations from Wikipedia, CC BY-SA 3.0; no WebShop product text).
- Figures: Figures 1–5 of the paper are reproduced in `img/` under CC BY 4.0, credited in each caption. All other diagrams are original.

This is an independent educational companion, not an official publication of the authors.

## What is exact and what is a toy

- **Exact:** every number about the paper's models comes from the paper and is cited; where the paper's tables and the code's README disagree, both are shown and flagged. The prompts and the released runs are the authors'. `gpt.js` is the GPT from lesson 10.
- **Toy:** the data and the models.
  - Data: "Atlas", 240 invented people (3-letter names) and 24 cities in 6 countries, with four-sentence person pages and two-sentence city pages; a tool with search (first two sentences), lookup and finish. Questions: "In which country was x born?" (bridge) and "Who was born first?" (comparison). 62 distinct tokens. 40 people never appear in training; the rest are asked about with a long-tailed frequency.
  - Models: lesson 10's GPT with ALiBi positions, trained by a numpy copy of `gpt.js` on 200,000 trajectories in all four styles, chosen by a tag (loss on thoughts, actions, answers and observations). Four sizes, 27,488 to 229,920 weights; the main toy (2 layers, width 64, 104,128 weights) ships in `toy-weights.js`. The in-page decoder matches numpy to about 10⁻⁶ and reproduces 40 greedy episodes word for word.
  - Results (400 questions with every person equally likely, greedy): Standard 56%, CoT 64%, Act 78%, ReAct 75%. On never-seen people's bridge questions, Standard 18% and CoT 10% (chance is 17%) against Act 92% and ReAct 74%. After moving 60 well-known people's birth cities, Standard and CoT gave the old answer every time, Act the new one 59 times, ReAct 35. Unlike the paper, Act beats ReAct in the toy: ReAct's template thoughts restate the observed birth city and, for rarely seen people, often write a different (memorised or miscopied) city instead. The book reports this as it is.

## Files

- `index.html`: the book (built from `_work/parts/` by `_work/build.py`, which is not published).
- `gpt.js`: the toy GPT from lesson 10. `atlas.js`: Atlas, its tool and its training texts. `common.js`: incremental decoding and the agent loop. `ui.js`: drawing helpers.
- `widgets-*.js`: the widgets (foundations, method, toy, paper).
- `paper-data.js`: every paper number the widgets use. `realprompts.js`, `realruns.js`: the released prompts and runs.
- `toy-weights.js`, `toy-results.js`: the stored toy and all toy experiments.
- `img/`: the paper's figures (CC BY 4.0).
