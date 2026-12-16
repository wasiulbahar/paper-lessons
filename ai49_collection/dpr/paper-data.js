/* paper-data.js: every number of the paper the widgets use (window.PD), from Karpukhin, Oğuz, Min, Lewis, Wu, Edunov, Chen and Yih (2020),
   "Dense Passage Retrieval for Open-Domain Question Answering", EMNLP 2020, pp. 6769–6781 (arXiv:2004.04906). */
window.PD = {
  /* Abstract and §1 */
  intro: { gainLo: 9, gainHi: 19, dprTop5: 65.2, bm25Top5: 42.9, dprEM: 41.5, orqaEM: 33.3, squadHi: 80, squadLo: 40 },
  /* §3: the retriever */
  model: { M: '21 million', kLo: 20, kHi: 100, d: 768, passWords: 100 },
  /* §3.2: training. Batch B gives B² (question, passage) pairs and B − 1 negatives per question */
  trainCfg: { batch: 128, bm25Neg: 1, epochsLarge: 40, epochsSmall: 100, lr: '10⁻⁵', dropout: 0.1, lambda: 1.1, union: 2000, b: 0.4, k1: 0.9 },
  /* §4.1: the corpus */
  corpus: { dump: 'Dec. 20, 2018', passages: 21015324, words: 100 },
  /* Table 1: number of questions; "Train" = original, "Train used" = after keeping questions whose positive passage was found */
  t1cols: ['Train', 'Train used', 'Dev', 'Test'],
  t1: [
    ['Natural Questions', [79168, 58880, 8757, 3610]],
    ['TriviaQA', [78785, 60413, 8837, 11313]],
    ['WebQuestions', [3417, 2474, 361, 2032]],
    ['CuratedTREC', [1353, 1125, 133, 694]],
    ['SQuAD', [78713, 70096, 8886, 10570]]],
  datasets: ['NQ', 'TriviaQA', 'WQ', 'TREC', 'SQuAD'],
  /* Table 2: top-20 and top-100 retrieval accuracy (%) on the test sets */
  t2: [
    ['None', 'BM25', [59.1, 66.9, 55.0, 70.9, 68.8], [73.7, 76.7, 71.1, 84.1, 80.0]],
    ['Single', 'DPR', [78.4, 79.4, 73.2, 79.8, 63.2], [85.4, 85.0, 81.4, 89.1, 77.2]],
    ['Single', 'BM25 + DPR', [76.6, 79.8, 71.0, 85.2, 71.5], [83.8, 84.5, 80.5, 92.7, 81.3]],
    ['Multi', 'DPR', [79.4, 78.8, 75.0, 89.1, 51.6], [86.0, 84.7, 82.9, 93.9, 67.6]],
    ['Multi', 'BM25 + DPR', [78.0, 79.9, 74.7, 88.5, 66.2], [83.9, 84.4, 82.3, 94.1, 78.6]]],
  /* Table 3: training schemes, NQ dev, top-5 / top-20 / top-100. #N = negatives per question, IB = in-batch */
  t3: [
    ['Random', '7', false, [47.0, 64.3, 77.8]],
    ['BM25', '7', false, [50.0, 63.3, 74.8]],
    ['Gold', '7', false, [42.6, 63.1, 78.3]],
    ['Gold', '7', true, [51.1, 69.1, 80.8]],
    ['Gold', '31', true, [52.1, 70.8, 82.1]],
    ['Gold', '127', true, [55.8, 73.0, 83.1]],
    ['G.+BM25(1)', '31+32', true, [65.0, 77.3, 84.4]],
    ['G.+BM25(2)', '31+64', true, [64.5, 76.4, 84.0]],
    ['G.+BM25(1)', '127+128', true, [65.8, 78.0, 84.9]]],
  /* §5.2: cross-dataset generalisation, top-20 */
  cross: { nqOnWQ: 69.9, nqOnTREC: 86.3, bestWQ: 75.0, bestTREC: 89.1, bm25WQ: 55.0, bm25TREC: 70.9 },
  /* §5.4: run time */
  speed: { dprQps: 995.0, bm25Qps: 23.7, embedHours: 8.8, gpus: 8, faissHours: 8.5, luceneMin: 30, hnswM: 512, efC: 200, efS: 128 },
  /* §6.1: the reader */
  reader: { mTilde: 24, batchLarge: 16, batchSmall: 4, gpus: 8, gpuGB: 32, kMax: 100 },
  /* Table 4: end-to-end exact match (%), test sets; null = not reported */
  t4: [
    ['', 'BM25+BERT', [26.5, 47.1, 17.7, 21.3, 33.2]],
    ['', 'ORQA', [33.3, 45.0, 36.4, 30.1, 20.2]],
    ['', 'HardEM', [28.1, 50.9, null, null, null]],
    ['', 'GraphRetriever', [34.5, 56.0, 36.4, null, null]],
    ['', 'PathRetriever', [32.6, null, null, null, 56.5]],
    ['', 'REALM (Wiki)', [39.2, null, 40.2, 46.8, null]],
    ['', 'REALM (News)', [40.4, null, 40.7, 42.9, null]],
    ['Single', 'BM25', [32.6, 52.4, 29.9, 24.9, 38.1]],
    ['Single', 'DPR', [41.5, 56.8, 34.6, 25.9, 29.8]],
    ['Single', 'BM25+DPR', [39.0, 57.0, 35.2, 28.0, 36.7]],
    ['Multi', 'DPR', [41.5, 56.8, 42.4, 49.4, 24.1]],
    ['Multi', 'BM25+DPR', [38.8, 57.9, 41.1, 50.6, 35.8]]],
  /* §6.2 */
  e2e: { joint: 39.8, latencyMs: 20, orqaPieces: 288, dprTokens: 100, bestK: 50, k10: 40.8, k50: 41.5, orqaK: 5 },
  /* Table 5 (App. A) and Table 6 (App. B): NQ dev, top-1 / 5 / 20 / 100 */
  t5: [['Gold', [44.9, 66.8, 78.1, 85.0]], ['Dist. Sup.', [43.9, 65.3, 77.1, 84.4]]],
  t6: [['DP', 'NLL', [44.9, 66.8, 78.1, 85.0]], ['DP', 'Triplet', [41.6, 65.0, 77.2, 84.5]], ['L2', 'NLL', [43.5, 64.7, 76.1, 83.1]], ['L2', 'Triplet', [42.2, 66.0, 78.1, 84.9]]],
  margin: 1,
  /* App. D: joint training */
  joint: { batch: 16, perQ: 100, passages: 1600, readerPos: 5, readerNeg: 30, readerK: 24 }
};
