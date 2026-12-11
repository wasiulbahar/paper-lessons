/* paper-data.js: numbers transcribed from Wei et al., "Chain-of-Thought Prompting Elicits Reasoning in Large Language Models"
   (NeurIPS 2022; arXiv:2201.11903v6), Appendix B Tables 1–7, Appendix D, Figure 9, Table 12 and the main text (window.PD).
   Every number is accuracy (solve rate) in %. [standard, chain of thought] pairs unless noted. */
(function (root) {
  'use strict';
  const PD = root.PD = {};
  // model families and sizes (§3.1). GPT-3 = InstructGPT text-ada/babbage/curie/davinci-002 ("presumably" these sizes, §3.1)
  PD.FAMILIES = [
    { name: 'LaMDA', sizes: ['420M', '2B', '8B', '68B', '137B'], b: [0.42, 2, 8, 68, 137] },
    { name: 'GPT', sizes: ['350M', '1.3B', '6.7B', '175B'], b: [0.35, 1.3, 6.7, 175] },
    { name: 'PaLM', sizes: ['8B', '62B', '540B'], b: [8, 62, 540] },
    { name: 'UL2', sizes: ['20B'], b: [20] },
    { name: 'Codex', sizes: ['–'], b: [null] }
  ];
  // Table 2 (the text in §3.1 says LaMDA 422M; Table 2 prints 420M)
  PD.ARITH = ['GSM8K', 'SVAMP', 'ASDiv', 'AQuA', 'MAWPS'];
  PD.T2 = {
    'UL2 20B': [[4.1, 4.4], [10.1, 12.5], [16.0, 16.9], [20.5, 23.6], [16.6, 19.1]],
    'LaMDA 420M': [[2.6, 0.4], [2.5, 1.6], [3.2, 0.8], [23.5, 8.3], [3.2, 0.9]],
    'LaMDA 2B': [[3.6, 1.9], [3.3, 2.4], [4.1, 3.8], [22.9, 17.7], [3.9, 3.1]],
    'LaMDA 8B': [[3.2, 1.6], [4.3, 3.4], [5.9, 5.0], [22.8, 18.6], [5.3, 4.8]],
    'LaMDA 68B': [[5.7, 8.2], [13.6, 18.8], [21.8, 23.1], [22.3, 20.2], [21.6, 30.6]],
    'LaMDA 137B': [[6.5, 14.3], [29.5, 37.5], [40.1, 46.6], [25.5, 20.6], [43.2, 57.9]],
    'GPT 350M': [[2.2, 0.5], [1.4, 0.8], [2.1, 0.8], [18.1, 8.7], [2.4, 1.1]],
    'GPT 1.3B': [[2.4, 0.5], [1.5, 1.7], [2.6, 1.4], [12.6, 4.3], [3.1, 1.7]],
    'GPT 6.7B': [[4.0, 2.4], [6.1, 3.1], [8.6, 3.6], [15.4, 13.4], [8.8, 3.5]],
    'GPT 175B': [[15.6, 46.9], [65.7, 68.9], [70.3, 71.3], [24.8, 35.8], [72.7, 87.1]],
    'Codex': [[19.7, 63.1], [69.9, 76.4], [74.0, 80.4], [29.5, 45.3], [78.7, 92.6]],
    'PaLM 8B': [[4.9, 4.1], [15.1, 16.8], [23.7, 25.2], [19.3, 21.7], [26.2, 30.5]],
    'PaLM 62B': [[9.6, 29.9], [48.2, 46.7], [58.7, 61.9], [25.6, 22.4], [61.8, 80.3]],
    'PaLM 540B': [[17.9, 56.9], [69.4, 79.0], [72.1, 73.9], [25.2, 35.8], [79.2, 93.3]]
  };
  // Table 1: prior best (finetuning) and chain of thought + external calculator
  PD.PRIOR = { GSM8K: 55, SVAMP: 57.4, ASDiv: 75.3, AQuA: 37.9, MAWPS: 88.4 };
  PD.PRIOR_SRC = { GSM8K: 'Cobbe et al. (2021)', SVAMP: 'Pi et al. (2022)', ASDiv: 'Lan et al. (2021)', AQuA: 'Piękos et al. (2021)', MAWPS: 'Pi et al. (2022)' };
  PD.CALC = {
    'UL2 20B': [6.9, 28.3, 34.3, 23.6, 42.7],
    'LaMDA 137B': [17.8, 42.1, 53.4, 20.6, 69.3],
    'GPT 175B': [49.6, 70.3, 71.1, 35.8, 87.5],
    'Codex': [65.4, 77.0, 80.0, 45.3, 93.3],
    'PaLM 540B': [58.6, 79.8, 72.6, 35.8, 93.5]
  };
  // Table 3: MAWPS subsets
  PD.MAWPS = ['SingleOp', 'SingleEq', 'AddSub', 'MultiArith'];
  PD.T3 = {
    'UL2 20B': [[24.9, 27.2], [18.0, 20.2], [18.5, 18.2], [5.0, 10.7]],
    'LaMDA 420M': [[2.8, 1.0], [2.4, 0.4], [1.9, 0.7], [5.8, 1.5]],
    'LaMDA 2B': [[4.6, 4.1], [2.4, 3.3], [2.7, 3.2], [5.8, 1.8]],
    'LaMDA 8B': [[8.0, 7.0], [4.5, 4.4], [3.4, 5.2], [5.2, 2.4]],
    'LaMDA 68B': [[36.5, 40.8], [23.9, 26.0], [17.3, 23.2], [8.7, 32.4]],
    'LaMDA 137B': [[73.2, 76.2], [48.8, 58.7], [43.0, 51.9], [7.6, 44.9]],
    'GPT 350M': [[3.2, 1.8], [2.0, 0.2], [2.0, 1.5], [2.3, 0.8]],
    'GPT 1.3B': [[5.3, 3.0], [2.4, 1.6], [2.3, 1.5], [2.2, 0.5]],
    'GPT 6.7B': [[13.5, 3.9], [8.7, 4.9], [8.6, 2.5], [4.5, 2.8]],
    'GPT 175B': [[90.9, 88.8], [82.7, 86.6], [83.3, 81.3], [33.8, 91.7]],
    'Codex': [[93.1, 91.8], [86.8, 93.1], [90.9, 89.1], [44.0, 96.2]],
    'PaLM 8B': [[41.8, 46.6], [29.5, 28.2], [29.4, 31.4], [4.2, 15.8]],
    'PaLM 62B': [[87.9, 85.6], [77.2, 83.5], [74.7, 78.2], [7.3, 73.7]],
    'PaLM 540B': [[94.1, 94.1], [86.5, 92.3], [93.9, 91.9], [42.2, 94.7]]
  };
  // Table 4: commonsense
  PD.COMMON = ['CSQA', 'StrategyQA', 'Date', 'Sports', 'SayCan'];
  PD.T4 = {
    'UL2 20B': [[34.2, 51.4], [59.0, 53.3], [13.5, 14.0], [57.9, 65.3], [20.0, 41.7]],
    'LaMDA 420M': [[20.1, 19.2], [46.4, 24.9], [1.9, 1.6], [50.0, 49.7], [7.5, 7.5]],
    'LaMDA 2B': [[20.2, 19.6], [52.6, 45.2], [8.0, 6.8], [49.3, 57.5], [8.3, 8.3]],
    'LaMDA 8B': [[19.0, 20.3], [54.1, 46.8], [9.5, 5.4], [50.0, 52.1], [28.3, 33.3]],
    'LaMDA 68B': [[37.0, 44.1], [59.6, 62.2], [15.5, 18.6], [55.2, 77.5], [35.0, 42.5]],
    'LaMDA 137B': [[53.6, 57.9], [62.4, 65.4], [21.5, 26.8], [59.5, 85.8], [43.3, 46.6]],
    'GPT 350M': [[14.7, 15.2], [20.6, 0.9], [4.3, 0.9], [33.8, 41.6], [12.5, 0.8]],
    'GPT 1.3B': [[12.0, 19.2], [45.8, 35.7], [4.0, 1.4], [0.0, 26.9], [20.8, 9.2]],
    'GPT 6.7B': [[19.0, 24.0], [53.6, 50.0], [8.9, 4.9], [0.0, 4.4], [17.5, 35.0]],
    'GPT 175B': [[79.5, 73.5], [65.9, 65.4], [43.8, 52.1], [69.6, 82.4], [81.7, 87.5]],
    'Codex': [[82.3, 77.9], [67.1, 73.2], [49.0, 64.8], [71.7, 98.5], [85.8, 88.3]],
    'PaLM 8B': [[19.8, 24.9], [55.6, 53.5], [12.9, 13.1], [55.1, 75.2], [34.2, 40.0]],
    'PaLM 62B': [[65.4, 68.1], [58.4, 63.4], [29.8, 44.7], [72.1, 93.6], [65.8, 70.0]],
    'PaLM 540B': [[78.1, 79.9], [68.6, 77.8], [49.0, 65.3], [80.5, 95.4], [80.8, 91.7]]
  };
  // §4: prior best StrategyQA 69.4, an unaided sports enthusiast 84 (Figure 7 also marks human and prior best lines)
  PD.COMMON_REF = { StrategyQA: { prior: 69.4 }, Sports: { human: 84 } };
  // Table 5: symbolic (LaMDA and PaLM only; [standard, CoT] for in-domain 2, OOD 3, OOD 4)
  PD.SYMB = ['Letter concat: 2', 'Letter concat: OOD 3', 'Letter concat: OOD 4', 'Coin flip: 2', 'Coin flip: OOD 3', 'Coin flip: OOD 4'];
  PD.T5 = {
    'UL2 20B': [[0.6, 18.8], [0.0, 0.2], [0.0, 0.0], [70.4, 67.1], [51.6, 52.2], [48.7, 50.4]],
    'LaMDA 420M': [[0.3, 1.6], [0.0, 0.0], [0.0, 0.0], [52.9, 49.6], [50.0, 50.5], [49.5, 49.1]],
    'LaMDA 2B': [[2.3, 6.0], [0.0, 0.0], [0.0, 0.0], [54.9, 55.3], [47.4, 48.7], [49.8, 50.2]],
    'LaMDA 8B': [[1.5, 11.5], [0.0, 0.0], [0.0, 0.0], [52.9, 55.5], [48.2, 49.6], [51.2, 50.6]],
    'LaMDA 68B': [[4.4, 52.0], [0.0, 0.8], [0.0, 2.5], [56.2, 83.2], [50.4, 69.1], [50.9, 59.6]],
    'LaMDA 137B': [[5.8, 77.5], [0.0, 34.4], [0.0, 13.5], [49.0, 99.6], [50.7, 91.0], [49.1, 74.5]],
    'PaLM 8B': [[2.6, 18.8], [0.0, 0.0], [0.0, 0.2], [60.0, 74.4], [47.3, 57.1], [50.9, 51.8]],
    'PaLM 62B': [[6.8, 85.0], [0.0, 59.6], [0.0, 13.4], [91.4, 96.8], [43.9, 91.0], [38.3, 72.4]],
    'PaLM 540B': [[7.6, 99.4], [0.2, 94.8], [0.0, 63.0], [98.1, 100.0], [49.3, 98.6], [54.8, 90.2]]
  };
  // Table 6 (LaMDA 137B; mean ± sd over five exemplar orders). The PDF text layer prints each row's numbers one line below its
  // label; the assignment here follows the table's visual layout, confirmed by App. A.2 (coin flip: annotator C 71.4).
  PD.T6COLS = ['GSM8K', 'SVAMP', 'ASDiv', 'MAWPS'];
  PD.T6 = [
    ['Standard prompting', [6.5, 0.4], [29.5, 0.6], [40.1, 0.6], [43.2, 0.9]],
    ['Chain-of-thought prompting', [14.3, 0.4], [36.7, 0.4], [46.6, 0.7], [57.9, 1.5]],
    ['Equation only', [5.4, 0.2], [35.1, 0.4], [45.9, 0.6], [50.1, 1.0]],
    ['Variable compute only', [6.4, 0.3], [28.0, 0.6], [39.4, 0.4], [41.3, 1.1]],
    ['Reasoning after answer', [6.1, 0.4], [30.7, 0.9], [38.6, 0.6], [43.6, 1.0]],
    ['Different annotator (B)', [15.5, 0.6], [35.2, 0.4], [46.5, 0.4], [58.2, 1.0]],
    ['Different annotator (C)', [17.6, 1.0], [37.5, 2.0], [48.7, 0.7], [60.1, 2.0]],
    ['Intentionally concise style', [11.1, 0.3], [38.7, 0.8], [48.0, 0.3], [59.6, 0.7]],
    ['Exemplars from GSM8K (α)', [12.6, 0.6], [32.8, 1.1], [44.1, 0.9], [53.9, 1.1]],
    ['Exemplars from GSM8K (β)', [12.7, 0.5], [34.8, 1.1], [46.9, 0.6], [60.9, 0.8]],
    ['Exemplars from GSM8K (γ)', [12.6, 0.7], [35.6, 0.5], [44.4, 2.6], [54.2, 4.7]]
  ];
  // Table 7 (LaMDA 137B; SayCan with PaLM). No equation-only row.
  PD.T7COLS = ['Date', 'Sports', 'SayCan', 'Concat', 'Coin'];
  PD.T7 = [
    ['Standard prompting', [21.5, 0.6], [59.5, 3.0], [80.8, 1.8], [5.8, 0.6], [49.0, 2.1]],
    ['Chain-of-thought prompting', [26.8, 2.1], [85.8, 1.8], [91.7, 1.4], [77.5, 3.8], [99.6, 0.3]],
    ['Variable compute only', [21.3, 0.7], [61.6, 2.2], [74.2, 2.3], [7.2, 1.6], [50.7, 0.7]],
    ['Reasoning after answer', [20.9, 1.0], [63.0, 2.0], [83.3, 0.6], [0.0, 0.0], [50.2, 0.5]],
    ['Different annotator (B)', [27.4, 1.7], [75.4, 2.7], [88.3, 1.4], [76.0, 1.9], [77.5, 7.9]],
    ['Different annotator (C)', [25.5, 2.5], [81.1, 3.6], [85.0, 1.8], [68.1, 2.2], [71.4, 11.1]]
  ];
  // Table 12: evaluation set sizes
  PD.T12 = [['GSM8K', 1319], ['SVAMP', 1000], ['ASDiv', 2096], ['AQuA', 254], ['MAWPS: SingleOp', 562], ['MAWPS: SingleEq', 508], ['MAWPS: AddSub', 395], ['MAWPS: MultiArith', 600]];
  // §3.2 and App. D: manual analysis of LaMDA 137B on GSM8K
  PD.D1 = { n: 50, correctLogic: 49, byChance: 1, minor: 5 };          // of 50 correct answers (App. D.1)
  PD.D2 = { n: 50, calculator: 8, symbol: 16, oneStep: 22, major: 54, majorN: 27, incoherentOfMajor: 8, calcAlso: 34 };   // % of 50 wrong answers (App. D.2)
  // Figure 9 (App. A.1): errors of PaLM 62B and how many PaLM 540B fixes
  PD.FIG9 = [['Semantic understanding', 20, 6], ['One step missing', 18, 12], ['Other', 7, 4]];
  // headline numbers
  PD.HEAD = { gsm8kPaLM: [17.9, 56.9], gsm8kPrior: 55, gsm8kPaLMcalc: 58.6, sports: [95.4, 84], strategyqa: [75.6, 69.4], sst2: [54.3, 93.4] };
})(typeof window !== 'undefined' ? window : globalThis);
