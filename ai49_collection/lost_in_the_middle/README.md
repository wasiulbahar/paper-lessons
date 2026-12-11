# Lost in the Middle: Interactive Web Book

Lesson 14 of [Modern AI in 49 Papers](../). It teaches *Lost in the Middle: How Language Models Use Long Contexts* (Liu et al., TACL 2024) from absolute zero: give a language model many documents, one of which holds the answer, and its accuracy depends on where that document sits, highest at the start or end and lowest in the middle.

- **Foundations.** The U-shaped curve, tokens and context windows, attention, the causal mask, position encodings (learned, rotary and ALiBi), retrieval-augmented generation and the paper's answer metric.
- **The experiments.** Multi-document question answering built from real NaturalQuestions questions and Wikipedia passages, hard distractors, the two dials (position and number of documents), the closed-book and oracle baselines, synthetic key-value retrieval and the models.
- **Key World.** Small GPTs trained from scratch to look up keys in a list, run live in the page: move the answer through the context, and test where a U can come from (training data, position scheme, input length, question placement).
- **The paper's results.** The U at every length with the exact numbers, extended-context models, key-value retrieval, encoder-decoders, query-aware contextualization, instruction tuning and model size, open-domain QA and the robustness checks.
- **Discussion.** The serial-position effect, what to do in practice, what came next, and a one-page summary.

## What's inside

- 33 chapters in 5 parts (Foundations; The experiments; Key World; The paper's results; Discussion), plus an equation cheat sheet, a glossary and sources.
- 28 interactive widgets. Among them:
  - the U-shaped curve to scrub through, the token counts against each model's context window, attention with one gold key among many near-misses, the causal mask, ALiBi's distance penalty per head, and the paper's answer check (a JavaScript twin of `metrics.py`);
  - the exact prompts built from real released examples (a twin of `prompting.py`), word overlap between questions and their hard distractors over all 2,655 questions, the closed-book and oracle baselines, and key-value prompts with fresh UUIDs;
  - the signature widget: move the answer pair through the context of a toy GPT that answers live in the page, against its measured U curve; plus toy experiments on training data, inputs longer than training, question placement, training snapshots and live attention;
  - the paper's Figure 5 redrawn from arXiv Tables 5–7, extended-context pairs, the depth of the U across models, and the cost of retrieving more passages.
- 66 self-check quiz questions.

## Sources

- Paper: Nelson F. Liu, Kevin Lin, John Hewitt, Ashwin Paranjape, Michele Bevilacqua, Fabio Petroni and Percy Liang. *Lost in the Middle: How Language Models Use Long Contexts*. Transactions of the ACL 12 (2024), 157–173 ([doi:10.1162/tacl_a_00638](https://doi.org/10.1162/tacl_a_00638)). CC BY 4.0. Section, figure and table numbers follow this version. The exact numbers behind Figure 5 and the token counts come from the appendix of [arXiv:2307.03172v3](https://arxiv.org/abs/2307.03172v3), cited as "arXiv Table N".
- Code and data: [nelson-liu/lost-in-the-middle](https://github.com/nelson-liu/lost-in-the-middle/tree/29b8a6d042ce29abccee3db1a73171a107d7e6af) at commit 29b8a6d (MIT). Prompts, prompt builders, data makers and metrics are cited by file and line; the in-page prompt builders and the answer check are JavaScript twins of them.
- Real examples: six questions with their 20 passages from the released data file `nq-open-20_total_documents_gold_at_0.jsonl.gz` (NaturalQuestions questions; Wikipedia passages, CC BY-SA 3.0), in `realqa.js`.
- Figures: Figures 1, 3, 5–11, 15 and 16 of the TACL version are reproduced in `img/` under CC BY 4.0, credited in each caption. All other diagrams are original.

This is an independent educational companion, not an official publication of the authors.

## What is exact and what is a toy

- **Exact:** every number about the paper's models comes from the paper (or its arXiv appendix) and is cited. `gpt.js` is the GPT architecture from lesson 10. The six real questions and their passages are copied from the released data.
- **Toy:** the data and the models.
  - Data: "Key World", the key-value task in miniature: `c f : 3 7 ;` pairs (2-letter keys from 16 letters, 2-digit values; about a third of the other keys share a letter with the asked key) and the question `? c f :`. Vocabulary of 32 tokens.
  - Models: lesson 10's GPT with 2 blocks, 4 heads, width 64 and ALiBi positions (102,144 weights). A base read 400,000 examples of 2–3 pairs; four copies then read 160,000 examples each with the context growing to 20 pairs (answer anywhere; answer mostly first or last; the same with the question also first half the time) or to 10 pairs. A learned-position version never learned the look-up in 400,000 examples, so all toys use ALiBi. Three toys ship in `toy-weights.js`; all were trained by a numpy copy of `gpt.js` (in `_work/`, not published). Every curve uses 200 fresh examples per position.
  - Results: within their training length the toys are nearly flat (93–100%). Beyond it a U appears: the toy trained on up to 10 pairs is 59% right with the answer pair first, 36% at worst and 100% last on 40 pairs. On 30 pairs the toy trained with answers mostly at the edges dips to 80%, against 88% for the one trained with answers anywhere. Snapshots show the U as a stage of training on the way to flat. A toy that never saw query-first prompts fails on them at the first position (2%).

## Files

- `index.html`: the book (built from `_work/parts/` by `_work/build.py`, which is not published).
- `gpt.js`: the toy GPT from lesson 10. `keyworld.js`: Key World. `common.js`: the forward pass with learned positions or ALiBi, and greedy answers. `ui.js`: drawing helpers.
- `widgets-*.js`: the widgets (foundations, experiments, toy, paper).
- `paper-data.js`: Table 1, arXiv Tables 2–7, the models and the numbers quoted in the text. `realqa.js`: the real examples and the book's overlap statistics.
- `toy-weights.js`, `toy-results.js`: the stored toys and all toy experiments.
- `img/`: the paper's figures (CC BY 4.0).
