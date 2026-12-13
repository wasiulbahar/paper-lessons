# SlopShape: Interactive Web Book

Lesson 19 of [Modern AI in 49 Papers](../). It teaches *SlopShape: Identifying AI-Generated Commercial Web Content* (Madler, 2026) from absolute zero.

The paper scores 2,250 pre-ChatGPT company blog posts. For each, it also scores five AI "mirrors" written from a brief of that post. Each post is read by a language model, which answers 203 questions about how the post is built: its moves, evidence, voice and page form, not its words.

The paper finds four things:
- Boosted trees on the 176 structural answers alone detect AI posts at 97.0 macro-F1, beating 27 style features (88.1).
- The structural score barely changes when every AI post is reworded (96.1).
- The structure names the source model 68.6% of the time.
- AI posts sit in common regions of structural space, while human posts are rare.

- **Foundations.** Slop on the web, classifiers and macro-F1, word-level detectors and why rewording breaks them, what "structure" means, the StoryScope study being replicated, and a language model as a reader.
- **The method.** The corpus and its funnel, briefs and mirrors, the schema, discovery and single-linkage deduplication, Krippendorff's α and the reliability filter, the format rule (TVD), encoding, company-disjoint splits, boosted trees (gain, leaf values, λ), grids, AUPRC, the cluster bootstrap, Shapley values and TreeSHAP, the four core tests, 25-NN rarity and Cohen's d, Cohen's κ, rewording and n-gram survival, and a map of the release's code. Every equation is unpacked term by term.
- **The toy study.** A world of 80 companies and five toy writers, run through the whole method in the page. The writers lean on a shared "tidy" reward at a low temperature, which is the book's hypothesis, not the paper's. The study covers detection, rewording, six-way attribution, SHAP and the core, rarity, and agreement, and a live run you can start with your own seed.
- **The paper's results.** Tables 3–7 and 9, Figures 1b, 2 and 3, the robustness checks, the 16 deviations and the 5 defects found in the original code. Each comes with its exact numbers and what can be computed from them.
- **Discussion.** The limits and the declared competing interest, where SlopShape sits, and a one-page summary.

## What's inside

- 50 chapters in 5 parts, with a cheat sheet, a glossary and sources.
- 65 interactive widgets. Among them:
  - a guess-the-author game;
  - a split-gain calculator on real toy data;
  - boosting trained tree by tree;
  - a precision–recall curve with a moving threshold;
  - a company bootstrap;
  - brute-force Shapley values next to TreeSHAP for one post;
  - the core tests with switches;
  - 2-D rarity;
  - κ and α calculators;
  - the toy writers' reward tilt;
  - every table and figure of the paper redrawn;
  - the whole toy study run live.
- 101 self-check quiz questions.

## Sources

- **Paper:** Jochen Madler, *SlopShape: Identifying AI-Generated Commercial Web Content*, [arXiv:2609.15369v3](https://arxiv.org/abs/2609.15369v3), 2026. Section, table, figure and appendix numbers follow v3. The arXiv licence does not allow reuse, so no figure is copied; every chart is redrawn from the printed numbers.
- **Code:** [pulse-energy-eu/slopshape](https://github.com/pulse-energy-eu/slopshape/tree/fae4c38de897fab203a4b63d86866592afec4725) at commit fae4c38. Two licences apply:
  - `study_b/` and `code/` are PolyForm Noncommercial 1.0.0;
  - `instrument/`, `prompts/`, `artifacts/` and the fetch lists are all rights reserved.

  The book links to files and lines and copies nothing from the release.
- **Competing interest:** the author operates Sitefire, a commercial GEO product. The paper declares this in §9 and its Statements, and the book repeats it in the limits chapter.

This is an independent educational companion, not an official publication of the author.

## What is exact and what is a toy

### Exact

Every number about the paper comes from the paper and is labelled with its table, figure, section or appendix. These are in `paper-data.js`.

One number comes from the release rather than the paper: 0.9695, the stored headline in `code/README.md`. It is marked as such.

Derived values are labelled "book's calculation". They include:
- the expected overlap of independent errors;
- the chance agreement implied by Table 9;
- the diagonal mean of Figure 2.

### Toy

**World.** 80 companies × 6 human posts. Each company has its own Dirichlet "house style". Each human post gets five mirrors from toy writers. A writer tilts the human pretraining distribution toward a shared reward and its own fingerprint, at its own temperature.

**Reader.** A simulated reader answers 24 questions, each with a known error rate. Three are built to fail the reliability filter, and two depend on markdown.

**The study.** The paper's rules throughout:
- five scoring runs;
- the reliability and format filters;
- 70/15/15 company-disjoint splits;
- a grid on validation, then a refit on train + val;
- 2,000 company-bootstrap resamples;
- 20 SHAP refits and 5 label shuffles for the core;
- 25-NN rarity.

The toy runs in node (`_work/runexp.js`, seed 19, 380 s) and, smaller, in the page.

**Toy results** (426 test posts from 12 companies):

| Result | Toy |
|---|---|
| Structural macro-F1 | 91.5 (CI 87.7–95.2) |
| Style macro-F1 | 81.0 (gap 10.5, CI 1.8 to 19.8) |
| Structural after rewording | 87.8 |
| Style after rewording | 13.0 |
| Six-way accuracy | 74.2% |
| Rarity, human / AI | 0.873 / 0.426 (d = 2.28) |
| Gold κ (human–human) | 0.944 |

Toy style collapses under rewording because the toy rewording removes stock phrases. The paper's style features lost only one point, and the book says so where the numbers appear.

**Checked against reference libraries.** `_work/parity.py` compares `ml.js` with xgboost 3.2.0, shap, scikit-learn 1.9.1 and krippendorff, and all pass:
- boosted-tree margins: within 10⁻⁶ of xgboost (binary and six-way);
- TreeSHAP: exactly equal to shap, and within 4·10⁻⁷ of xgboost's own;
- AP, AUC, κ and macro-F1: exact;
- 25-NN distances: within 10⁻⁸;
- α: the release's formula exactly, and within 6·10⁻⁴ of the package's textbook form.
