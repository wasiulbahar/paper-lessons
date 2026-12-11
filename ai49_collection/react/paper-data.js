/* paper-data.js: numbers from the paper (Yao et al., ICLR 2023, arXiv 2210.03629v3, CC BY 4.0), keyed by where they appear.
   Nothing here is computed; computed values live in the widgets and are labelled there. */
window.PD = {
  // Table 1: PaLM-540B prompting, HotpotQA (exact match) and Fever (accuracy)
  t1: [
    { m: 'Standard', hq: 28.7, fv: 57.1, g: 'none' },
    { m: 'CoT', hq: 29.4, fv: 56.3, g: 'reason' },
    { m: 'CoT-SC', hq: 33.4, fv: 60.4, g: 'reason' },
    { m: 'Act', hq: 25.7, fv: 58.9, g: 'act' },
    { m: 'ReAct', hq: 27.4, fv: 60.9, g: 'both' },
    { m: 'CoT-SC → ReAct', hq: 34.2, fv: 64.6, g: 'combo' },
    { m: 'ReAct → CoT-SC', hq: 35.1, fv: 62.0, g: 'combo' }
  ],
  t1sota: { hq: 67.5, fv: 89.5 },
  t1wang: { Standard: 27.1, CoT: 28.9, 'CoT-SC': 33.8 },  // footnote a: HotpotQA EM in Wang et al. (2022b)
  // Table 2: success and failure modes on HotpotQA, 50 sampled trajectories per cell (200 in all), share of each cell
  t2: {
    success: [
      { k: 'True positive', d: 'Correct reasoning trace and facts', ra: 94, cot: 86 },
      { k: 'False positive', d: 'Hallucinated reasoning trace or facts', ra: 6, cot: 14 }
    ],
    failure: [
      { k: 'Reasoning error', d: 'Wrong reasoning trace (including failing to recover from repetitive steps)', ra: 47, cot: 16 },
      { k: 'Search result error', d: 'Search return empty or does not contain useful information', ra: 23, cot: null },
      { k: 'Hallucination', d: 'Hallucinated reasoning trace or facts', ra: 0, cot: 56 },
      { k: 'Label ambiguity', d: 'Right prediction but did not match the label precisely', ra: 29, cot: 28 }
    ]
  },
  // Table 3: ALFWorld task-specific success rates (%)
  t3cols: ['Pick', 'Clean', 'Heat', 'Cool', 'Look', 'Pick 2', 'All'],
  t3: [
    { m: 'Act (best of 6)', v: [88, 42, 74, 67, 72, 41, 45] },
    { m: 'ReAct (avg)', v: [65, 39, 83, 76, 55, 24, 57] },
    { m: 'ReAct (best of 6)', v: [92, 58, 96, 86, 78, 41, 71] },
    { m: 'ReAct-IM (avg)', v: [55, 59, 60, 55, 23, 24, 48] },
    { m: 'ReAct-IM (best of 6)', v: [62, 68, 87, 57, 39, 33, 53] },
    { m: 'BUTLERg (best of 8)', v: [33, 26, 70, 76, 17, 12, 22] },
    { m: 'BUTLER (best of 8)', v: [46, 39, 74, 100, 22, 24, 37] }
  ],
  // Table 4: WebShop score and success rate (SR)
  t4: [
    { m: 'Act', score: 62.3, sr: 30.1 },
    { m: 'ReAct', score: 66.6, sr: 40.0 },
    { m: 'IL', score: 59.9, sr: 29.1 },
    { m: 'IL+RL', score: 62.4, sr: 28.7 },
    { m: 'Human Expert', score: 82.1, sr: 59.6 }
  ],
  // Table 5: ReAct prompting, PaLM-540B vs GPT-3 (text-davinci-002, greedy)
  t5: { hq: { palm: 29.4, gpt3: 30.8 }, alf: { palm: 70.9, gpt3: 78.4 } },
  // the released code's README (ysymyth/ReAct @6bdb3a1): 500 random dev examples each
  readme: { palm: { hq: 29.4, fv: 62.2, alf: 70.9, ws: 40 }, gpt3: { hq: 30.4, fv: 54, alf: 78.4, ws: 35.8 } },
  setup: {
    exemplars: { hq: 6, fv: 3 },        // §3.2: ReAct-format trajectories written by hand
    sc: { n: 21, T: 0.7 },               // §3.2: CoT-SC samples and temperature
    steps: { hq: 7, fv: 5 },             // §3.2: step limits for ReAct → CoT-SC
    stepShare: { hq: 0.84, fv: 1.33 },   // fn 3: % of correct trajectories that use that many steps
    search: 5,                           // §3.1: search returns the first 5 sentences
    ft: { traj: 3000, batch: 64, steps8: { ra: 4000, std: 2000 }, steps62: { ra: 4000, std: 1000 } },  // §3.2, App. B.1
    alf: { games: 134, types: 6, prompts: 6, butler: 1e5 },  // §4
    ws: { products: 1.18e6, instr: 12000, test: 500, il: 1012, rl: 10587 },  // §4
    gain: { lo: 33, hi: 90, avg: 62 }    // §4: relative gain of ReAct over Act across the six trials
  }
};
