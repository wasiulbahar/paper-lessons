/* paper-data.js: numbers transcribed from the paper. Table 1 and the in-text numbers: TACL 2024 (vol. 12, pp. 157–173).
   Tables 2–7 (token counts and the exact values behind Figure 5): arXiv:2307.03172v3, Appendices F and G (not in the TACL version). */
window.PD = {
  // Table 1: closed-book and oracle accuracy (%), multi-document QA
  t1: [
    { m: 'LongChat-13B (16K)', cb: 35.0, or: 83.4 },
    { m: 'MPT-30B-Instruct', cb: 31.5, or: 81.9 },
    { m: 'GPT-3.5-Turbo', cb: 56.1, or: 88.3 },
    { m: 'GPT-3.5-Turbo (16K)', cb: 56.0, or: 88.6 },
    { m: 'Claude-1.3', cb: 48.3, or: 76.1 },
    { m: 'Claude-1.3 (100K)', cb: 48.2, or: 76.4 }
  ],
  // arXiv Tables 5–7: accuracy (%) when the answer document is at index n (position n + 1)
  qa: {
    10: { idx: [0, 4, 9], rows: {
      'Claude-1.3': [62.9, 58.3, 59.7], 'Claude-1.3 (100K)': [63.1, 58.3, 59.7],
      'GPT-3.5-Turbo': [76.8, 61.2, 62.4], 'GPT-3.5-Turbo (16K)': [76.9, 61.0, 62.5],
      'MPT-30B-Instruct': [60.2, 56.2, 59.7], 'LongChat-13B (16K)': [72.1, 58.9, 58.5] } },
    20: { idx: [0, 4, 9, 14, 19], rows: {
      'Claude-1.3': [59.9, 55.9, 56.8, 57.2, 60.1], 'Claude-1.3 (100K)': [59.8, 55.9, 57.0, 57.4, 60.0],
      'GPT-3.5-Turbo': [75.8, 57.2, 53.8, 55.4, 63.2], 'GPT-3.5-Turbo (16K)': [75.7, 57.3, 54.1, 55.4, 63.1],
      'MPT-30B-Instruct': [53.7, 51.8, 52.2, 52.7, 56.3], 'LongChat-13B (16K)': [68.6, 57.4, 55.3, 52.5, 55.0] } },
    30: { idx: [0, 4, 9, 14, 19, 24, 29], rows: {
      'Claude-1.3': [59.1, 55.1, 54.8, 55.7, 56.4, 56.2, 59.9], 'Claude-1.3 (100K)': [59.1, 55.1, 54.9, 55.7, 56.6, 56.1, 60.0],
      'GPT-3.5-Turbo (16K)': [73.4, 55.1, 50.5, 50.9, 51.8, 54.9, 63.7],
      'MPT-30B-Instruct': [51.6, 51.3, 51.2, 49.0, 49.6, 51.3, 54.1], 'LongChat-13B (16K)': [66.9, 54.8, 52.5, 52.9, 52.2, 51.3, 55.1] } }
  },
  // the closed-book value each model is compared against (Table 1), keyed like qa rows
  cb: { 'Claude-1.3': 48.3, 'Claude-1.3 (100K)': 48.2, 'GPT-3.5-Turbo': 56.1, 'GPT-3.5-Turbo (16K)': 56.0, 'MPT-30B-Instruct': 31.5, 'LongChat-13B (16K)': 35.0 },
  // arXiv Tables 2–4: tokens per input context, avg ± stdev and max. GPT-3.5 and Claude rows are identical (same tokenizer, App. F).
  tok: {
    tokenizers: ['LongChat-13B (16K)', 'MPT-30B', 'GPT-3.5-Turbo', 'Claude-1.3'],
    cb: [[55.6, 2.7, 70], [43.5, 2.2, 58], [15.3, 2.2, 29], [15.3, 2.2, 29]],
    oracle: [[219.7, 48.5, 588], [187.9, 41.8, 482], [156.0, 41.8, 449], [156.0, 41.8, 449]],
    d10: [[1749.9, 112.4, 2511], [1499.7, 88.5, 1907], [1475.6, 86.5, 1960], [1475.6, 86.5, 1960]],
    d20: [[3464.6, 202.3, 4955], [2962.4, 158.4, 3730], [2946.2, 155.1, 3920], [2946.2, 155.1, 3920]],
    d30: [[5181.9, 294.7, 7729], [4426.9, 230.5, 5475], [4419.2, 226.5, 6101], [4419.2, 226.5, 6101]],
    kv75: [[5444.5, 19.1, 5500], [4110.5, 23.8, 4187], [3768.7, 25.6, 3844], [3768.7, 25.6, 3844]],
    kv140: [[10072.4, 24.1, 10139], [7600.9, 31.1, 7687], [6992.8, 34.1, 7088], [6992.8, 34.1, 7088]],
    kv300: [[21467.3, 35.9, 21582], [16192.4, 46.6, 16319], [14929.4, 50.7, 15048], [14929.4, 50.7, 15048]]
  },
  // the models (§2.2, §4.1) and their maximum context lengths in tokens
  models: [
    { m: 'MPT-30B-Instruct', ctx: 8192, open: true, pos: 'ALiBi', note: 'pre-trained on 1 trillion tokens of 2048-token sequences, then 50 billion tokens of 8192-token sequences' },
    { m: 'LongChat-13B (16K)', ctx: 16384, open: true, pos: 'condensed rotary', note: 'LLaMA-13B extended from 2048 to 16384 tokens' },
    { m: 'GPT-3.5-Turbo', ctx: '4K', open: false, note: '0613 version (fn 5)' },
    { m: 'GPT-3.5-Turbo (16K)', ctx: '16K', open: false, note: '0613 version' },
    { m: 'Claude-1.3', ctx: '8K', open: false },
    { m: 'Claude-1.3 (100K)', ctx: '100K', open: false },
    { m: 'Flan-T5-XXL', ctx: 512, open: true, encdec: true, note: 'trained on 512-token sequences' },
    { m: 'Flan-UL2', ctx: 2048, open: true, encdec: true, note: 'instruction-tuned with 2048 encoder and 512 decoder tokens' }
  ],
  // other numbers stated in the text
  text: {
    nq: 2655, passageTokens: 100, kvSettings: [75, 140, 300], kvExamples: 500, qaSettings: [10, 20, 30],
    gptDrop: 20,           // §2.3: GPT-3.5-Turbo's multi-document QA performance "can drop by more than 20%"
    kvWorst: 45.6,         // §4.2: worst case without query-aware contextualization (Figure 7)
    ul2Gap: 1.9,           // §4.1: Flan-UL2 best-to-worst gap within its 2048-token window
    mptBaseGap: 10, mptInstGap: 4,    // §4.3: "nearly 10%" → "around 4%"
    llama13Gap: 20, llama13ChatGap: 10, // App. E
    llamaDropped: 20,      // App. E: examples over 4096 tokens discarded (of 2655)
    odqaGainGpt: 1.5, odqaGainClaude: 1,  // §5: 50 instead of 20 documents
    gpt4Examples: 500, gpt4Cost: 6000
  }
};
