/* paper-data.js: every number the book quotes from Wang et al., "Self-Consistency Improves Chain of Thought Reasoning in Language Models",
   ICLR 2023, arXiv:2203.11171v4. Typed from the paper; Tables 6, 7 and 10 checked against the rendered pages. ± = standard deviation over 10 runs.
   Figure curves (Fig. 2–8) are not here: the paper prints them only as plots, and the book quotes no value read off a plot. */
window.PD = {
  // Table 1: PaLM-540B, 40 sampled paths, different ways to aggregate them
  t1: {
    cols: ['GSM8K', 'MultiArith', 'AQuA', 'SVAMP', 'CSQA', 'ARC-c'],
    rows: [
      { name: 'Greedy decode', v: [56.5, 94.7, 35.8, 79.0, 79.0, 85.2] },
      { name: 'Weighted avg (unnormalized)', v: [56.3, 90.5, 35.8, 73.0, 74.8, 82.3] },
      { name: 'Weighted avg (normalized)', v: [22.1, 59.7, 15.7, 40.5, 52.1, 51.7] },
      { name: 'Weighted sum (unnormalized)', v: [59.9, 92.2, 38.2, 76.2, 76.2, 83.5] },
      { name: 'Weighted sum (normalized)', v: [74.1, 99.3, 48.0, 86.8, 80.7, 88.7] },
      { name: 'Unweighted sum (majority vote)', v: [74.4, 99.3, 48.3, 86.6, 80.7, 88.7], sd: [0.1, 0.0, 0.5, 0.1, 0.1, 0.1] }
    ]
  },
  models: [
    { key: 'ul2', name: 'UL2-20B', params: 20e9, samp: 'T = 0.5, top-k 40' },
    { key: 'cd1', name: 'GPT-3 code-davinci-001', params: 175e9, samp: 'T = 0.7, no top-k' },
    { key: 'cd2', name: 'GPT-3 code-davinci-002', params: 175e9, samp: 'T = 0.7, no top-k' },
    { key: 'lamda', name: 'LaMDA-137B', params: 137e9, samp: 'T = 0.5, top-k 40' },
    { key: 'palm', name: 'PaLM-540B', params: 540e9, samp: 'T = 0.7, top-k 40' }
  ],
  // Table 2: arithmetic. cot = chain-of-thought prompting with greedy decoding; sc = self-consistency (40 paths). Previous SoTA with footnote letters.
  t2: {
    cols: ['AddSub', 'MultiArith', 'ASDiv', 'AQuA', 'SVAMP', 'GSM8K'],
    sota: ['94.9 (a)', '60.5 (a)', '75.3 (b)', '37.9 (c)', '57.4 (d)', '35 (e) / 55 (g)'],
    ul2: { cot: [18.2, 10.7, 16.9, 23.6, 12.6, 4.1], sc: [24.8, 15.0, 21.5, 26.9, 19.4, 7.3] },
    lamda: { cot: [52.9, 51.8, 49.0, 17.7, 38.9, 17.1], sc: [63.5, 75.7, 58.2, 26.8, 53.3, 27.7] },
    palm: { cot: [91.9, 94.7, 74.0, 35.8, 79.0, 56.5], sc: [93.7, 99.3, 81.9, 48.3, 86.6, 74.4] },
    cd1: { cot: [57.2, 59.5, 52.7, 18.9, 39.8, 14.6], sc: [67.8, 82.7, 61.9, 25.6, 54.5, 23.4] },
    cd2: { cot: [89.4, 96.2, 80.1, 39.8, 75.8, 60.1], sc: [91.6, 100.0, 87.8, 52.0, 86.8, 78.0] }
  },
  // Table 3: commonsense and symbolic. Letter (4) and Coinflip (4): prompts show 2 letters / 2 flips, tests use 4 (out of distribution).
  t3: {
    cols: ['CSQA', 'StrategyQA', 'ARC-e', 'ARC-c', 'Letter (4)', 'Coinflip (4)'],
    sota: ['91.2', '73.9', '86.4', '75.0', 'N/A', 'N/A'],
    ul2: { cot: [51.4, 53.3, 61.6, 42.9, 0.0, 50.4], sc: [55.7, 54.9, 69.8, 49.5, 0.0, 50.5] },
    lamda: { cot: [57.9, 65.4, 75.3, 55.1, 8.2, 72.4], sc: [63.1, 67.8, 79.3, 59.8, 8.2, 73.5] },
    palm: { cot: [79.0, 75.3, 95.3, 85.2, 65.8, 88.2], sc: [80.7, 81.6, 96.4, 88.7, 70.8, 91.2] },
    cd1: { cot: [46.6, 56.7, 63.1, 43.1, 7.8, 71.4], sc: [54.9, 61.7, 72.1, 53.7, 10.0, 75.9] },
    cd2: { cot: [79.0, 73.4, 94.0, 83.6, 70.4, 99.0], sc: [81.5, 79.8, 96.0, 87.5, 73.4, 99.5] }
  },
  // Abstract: headline gains (PaLM-540B or code-davinci-002, best of Tables 2–3)
  gains: [['GSM8K', 17.9], ['SVAMP', 11.0], ['AQuA', 12.2], ['StrategyQA', 6.4], ['ARC-challenge', 3.9]],
  // Table 5: PaLM-540B on tasks where chain of thought can hurt. HotpotQA: exact match / F1.
  t5: {
    cols: ['ANLI R1', 'ANLI R2', 'ANLI R3', 'e-SNLI', 'RTE', 'BoolQ', 'HotpotQA EM', 'HotpotQA F1'],
    rows: [
      { name: 'Standard prompting (no CoT)', v: [69.1, 55.8, 55.8, 85.8, 84.8, 71.3, 27.1, 36.8] },
      { name: 'CoT prompting', v: [68.8, 58.9, 60.6, 81.0, 79.1, 74.2, 28.9, 39.8] },
      { name: 'Self-consistency', v: [78.5, 64.5, 63.4, 88.4, 86.3, 78.4, 33.8, 44.6] }
    ]
  },
  // Table 6: UL2-20B, beam search vs self-consistency. Columns: beam size / number of paths.
  t6: {
    sizes: [1, 5, 10, 20, 40],
    AQuA: { beam: [23.6, 19.3, 16.1, 15.0, 10.2], scBeam: [[23.6, null], [19.8, 0.3], [21.2, 0.7], [24.6, 0.4], [24.2, 0.5]], scSample: [[19.7, 2.5], [24.9, 2.6], [25.3, 1.8], [26.7, 1.0], [26.9, 0.5]] },
    MultiArith: { beam: [10.7, 12.0, 11.3, 11.0, 10.5], scBeam: [[10.7, null], [11.8, 0.0], [11.4, 0.1], [12.3, 0.1], [10.8, 0.1]], scSample: [[9.5, 1.2], [11.3, 1.2], [12.3, 0.8], [13.7, 0.9], [14.7, 0.3]] }
  },
  // Table 7: LaMDA-137B, ensembles of prompts vs self-consistency
  t7: {
    cols: ['GSM8K', 'MultiArith', 'SVAMP', 'ARC-e', 'ARC-c'],
    rows: [
      { name: 'CoT (greedy)', v: [17.1, 51.8, 38.9, 75.3, 55.1] },
      { name: 'Ensemble (3 sets of prompts)', v: [18.6, 57.1, 42.1, 76.6, 57.0], sd: [0.5, 0.7, 0.6, 0.1, 0.2] },
      { name: 'Ensemble (40 prompt permutations)', v: [19.2, 60.9, 42.7, 76.9, 57.0], sd: [0.1, 0.2, 0.1, 0.1, 0.1] },
      { name: 'Self-consistency (40 paths)', v: [27.7, 75.7, 53.3, 79.3, 59.8], sd: [0.2, 0.3, 0.2, 0.3, 0.2] }
    ]
  },
  // Table 8: GSM8K, imperfect prompts, equations, zero-shot CoT
  t8: [
    { model: 'LaMDA-137B', name: 'Prompt with correct chain of thought', v: 17.1 },
    { model: 'LaMDA-137B', name: 'Prompt with imperfect chain of thought', v: 14.9 },
    { model: 'LaMDA-137B', name: '+ self-consistency (40 paths)', v: 23.4 },
    { model: 'LaMDA-137B', name: 'Prompt with equations', v: 5.0 },
    { model: 'LaMDA-137B', name: '+ self-consistency (40 paths)', v: 6.5 },
    { model: 'PaLM-540B', name: 'Zero-shot CoT (Kojima et al., 2022)', v: 43.0 },
    { model: 'PaLM-540B', name: '+ self-consistency (40 paths)', v: 69.2 }
  ],
  // Table 9: PaLM-540B GSM8K, three hand-written prompt sets
  t9: { sets: ['Prompt set 1 (main text)', 'Prompt set 2', 'Prompt set 3'], cot: [56.5, 54.6, 54.0], sc: [74.4, 72.1, 70.4] },
  // Table 10: GSM8K, ensembles of different models (greedy, majority vote over models; 10 runs)
  t10: [
    { name: 'PaLM-540B greedy', v: 56.5 }, { name: 'PaLM-540B self-consistency', v: 74.4 },
    { name: 'LaMDA-137B + PaLM-540B', v: 36.9, sd: 0.5 }, { name: 'PaLM-540B + GPT-3 (code-davinci-001)', v: 36.6, sd: 0.4 },
    { name: 'LaMDA-137B + GPT-3 (code-davinci-001)', v: 16.0, sd: 0.8 }, { name: 'LaMDA-137B + PaLM-540B + GPT-3', v: 33.3, sd: 0.7 }
  ],
  // Table 11: PaLM-540B GSM8K, combining self-consistency with other ensembles (×40 each)
  t11: [
    { name: 'Different sets of prompts (×40)', v: 58.9 }, { name: 'Prompt permutation (×40)', v: 59.6 }, { name: 'Self-consistency (×40)', v: 74.4 },
    { name: 'Self-consistency + different sets of prompts (×40)', v: 75.4 }, { name: 'Self-consistency + prompt permutation (×40)', v: 73.8 }
  ],
  // §3.1 / App. A.2 setup facts
  setup: { paths: 40, runs: 10, exArith: 8, exCommon: '4–7', gpt3MaxTokens: 128 }
};
