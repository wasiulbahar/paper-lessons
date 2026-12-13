# Toolformer: Interactive Web Book

Lesson 18 of [Modern AI in 49 Papers](../). It teaches *Toolformer: Language Models Can Teach Themselves to Use Tools* (Schick et al., 2023) from absolute zero. A language model annotates its own training text with API calls: a calculator, a question-answering system, a search engine, a translator and a calendar. It keeps only the calls whose results make the next words easier to predict, and is then finetuned on that text. No human labels which calls are useful.

- **Foundations.** What a language model predicts, the loss as surprise, what a model cannot know (arithmetic, rare facts, today's date), tools as text in and text out, earlier tool-using models, and in-context learning as a way to write training data.
- **The method.** The call format and the special tokens; where calls may go (p_i, τs, top k); sampling candidate calls; running them. The weighted loss L_i and its weights, unpacked term by term; the filter L⁻ − L⁺ ≥ τf; why the call is scored as a prefix (footnote 3); the augmented dataset C*; decoding with the top-k rule. A line-by-line comparison with the reference implementation.
- **The toy.** Tiny GPTs (20,544, 53,376 and 155,904 weights) trained here on a made-up world, which then run the whole method: annotation, filtering, finetuning on C*, decoding with tools and every evaluation. All of it runs live in the page with the tools wired in.
- **The paper's results.** The data statistics (Table 2), LAMA, math, question answering, multilingual QA and temporal results (Tables 3–7), perplexity (Table 8), the decoding ablation (Table 9), the useful and useless calls of Table 10, and the scaling curves of Figure 4. Each comes with its exact numbers.
- **Discussion.** Limits, where Toolformer sits among related methods, and a summary.

## What's inside

- 42 chapters in 5 parts, plus a cheat sheet, a glossary and sources.
- 47 interactive widgets. Among them:
  - a next-word predictor and a loss calculator on the toy;
  - a call editor that runs the filter on any call you write, with all three losses;
  - the weights of L_i and the prefix-against-inline comparison;
  - top-k decoding stepped one word at a time;
  - the paper's prompts, Tables 2–10 and Figure 4, some recomputed from their parts;
  - every toy experiment, and the toys themselves to talk to.
- 86 self-check quiz questions.

## Sources

- Paper: Timo Schick, Jane Dwivedi-Yu, Roberto Dessì, Roberta Raileanu, Maria Lomeli, Luke Zettlemoyer, Nicola Cancedda and Thomas Scialom. *Toolformer: Language Models Can Teach Themselves to Use Tools*. [arXiv:2302.04761v1](https://arxiv.org/abs/2302.04761), 2023; published at NeurIPS 2023 with Eric Hambro as an added author. Section, table, figure, footnote and appendix numbers follow arXiv v1. The arXiv licence does not allow reuse, so no figure is copied; every diagram is original.
- Code: the authors released none. The book cites [lucidrains/toolformer-pytorch](https://github.com/lucidrains/toolformer-pytorch/tree/27e633217f11bb56a277436b584f2347442869c9) at commit 27e6332 (MIT), an unofficial reimplementation marked "work in progress" by its author, by file and line. It is a faithful reading of the method in most places. The book shows the five places where it differs from the paper: weights not divided by their sum, calls scored in place rather than as a prefix, a different sampling scheme, finetuning text without call results, and a different tool set.
- `realprompts.js`: the annotation prompts as written in that repository (MIT).

This is an independent educational companion, not an official publication of the authors.

## What is exact and what is a toy

### Exact

Every number about the paper's models comes from the paper and is labelled with its table, figure or section. The Table 9 "All" column and Table 10's keep/drop decisions are recomputed in the page from the paper's own parts and agree with it.

The paper leaves one thing open: §2 says C* holds "the exact same texts as C", while Appendix B speaks of "up to 25k examples per API". The book says so, and the toy follows §2.

### Toy

**World.** 872 words. Five kinds of text:
- arithmetic;
- capitals of 300 invented countries, at Zipf frequencies;
- weekdays;
- filler;
- places mentioned once, with a QA note in front. These teach the toy to read a note, as GPT-J learned from the web.

Three tools: `Calc`, `QA` and `Cal`.

**Training text.** 300,000 texts. Some carry a note in front, and some are annotation lines in which an imperfect annotator inserts calls.

**Models.**
- Lesson 10's GPT, 2 layers, at widths 16, 32 and 64, trained by a numpy copy of `gpt.js`.
- Each plain toy runs the method on 6,000 fresh texts with the paper's τs = 0.05, k = 5 and m = 5, and prefix scoring.
- The filter uses τf = 0.2, not 1. The toy's gaps are one word long, and the book proves why the paper's threshold is out of reach for them.
- Each toy is finetuned on C* and on C for 562 steps.
- The in-page decoder matches numpy to about 10⁻⁶ and reproduces 120 decodes, with and without tools, word for word. The in-page world matches the Python world on 3,000 calls and 2,000 texts.

**Results for the width-64 toy** (300 held-out gaps per task, greedy, k = 10, at most one call):

| model | capitals | arithmetic | weekdays |
|---|---|---|---|
| plain toy | 98% | 42% | 13% |
| finetuned on C ("+ CC") | 38% | 47% | 16% |
| Toolformer toy, calls disabled | 37% | 41% | 16% |
| Toolformer toy | 37% | **100%** | **100%** |

- Perplexity on plain text: plain 2.250, + CC 2.124, Toolformer disabled 2.163. The calls cost a little, as in Table 8.
- On arithmetic the toy calls on 67%, 70% and 97% of gaps at k = 1, 3 and 10, as in Table 9.
- Size matters, as in Figure 4:
  - the width-16 toy proposes almost no usable calculator call and gains only the calendar;
  - the width-32 toy reaches 72% on arithmetic;
  - the width-64 toy reaches 100%.
- Capitals are the honest failure, and the book explains it.
  - Scored directly, the right QA call for a rare country passes the filter easily (mean score about 0.8–0.9 for the width-32 toy), and for a known country it scores 0.
  - But the toy almost never writes it: it cannot copy a country it barely knows into the call.
  - The width-64 toy knows every capital, so the filter rightly keeps no QA call.
  - Both finetunings, with calls and without, make the toy forget rare capitals equally. That is a toy effect; in the paper GPT-J + CC and Toolformer (disabled) do slightly better than GPT-J on LAMA.

## Files

- `index.html`: the book. It is built from `_work/parts/` by `_work/build.py`, which is not published.
- `gpt.js`: the toy GPT from lesson 10.
- `toyvocab.js`, `toolworld.js`: the toy's words, texts and tools.
- `common.js`: the method on the toy: p_i, sampling calls, the losses L_i, the filter, and decoding with tools.
- `ui.js`: drawing helpers.
- `widgets-*.js`: the widgets (foundations, method, toy, paper).
- `paper-data.js`: every paper number the widgets use.
- `realprompts.js`: the annotation prompts of the reference implementation.
- `toy-weights.js`, `toy-results.js`: the stored toys and all toy experiments.
