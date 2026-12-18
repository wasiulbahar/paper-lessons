/* paper-data.js: every number from the paper that the widgets use (window.PD). Gao, Ma, Lin and Callan, "Precise Zero-Shot Dense
   Retrieval without Relevance Labels", ACL 2023 (pp. 1762–1777), arXiv:2212.10496. Table and section numbers follow the ACL version.
   Rows are [system, group, ...values]; values are percentages as printed. */
window.PD = {
  setup: {
    llm: 'InstructGPT (text-davinci-003)', temp: 0.7, encEn: 'Contriever', encMulti: 'mContriever', toolkit: 'Pyserini',
    contrieverParams: '110M', gtrParams: '1.24B', flanParams: '11B', cohereParams: '52B'
  },
  // Table 1: TREC DL19 / DL20 web search (mAP, nDCG@10, Recall@1k)
  t1cols: ['DL19 mAP', 'DL19 nDCG@10', 'DL19 Recall@1k', 'DL20 mAP', 'DL20 nDCG@10', 'DL20 Recall@1k'],
  t1: [
    ['BM25', 'unsup', 30.1, 50.6, 75.0, 28.6, 48.0, 78.6],
    ['Contriever', 'unsup', 24.0, 44.5, 74.6, 24.0, 42.1, 75.4],
    ['HyDE', 'unsup', 41.8, 61.3, 88.0, 38.2, 57.9, 84.4],
    ['DPR', 'sup', 36.5, 62.2, 76.9, 41.8, 65.3, 81.4],
    ['ANCE', 'sup', 37.1, 64.5, 75.5, 40.8, 64.6, 77.6],
    ['Contriever-ft', 'sup', 41.7, 62.1, 83.6, 43.6, 63.2, 85.8]
  ],
  // Table 2: seven low-resource BEIR tasks (nDCG@10 and Recall@100)
  t2cols: ['Scifact', 'Arguana', 'Trec-Covid', 'FiQA', 'DBPedia', 'TREC-NEWS', 'Climate-Fever'],
  t2ndcg: [
    ['BM25', 'unsup', 67.9, 39.7, 59.5, 23.6, 31.8, 39.5, 16.5],
    ['Contriever', 'unsup', 64.9, 37.9, 27.3, 24.5, 29.2, 34.8, 15.5],
    ['HyDE', 'unsup', 69.1, 46.6, 59.3, 27.3, 36.8, 44.0, 22.3],
    ['DPR', 'sup', 31.8, 17.5, 33.2, 29.5, 26.3, 16.1, 14.8],
    ['ANCE', 'sup', 50.7, 41.5, 65.4, 30.0, 28.1, 38.2, 19.8],
    ['Contriever-ft', 'sup', 67.7, 44.6, 59.6, 32.9, 41.3, 42.8, 23.7]
  ],
  t2recall: [
    ['BM25', 'unsup', 92.5, 93.2, 49.8, 54.0, 46.8, 44.7, 42.5],
    ['Contriever', 'unsup', 92.6, 90.1, 17.2, 56.2, 45.3, 42.3, 44.1],
    ['HyDE', 'unsup', 96.4, 97.9, 41.4, 62.1, 47.2, 50.9, 53.0],
    ['DPR', 'sup', 72.7, 75.1, 21.2, 34.2, 34.9, 21.5, 39.0],
    ['ANCE', 'sup', 81.6, 93.7, 45.7, 58.1, 31.9, 39.8, 44.5],
    ['Contriever-ft', 'sup', 94.7, 97.7, 40.7, 65.6, 54.1, 49.2, 57.4]
  ],
  // what each BEIR task searches (§4.1) and its corpus size (Appendix A.3, where given)
  t2about: {
    'Scifact': ['scientific paper abstracts', '5K'], 'Arguana': ['argument retrieval', '8.67K'], 'Trec-Covid': ['COVID-19 scientific papers', '171K'],
    'FiQA': ['financial articles', '57K'], 'DBPedia': ['entity retrieval', '4.6M'], 'TREC-NEWS': ['news articles', '595K'], 'Climate-Fever': ['climate fact verification', '5.4M']
  },
  // Table 3: Mr.TyDi, MRR@100
  t3cols: ['sw', 'ko', 'ja', 'bn'],
  t3: [
    ['BM25', 'unsup', 38.9, 28.5, 21.2, 41.8],
    ['mContriever', 'unsup', 38.3, 22.3, 19.5, 35.3],
    ['HyDE', 'unsup', 41.7, 30.6, 30.7, 41.3],
    ['mDPR', 'sup', 7.3, 21.9, 18.1, 25.8],
    ['mBERT', 'sup', 37.4, 28.1, 27.1, 35.1],
    ['XLM-R', 'sup', 35.1, 32.2, 24.8, 41.7],
    ['mContriever-ft', 'sup', 51.2, 34.2, 32.4, 42.3]
  ],
  t3langs: { sw: ['Swahili', '136K'], ko: ['Korean', '1.5M'], ja: ['Japanese', '7M'], bn: ['Bengali', '300K'] },
  // Table 4: different instruction LMs on DL19/20 (mAP, nDCG@10)
  t4cols: ['DL19 mAP', 'DL19 nDCG@10', 'DL20 mAP', 'DL20 nDCG@10'],
  t4: [
    ['Contriever', '', 24.0, 44.5, 24.0, 42.1],
    ['HyDE w/ Flan-T5', '11B', 32.1, 48.9, 34.7, 52.9],
    ['HyDE w/ Cohere', '52B', 34.1, 53.8, 36.3, 53.8],
    ['HyDE w/ InstructGPT', '', 41.8, 61.3, 38.2, 57.9]
  ],
  // Table 5: InstructGPT vs 3-shot GPT-3 (nDCG@10)
  t5cols: ['Scifact', 'FiQA', 'DBPedia'],
  t5: [
    ['Contriever', 64.9, 24.5, 29.2],
    ['HyDE w/ InstructGPT', 69.1, 27.3, 36.8],
    ['HyDE w/ GPT-3', 65.9, 27.9, 40.5]
  ],
  // Table 6: HyDE on fine-tuned encoders (mAP, nDCG@10 on DL19/20)
  t6cols: ['DL19 mAP', 'DL19 nDCG@10', 'DL20 mAP', 'DL20 nDCG@10'],
  t6: [
    ['Contriever-ft', '110M', 41.7, 62.1, 43.6, 63.2],
    ['Contriever-ft + HyDE', '', 48.6, 67.4, 46.9, 63.5],
    ['GTR-XL', '1.2B', 46.7, 69.6, 46.9, 70.7],
    ['GTR-XL + HyDE', '', 50.6, 71.9, 51.5, 70.8]
  ],
  // Appendix A.1: the instruction for each task (the code's promptor.py words some differently)
  prompts: [
    ['Web Search', 'Please write a passage to answer the question', 'Question: [QUESTION]', 'Passage:'],
    ['SciFact', 'Please write a scientific paper passage to support or refute the claim', 'Claim: [CLAIM]', 'Passage:'],
    ['Arguana', 'Please write a counter argument for the passage', 'Passage: [PASSAGE]', 'Counter Argument:'],
    ['TREC-COVID', 'Please write a scientific paper passage to answer the question', 'Question: [QUESTION]', 'Passage:'],
    ['FiQA', 'Please write a financial article passage to answer the question', 'Question: [QUESTION]', 'Passage:'],
    ['DBPedia-Entity', 'Please write a passage to answer the question.', 'Question: [QUESTION]', 'Passage:'],
    ['TREC-NEWS', 'Please write a news passage about the topic.', 'Topic: [TOPIC]', 'Passage:'],
    ['Climate-Fever', 'Please write a Wikipedia passage to verify the claim.', 'Claim: [CLAIM]', 'Passage:'],
    ['Mr.TyDi', 'Please write a passage in {Swahili, Korean, Japanese, Bengali} to answer the question in detail.', 'Question: [QUESTION]', 'Passage:']
  ],
  // corpus sizes from Appendix A.3
  corpora: { 'TREC DL19/DL20': '8.84M', 'SciFact': '5K', 'Arguana': '8.67K', 'DBPedia': '4.6M', 'TREC-COVID': '171K', 'FiQA': '57K', 'Climate-Fever': '5.4M', 'TREC-NEWS': '595K' },
  // the code's defaults (texttron/hyde, src/hyde/generator.py at 74101c5)
  code: { n: 8, maxTokens: 512, temperature: 0.7, topP: 1, stop: '\\n\\n\\n' }
};
