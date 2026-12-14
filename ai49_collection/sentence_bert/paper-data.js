/* paper-data.js: every number of the paper the widgets use (window.PD), from Reimers & Gurevych (2019),
   "Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks", EMNLP-IJCNLP 2019, pp. 3982–3992 (arXiv:1908.10084). */
window.PD = {
  /* Abstract, §1: the cost of finding the most similar pair */
  cost: { n: 10000, pairs: 49995000, bertHours: 65, sbertSec: 5, cosSec: 0.01, quora: '40 million', quoraHours: 50, tuneMin: 20 },
  /* §3.1: training set-up */
  train: { snli: 570000, mnli: 430000, epochs: 1, batch: 16, lr: '2e−5', warm: 10, pool: 'MEAN' },
  stsCols: ['STS12', 'STS13', 'STS14', 'STS15', 'STS16', 'STSb', 'SICK-R', 'Avg.'],
  /* Table 1: Spearman ρ × 100 between cosine similarity and the gold labels, no STS training data used */
  t1: [
    ['Avg. GloVe embeddings', [55.14, 70.66, 59.73, 68.25, 63.66, 58.02, 53.76, 61.32]],
    ['Avg. BERT embeddings', [38.78, 57.98, 57.98, 63.15, 61.06, 46.35, 58.40, 54.81]],
    ['BERT CLS-vector', [20.16, 30.01, 20.09, 36.88, 38.08, 16.50, 42.63, 29.19]],
    ['InferSent - GloVe', [52.86, 66.75, 62.15, 72.77, 66.87, 68.03, 65.65, 65.01]],
    ['Universal Sentence Encoder', [64.49, 67.80, 64.61, 76.83, 73.18, 74.92, 76.69, 71.22]],
    ['SBERT-NLI-base', [70.97, 76.53, 73.19, 79.09, 74.30, 77.03, 72.91, 74.89]],
    ['SBERT-NLI-large', [72.27, 78.46, 74.90, 80.99, 76.25, 79.23, 73.75, 76.55]],
    ['SRoBERTa-NLI-base', [71.54, 72.49, 70.80, 78.74, 73.69, 77.77, 74.46, 74.21]],
    ['SRoBERTa-NLI-large', [74.53, 77.00, 73.18, 81.85, 76.82, 79.10, 74.29, 76.68]]],
  /* Table 2: STS benchmark test set, Spearman ρ × 100; trained rows are mean ± sd over 10 random seeds */
  t2: [
    ['Not trained for STS', [['Avg. GloVe embeddings', 58.02], ['Avg. BERT embeddings', 46.35], ['InferSent - GloVe', 68.03], ['Universal Sentence Encoder', 74.92], ['SBERT-NLI-base', 77.03], ['SBERT-NLI-large', 79.23]]],
    ['Trained on STS benchmark (STSb)', [['BERT-STSb-base', 84.30, 0.76], ['SBERT-STSb-base', 84.67, 0.19], ['SRoBERTa-STSb-base', 84.92, 0.34], ['BERT-STSb-large', 85.64, 0.81], ['SBERT-STSb-large', 84.45, 0.43], ['SRoBERTa-STSb-large', 85.02, 0.76]]],
    ['Trained on NLI data + STSb', [['BERT-NLI-STSb-base', 88.33, 0.19], ['SBERT-NLI-STSb-base', 85.35, 0.17], ['SRoBERTa-NLI-STSb-base', 84.79, 0.38], ['BERT-NLI-STSb-large', 88.77, 0.46], ['SBERT-NLI-STSb-large', 86.10, 0.13], ['SRoBERTa-NLI-STSb-large', 86.15, 0.35]]]],
  stsb: { pairs: 8628, train: 5749, dev: 1500, test: 1379, seeds: 10, epochs: 4 },
  /* Table 3: Argument Facet Similarity, Pearson r and Spearman ρ × 100 */
  t3: [
    ['Unsupervised methods', [['tf-idf', 46.77, 42.95], ['Avg. GloVe embeddings', 32.40, 34.00], ['InferSent - GloVe', 27.08, 26.63]]],
    ['10-fold Cross-Validation', [['SVR (Misra et al., 2016)', 63.33, null], ['BERT-AFS-base', 77.20, 74.84], ['SBERT-AFS-base', 76.57, 74.13], ['BERT-AFS-large', 78.68, 76.38], ['SBERT-AFS-large', 77.85, 75.93]]],
    ['Cross-Topic Evaluation', [['BERT-AFS-base', 58.49, 57.23], ['SBERT-AFS-base', 52.34, 50.65], ['BERT-AFS-large', 62.02, 60.34], ['SBERT-AFS-large', 53.82, 53.10]]]],
  afs: { pairs: 6000, topics: ['gun control', 'gay marriage', 'death penalty'] },
  /* Table 4: Wikipedia section triplets, accuracy */
  t4: [['mean-vectors', 0.65], ['skip-thoughts-CS', 0.62], ['Dor et al.', 0.74], ['SBERT-WikiSec-base', 0.8042], ['SBERT-WikiSec-large', 0.8078], ['SRoBERTa-WikiSec-base', 0.7945], ['SRoBERTa-WikiSec-large', 0.7973]],
  wiki: { train: '1.8 million', test: 222957, margin: 1 },
  /* Table 5: SentEval, accuracy of a logistic regression on the frozen embeddings, 10-fold cross-validation */
  seCols: ['MR', 'CR', 'SUBJ', 'MPQA', 'SST', 'TREC', 'MRPC', 'Avg.'],
  t5: [
    ['Avg. GloVe embeddings', [77.25, 78.30, 91.17, 87.85, 80.18, 83.0, 72.87, 81.52]],
    ['Avg. fast-text embeddings', [77.96, 79.23, 91.68, 87.81, 82.15, 83.6, 74.49, 82.42]],
    ['Avg. BERT embeddings', [78.66, 86.25, 94.37, 88.66, 84.40, 92.8, 69.45, 84.94]],
    ['BERT CLS-vector', [78.68, 84.85, 94.21, 88.23, 84.13, 91.4, 71.13, 84.66]],
    ['InferSent - GloVe', [81.57, 86.54, 92.50, 90.38, 84.18, 88.2, 75.77, 85.59]],
    ['Universal Sentence Encoder', [80.09, 85.19, 93.98, 86.70, 86.38, 93.2, 70.14, 85.10]],
    ['SBERT-NLI-base', [83.64, 89.43, 94.39, 89.86, 88.96, 89.6, 76.00, 87.41]],
    ['SBERT-NLI-large', [84.88, 90.07, 94.52, 90.33, 90.66, 87.4, 75.94, 87.69]]],
  /* Table 6: ablation, Spearman ρ × 100 on the STSb development set, mean over 10 seeds (NLI: softmax objective; STSb: regression) */
  t6pool: [['MEAN', 80.78, 87.44], ['MAX', 79.07, 69.92], ['CLS', 79.80, 86.62]],
  t6cat: [['(u, v)', 66.04], ['(|u − v|)', 69.78], ['(u ∗ v)', 70.54], ['(|u − v|, u ∗ v)', 78.37], ['(u, v, u ∗ v)', 77.44], ['(u, v, |u − v|)', 80.78], ['(u, v, |u − v|, u ∗ v)', 80.44]],
  /* Table 7: sentences per second; CPU i7-5820K @ 3.30GHz, GPU Nvidia Tesla V100, CUDA 9.2, cuDNN */
  t7: [['Avg. GloVe embeddings', 6469, null], ['InferSent', 137, 1876], ['Universal Sentence Encoder', 67, 1318], ['SBERT-base', 44, 1378], ['SBERT-base - smart batching', 83, 2042]],
  speed: { smartCPU: 89, smartGPU: 48, gpuVsInferSent: 9, gpuVsUSE: 55, cpuInferSent: 65 }
};
