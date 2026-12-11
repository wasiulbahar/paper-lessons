/* paper-data.js: numbers from the paper (Yao et al., NeurIPS 2023, arXiv 2305.10601v2, CC BY 4.0), keyed by where they appear.
   Nothing here is computed; numbers recomputed from the released logs live in realruns.js and are labelled in the widgets. */
window.PD = {
  // Table 2: Game of 24, success over the 100 test games (ranks 901-1,000)
  t2: [
    { m: 'IO prompt', v: 7.3, g: 'io' },
    { m: 'CoT prompt', v: 4.0, g: 'cot' },
    { m: 'CoT-SC (k=100)', v: 9.0, g: 'cot' },
    { m: 'ToT (b=1)', v: 45, g: 'tot' },
    { m: 'ToT (b=5)', v: 74, g: 'tot' },
    { m: 'IO + Refine (k=10)', v: 27, g: 'io' },
    { m: 'IO (best of 100)', v: 33, g: 'oracle' },
    { m: 'CoT (best of 100)', v: 49, g: 'oracle' }
  ],
  g24: { games: 1362, test: [901, 1000], b: 5, nEval: 3, temp: 0.7, ioShots: 5, cotShots: 5, proposeShots: 1, samples: 100, refineMax: 10,
    firstStepFail: 60, dates: 'May 5-16, 2023', valueMap: { sure: 20, likely: 1, impossible: 0.001 } },
  // Figure 5 and §4.2: Creative Writing, GPT-4 coherency score (1-10, mean of 5 scores) and the blind human comparison
  f5: { io: 6.19, cot: 6.93, tot: 7.56, ioRefine: 7.67, totRefine: 7.91, sd: 0.56, human: { cot: 21, similar: 38, tot: 41 } },
  text: { tasks: 100, k: 5, votes: 5, samples: 10, refineMax: 5 },
  // Table 3: Mini Crosswords, success rate (%) at three levels
  t3: [
    { m: 'IO', l: 38.7, w: 14, g: 0 },
    { m: 'CoT', l: 40.6, w: 15.6, g: 1 },
    { m: 'ToT (ours)', l: 78, w: 60, g: 20 },
    { m: '+best state', l: 82.4, w: 67.5, g: 35 },
    { m: '-prune', l: 65.4, w: 41.5, g: 5 },
    { m: '-backtrack', l: 54.6, w: 20, g: 5 }
  ],
  cross: { games: 156, test: 20, steps: 100, proposals: 5, backtrackSteps: 20, nopruneFound: 4, nopruneNew: 3 },
  // Table 4: zero-shot ToT on easier tasks, GPT-4 (accuracy %)
  t4: [{ m: 'IO', gsm: 51, sqa: 73 }, { m: 'CoT', gsm: 86, sqa: 82 }, { m: 'ToT', gsm: 90, sqa: 83 }],
  // Tables 5 and 6: GPT-4 vs GPT-3.5
  t5: [{ m: 'IO', g4: 7.3, g35: 6 }, { m: 'CoT', g4: 4.0, g35: 3 }, { m: 'ToT', g4: 74, g35: 19 }],
  t6: [{ m: 'IO', g4: 6.19, g35: 4.47 }, { m: 'CoT', g4: 6.93, g35: 5.16 }, { m: 'ToT', g4: 7.56, g35: 6.62 }],
  // App. B.2: mixing models in Game of 24 ToT
  mix: { gen4eval35: 64, gen35eval4: 31 },
  // Tables 7 and 8: cost per case (tokens generated / prompt tokens, US$)
  t7: [{ m: 'IO (best of 100)', gen: 1.8, pr: 1.0, usd: 0.13, s: 33 }, { m: 'CoT (best of 100)', gen: 6.7, pr: 2.2, usd: 0.47, s: 49 }, { m: 'ToT', gen: 5.5, pr: 1.4, usd: 0.74, s: 74 }],
  t8: [{ m: 'IO', gen: 0.9, pr: 0.4, usd: 0.06 }, { m: 'CoT', gen: 0.9, pr: 0.4, usd: 0.07 }, { m: 'ToT', gen: 4, pr: 2.9, usd: 0.32 }],
  totalUsd: 106
};
