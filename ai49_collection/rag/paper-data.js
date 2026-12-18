/* paper-data.js: every number of the paper the widgets use (window.PD), from Lewis, Perez, Piktus, Petroni, Karpukhin, Goyal, Küttler,
   Lewis, Yih, Rocktäschel, Riedel and Kiela (2020), "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks", NeurIPS 2020
   (arXiv:2005.11401). Main text and Tables 1–6 from the NeurIPS version; Appendices A–I and Table 7 from arXiv v4 (12 Apr 2021). */
window.PD = {
  /* §2–§3: models and set-up */
  setup: { docs: '21M', words: 100, dump: 'December 2018', kTrain: [5, 10], bartParams: '400M', bertBase: '110M', index: 'FAISS HNSW' },
  /* Appendix A: test-time settings */
  appA: { qaKTok: 15, qaKSeq: 50, genK: 10, beam: 4 },
  /* Appendix C: training and memory */
  appC: { gpus: 8, gpuMem: '32GB', gpu: 'NVIDIA V100', indexRAM: 100, indexRAMcompressed: 36 },
  /* Appendix G: parameters. "21M 728 dimensional vectors, consisting of 15.3B values" (DPR's vectors have 768 entries) */
  appG: { bert: 110, bart: 406, total: 626, t5_11b: 11000, t5Large: 770, t5LargeNQ: 28.9, ragSeqNQ: 44.5, vecs: 21e6, dim: 728, values: '15.3B' },
  /* Table 1: open-domain QA test exact match. TQA: [standard open-domain test, TQA-Wiki test]; null = not reported */
  t1cols: ['NQ', 'TQA', 'TQA-Wiki', 'WQ', 'CT'],
  t1: [
    ['Closed book', 'T5-11B', [34.5, null, 50.1, 37.4, null]],
    ['Closed book', 'T5-11B+SSM', [36.6, null, 60.5, 44.7, null]],
    ['Open book', 'REALM', [40.4, null, null, 40.7, 46.8]],
    ['Open book', 'DPR', [41.5, 57.9, null, 41.1, 50.6]],
    ['RAG', 'RAG-Token', [44.1, 55.2, 66.1, 45.5, 50.0]],
    ['RAG', 'RAG-Sequence', [44.5, 56.8, 68.0, 45.2, 52.2]]],
  /* §4.1: NQ questions whose answer is in no retrieved document, answered correctly */
  outDocs: 11.8,
  /* Table 2: generation and classification test scores. Jeopardy B-1, QB-1; MS-MARCO R-L, B-1; FEVER-3, FEVER-2 label accuracy.
     SotA: MS-MARCO [4], FEVER-3 [68], FEVER-2 [57]; * = uses gold context or evidence. FEVER is one number for both RAG models. */
  t2cols: ['Jeopardy B-1', 'Jeopardy QB-1', 'MS-MARCO R-L', 'MS-MARCO B-1', 'FEVER-3', 'FEVER-2'],
  t2: [
    ['SotA', [null, null, 49.8, 49.9, 76.8, 92.2], [false, false, true, true, false, true]],
    ['BART', [15.1, 19.7, 38.2, 41.6, 64.0, 81.1]],
    ['RAG-Token', [17.3, 22.2, 40.1, 41.5, 72.5, 89.5]],
    ['RAG-Sequence', [14.7, 21.4, 40.8, 44.2, 72.5, 89.5]]],
  /* §4.4: FEVER retrieval overlap with gold articles */
  fever: { within3: 4.3, within2: 2.7, top1Gold: 71, top10Gold: 90 },
  /* Table 3: generations (abridged to the three inputs) */
  t3: [
    ['MS-MARCO', 'define middle ear', [
      ['BART', 'The middle ear is the part of the ear between the middle ear and the nose.', '?'],
      ['RAG-T', 'The middle ear is the portion of the ear internal to the eardrum.', ''],
      ['RAG-S', 'The middle ear includes the tympanic cavity and the three ossicles.', '']]],
    ['MS-MARCO', 'what currency needed in scotland', [
      ['BART', 'The currency needed in Scotland is Pound sterling.', ''],
      ['RAG-T', 'Pound is the currency needed in Scotland.', ''],
      ['RAG-S', 'The currency needed in Scotland is the pound sterling.', '']]],
    ['Jeopardy', 'Washington', [
      ['BART', 'This state has the largest number of counties in the U.S.', '?'],
      ['RAG-T', 'It’s the only U.S. state named for a U.S. president', ''],
      ['RAG-S', 'It’s the state where you’ll find Mount Rainier National Park', '']]],
    ['Jeopardy', 'The Divine Comedy', [
      ['BART', 'This epic poem by Dante is divided into 3 parts: the Inferno, the Purgatorio & the Purgatorio', '*'],
      ['RAG-T', 'Dante’s "Inferno" is the first part of this epic poem', ''],
      ['RAG-S', 'This 14th century work is divided into 3 sections: "Inferno", "Purgatorio" & "Paradiso"', '']]]],
  /* Table 4: human assessments, Jeopardy question generation, 452 pairs of BART and RAG-Token generations */
  t4pairs: 452,
  t4: [['BART better', 7.1, 16.8], ['RAG better', 42.7, 37.4], ['Both good', 11.7, 11.8], ['Both poor', 17.7, 6.9], ['No majority', 20.8, 20.1]],
  /* Table 5: ratio of distinct to total tri-grams (%) */
  t5: [['Gold', 89.6, 90.0], ['BART', 70.7, 32.4], ['RAG-Token', 77.8, 46.8], ['RAG-Sequence', 83.5, 53.8]],
  /* Table 6: dev-set ablations. NQ TQA WQ CT (EM); Jeopardy B-1 QB-1; MS-MARCO R-L B-1; FEVER-3 FEVER-2 (shared by both RAG models) */
  t6cols: ['NQ', 'TQA', 'WQ', 'CT', 'Jeopardy B-1', 'Jeopardy QB-1', 'MS-MARCO R-L', 'MS-MARCO B-1', 'FEVER-3', 'FEVER-2'],
  t6: [
    ['RAG-Token-BM25', [29.7, 41.5, 32.1, 33.1, 17.5, 22.3, 55.5, 48.4, 75.1, 91.6]],
    ['RAG-Sequence-BM25', [31.8, 44.1, 36.6, 33.8, 11.1, 19.5, 56.5, 46.9, 75.1, 91.6]],
    ['RAG-Token-Frozen', [37.8, 50.1, 37.1, 51.1, 16.7, 21.7, 55.9, 49.4, 72.9, 89.4]],
    ['RAG-Sequence-Frozen', [41.2, 52.1, 41.8, 52.6, 11.8, 19.6, 56.7, 47.3, 72.9, 89.4]],
    ['RAG-Token', [43.5, 54.8, 46.5, 51.9, 17.9, 22.6, 56.2, 49.4, 74.5, 90.6]],
    ['RAG-Sequence', [44.0, 55.8, 44.9, 53.4, 15.3, 21.5, 57.2, 47.5, 74.5, 90.6]]],
  /* §4.5: index hot-swapping, 82 world leaders, "Who is {position}?" */
  swap: { leaders: 82, old: 'December 2016', new: 'December 2018', oldOld: 70, newNew: 68, newIdxOldLeaders: 12, oldIdxNewLeaders: 4 },
  /* Table 7 (Appendix I): number of instances. * = hidden subset used for evaluation */
  t7: [
    ['Natural Questions', 79169, 8758, 3611],
    ['TriviaQA', 78786, 8838, 11314],
    ['WebQuestions', 3418, 362, 2033],
    ['CuratedTrec', 635, 134, 635],
    ['Jeopardy Question Generation', 97392, 13714, 26849],
    ['MS-MARCO', 153726, 12468, '101093*'],
    ['FEVER-3-way', 145450, 10000, 10000],
    ['FEVER-2-way', 96966, 6666, 6666]],
  /* examples/rag/finetune.sh at commit 818878d (the sample fine-tuning run of the released code) */
  finetune: { lr: '3·10⁻⁵', labelSmoothing: 0.1, dropout: 0.1, weightDecay: 0.001, maxGradNorm: 0.1, warmup: 500, batch: 8, gpus: 8, sched: 'polynomial', srcLen: 128, tgtLen: 25 },
  /* configuration_rag.py defaults */
  config: { nDocs: 5, titleSep: ' / ', docSep: ' // ', maxCombined: 300, vec: 768 }
};
