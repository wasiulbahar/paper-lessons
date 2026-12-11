/* paper-data.js: every number from the paper that the widgets use (arXiv:2303.11366v4, CC BY 4.0), with where it is printed.
   Curves in Figures 3, 4 and 6 are not printed as numbers; the widgets draw those from the released logs (realruns.js). */
window.PD = {
  /* Table 1: pass@1 (%) */
  t1: [
    { b: 'HumanEval (PY)', prev: 65.8, prevBy: 'CodeT + GPT-3.5', sota: 80.1, sotaBy: 'GPT-4', refl: 91.0, log: ['he_py_base', 'he_py_refl'] },
    { b: 'HumanEval (RS)', prev: null, sota: 60.0, sotaBy: 'GPT-4', refl: 68.0, log: ['he_rs_base', 'he_rs_refl'] },
    { b: 'MBPP (PY)', prev: 67.7, prevBy: 'CodeT + Codex', sota: 80.1, sotaBy: 'GPT-4', refl: 77.1, log: ['mbpp_py_base', 'mbpp_py_refl'] },
    { b: 'MBPP (RS)', prev: null, sota: 70.9, sotaBy: 'GPT-4', refl: 75.4, log: ['mbpp_rs_base', 'mbpp_rs_refl'] },
    { b: 'Leetcode Hard (PY)', prev: null, sota: 7.5, sotaBy: 'GPT-4', refl: 15.0, log: ['lc_py_base', 'lc_py_refl'] }
  ],
  /* Table 2: base and Reflexion accuracy, and the four outcomes of the model's own tests on its first implementation */
  t2: [
    { b: 'HumanEval (PY)', base: 0.80, refl: 0.91, tp: 0.99, fn: 0.40, fp: 0.01, tn: 0.60 },
    { b: 'MBPP (PY)', base: 0.80, refl: 0.77, tp: 0.84, fn: 0.59, fp: 0.16, tn: 0.41 },
    { b: 'HumanEval (RS)', base: 0.60, refl: 0.68, tp: 0.87, fn: 0.37, fp: 0.13, tn: 0.63 },
    { b: 'MBPP (RS)', base: 0.71, refl: 0.75, tp: 0.84, fn: 0.51, fp: 0.16, tn: 0.49 }
  ],
  fpRate: { he: 1.4, mbpp: 16.3 },          // §4.3 text: false positive test execution rate (%)
  baseText: { he: 82, mbpp: 80 },           // §4.3 text: "baseline pass@1 accuracies ... 82% and 80%"
  /* Table 3: HumanEval Rust, 50 hardest, GPT-4 */
  t3: [
    { a: 'Base model', tests: false, sr: false, acc: 0.60, log: 'he_rs_base' },
    { a: 'Test generation omission', tests: false, sr: true, acc: 0.52, log: 'he_rs_notests' },
    { a: 'Self-reflection omission', tests: true, sr: false, acc: 0.60, log: 'he_rs_norefl' },
    { a: 'Reflexion', tests: true, sr: true, acc: 0.68, log: 'he_rs_refl' }
  ],
  /* Table 4: HumanEval Python with starchat-beta, average over 8 trials */
  t4: { base: 0.26, baseSd: 0.00481, refl: 0.26, reflSd: 0.00305 },
  /* Table 5: 100 HotpotQA questions, pass@1 */
  t5: [
    { m: 'CoT (GT) + text-davinci-003', base: 0.60, refl: 0.77 },
    { m: 'CoT (GT) + gpt-3.5-turbo', base: 0.57, refl: 0.71 },
    { m: 'CoT (GT) + gpt-4', base: 0.68, refl: 0.80 },
    { m: 'ReAct + text-davinci-003', base: 0.30, refl: 0.55 },
    { m: 'ReAct + gpt-3.5-turbo', base: 0.26, refl: 0.38 },
    { m: 'ReAct + gpt-4', base: 0.39, refl: 0.51 }
  ],
  /* facts in the text */
  alf: { envs: 134, solved: 130, trials: 12, gain: 22, halluc: 22, maxActions: 30, repeat: 3, omega: 3, stallTrials: [6, 7] },   // §4.1
  hot: { questions: 100, gain: 20, gtWrong: 39, gtGain: 14, epmGain: 8, cotShots: 6, reactShots: 2, reflShots: 2, omega: 3, T: 0.7, stopAfter: 3 },   // §4.2
  prog: { heGain: 11, maxTests: 6, omega: 1, leet: 40, langs: 19, cutoff: 'October 8, 2022' },   // §1, §4.3
  web: { envs: 100, trials: 4 },            // App. B.1
  omega: [1, 3]                              // §3: memory bounded to Ω experiences, usually 1-3
};
