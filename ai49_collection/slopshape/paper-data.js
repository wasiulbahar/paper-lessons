/* paper-data.js: every number of the paper the widgets use (window.PD), from SlopShape arXiv:2609.15369v3.
   "orig" values are StoryScope's (Russell et al. 2026a), as the paper quotes them. */
window.PD = {
  sources: ['human', 'gpt-5.4', 'claude-sonnet-4.6', 'gemini-3-flash', 'deepseek-v3.2', 'kimi-k2.5'],
  /* §3, Table 1: corpus funnel */
  funnel: [
    ['Assemble the sampling frame', 'Inc5000 9,979; YC 3,448; FT1000 1,129; G2 519', '15,075 domains'],
    ['Company-fit screen', '2 LLM judges, firmographics and homepage', '94.3% keep'],
    ['Archive-volume check', '≥ 25 article URLs archived before 2022-11-30', '698 qualified'],
    ['Genre spot-check', '5 posts per domain: English, informational, length', '307 keep-eligible'],
    ['Industry quotas', 'software capped at 40%', '306 domains'],
    ['Fetch and filter', '600–2,500 words, English, informational, near-duplicates removed', '2,250 posts, 268 domains']],
  corpus: { human: 2250, domains: 268, mirrors: 11250, posts: 13500, discPrompts: 100, discDomains: 82, discPosts: 600, classPrompts: 2150,
    splitPrompts: [1566, 294, 290], splitDomains: [198, 32, 38], matrix: [12900, 840], recent: 75.5, testPosts: 1740, testAI: 1450 },
  /* Table A1, A2 */
  verticals: [['software/SaaS', 26.5], ['e-commerce', 24.3], ['services', 17.4], ['fintech', 15.7], ['devtools', 11.7], ['health', 3.8], ['edtech', 0.6]],
  frames: [['YC', 57.2], ['Inc5000', 33.7], ['G2', 6.8], ['FT1000', 2.3]],
  years: [['2008–17', 8.5], ['2018–19', 16.0], ['2020–21', 41.9], ['2022', 33.6]],
  lengths: [['human', 1186, null], ['gpt-5.4', 1541, .07], ['deepseek-v3.2', 1447, .16], ['gemini-3-flash', 1283, .41], ['claude-sonnet-4.6', 1279, .66], ['kimi-k2.5', 1064, .47]],
  /* §4 pipeline counts */
  pipe: { schemaDims: 11, schemaPosts: 18, schemaRuns: 3, candidates: 457, origCandidates: 408, gateReject: 38.3, afterGate: 282, afterDedup: 266,
    mergedPct: 5.7, origMergedPct: 25.5, dedupCos: 0.85, scoreCalls: 148500, perDimAnswered: 99.97, singleAnswered: 99.75, crossMode: 0.774,
    origPerDim: 95.4, origSingle: 68.4, reliabilityExcl: 52, degenerate: 11, offMenu: 3, unstable: 38, formatExcl: 11, final: 203, structural: 176,
    style: 27, origFinal: 304, alpha: 0.889, alphaBar: 0.8 },
  dims: [['Actionability', 33, [18, 5, 5, 1, 4]], ['Writing style', 27, [14, 4, 4, 4, 1]], ['Audience', 22, [8, 7, 3, 4, 0]], ['Explanation', 21, [13, 4, 2, 1, 1]],
    ['Timeliness', 20, [11, 1, 4, 2, 2]], ['Voices', 20, [9, 4, 4, 1, 2]], ['Structure and flow', 18, [10, 3, 3, 1, 1]], ['Evidence', 17, [5, 6, 3, 1, 2]],
    ['Commercial integration', 14, [5, 4, 3, 2, 0]], ['Purpose', 8, [6, 2, 0, 0, 0]], ['Page format', 3, [3, 0, 0, 0, 0]]],
  /* Table 3 (+ F1): binary detection, test split */
  t3: [ // [name, n features, macro-F1, AUPRC, original F1, original AUPRC]
    ['Structural (headline)', '176', 97.0, 1.000, 93.2, .959], ['Style-only', '27', 88.1, .994, 85.8, .867], ['All features', '203', 98.0, 1.000, 96.0, .982],
    ['Core-only', '9', 90.1, .997, 84.8, .828], ['Core + model-specific', '30', 93.7, .998, 91.1, .934], ['ModernBERT-base fine-tune', '–', 100.0, 1.000, 99.9, 1.00],
    ['Stylometric + XGB', '144', 100.0, 1.000, 99.8, .999], ['TF-IDF (1–2 grams) + XGB', '5,000', 99.3, 1.000, 99.7, .999],
    ['Binoculars-style (small substitute)', '–', 78.2, .980, 55.9, .404], ['Length-only logistic', '1', 45.5, .871, 55.9, null]],
  /* stored: the unrounded headline the release asserts on refit (code/README.md), not printed in the paper */
  headlineCI: { cluster: [95.5, 98.2], prompt: [95.7, 98.1], stored: 0.9695, auprcStored: 0.9996, regular: 96.2, regularShare: 86.5, untunedBin: 96.6, untunedSix: 68.6 },
  styleVsStruct: { gap: 8.8, ciCluster: [4.9, 13.2], ciPrompt: [6.5, 11.3], errStruct: 29, errStyle: 101, both: 9, test: 1740 },
  /* Table 4, §5.4, App J */
  t4: [['Structural (176)', 97.0, 96.1], ['Style-only (27)', 88.1, 87.1], ['All features (203)', 98.0, 97.3]],
  reword: { ci: [94.3, 97.6], mis: [9, 18], misStyle: [8, 19], misAll: [3, 10], newlyWrong: [13, 16, 8], perModel: [95.3, 96.5], replaced13: 73,
    featChange: 16.0, featNoise: 10.9, preserved: 98.2, preservedBefore: 90.3, regen: 192, residuals: 26, lenRatio: 0.922, lenMin: 0.607, rescore: 15950 },
  j1: [['gpt-5.4', .175, 96.5], ['claude-sonnet-4.6', .535, 95.3], ['gemini-3-flash', .003, 95.9], ['deepseek-v3.2', .489, 95.9], ['kimi-k2.5', .141, 96.0]],
  /* Table 5, Fig 2: six-way */
  t5: [['human', .944, .89], ['gpt', .793, .73], ['gemini', .624, .60], ['deepseek', .615, .57], ['kimi', .579, .55], ['claude', .537, .77]],
  six: { acc: 68.6, f1: 68.2, chance: 16.7, orig: 68.4 },
  fig2: { labels: ['Human', 'GPT-5.4', 'Claude Sonnet 4.6', 'Gemini 3 Flash', 'DeepSeek V3.2', 'Kimi K2.5'],
    rows: [[97, 1, 0, 1, 1, 0], [0, 82, 4, 4, 1, 8], [5, 10, 49, 12, 12, 13], [1, 2, 8, 66, 11, 12], [1, 2, 12, 14, 59, 12], [1, 10, 8, 14, 8, 59]] },
  /* Fig 3: top-20 features by mean |SHAP| (names and IDs only; bar lengths are not printed in the text) */
  fig3: [['Functional Stage Inventory', 'STR_STG_001'], ['Conclusion Behavior', 'STR_STG_008'], ['Second-Person Address Density', 'VOC_ADR_002'], ['Article Length Class', 'PAG_FUR_011'],
    ['External Participation Pathway', 'VOC_PRT_005'], ['Reader Naming Explicitness', 'AUD_RDR_001'], ['Thesis Before First Unit', 'STR_FLW_006'], ['Temporal Reference Types', 'TIM_CUE_003'],
    ['Execution Support Resources', 'ACT_CHK_025'], ['Effort Framing', 'ACT_CON_018'], ['Freshness Signaling', 'TIM_CUE_011'], ['Reader Role Framing', 'EXP_KNW_004'],
    ['Dominant Credibility Basis', 'VOC_CRD_001'], ['Commercial Solution Placement', 'PUR_SEC_006'], ['Primary Voice Identity', 'VOC_VOX_001'], ['Legacy-versus-Modern Contrast', 'STR_FLW_005'],
    ['Ownership Assignment', 'EXP_MEC_009'], ['Reader Role Framing', 'AUD_RDR_009'], ['Primary Actor Expected to Act', 'ACT_STP_008'], ['Dominant Definition Form', 'EXP_DEF_002']],
  /* Table 6: core values */
  t6: [['Conclusion Behavior', 'STR_STG_008', 'restated thesis or reframe', 'AI', .650], ['Functional Stage Inventory', 'STR_STG_001', 'summary or synthesis', 'AI', .609],
    ['External Participation Pathway', 'VOC_PRT_005', 'absent', 'AI', .592], ['Legacy-versus-Modern Contrast', 'STR_FLW_005', 'no', 'human', .497],
    ['Thesis Before First Unit', 'STR_FLW_006', 'no', 'human', .419], ['Freshness Signaling', 'TIM_CUE_011', 'modern or next-generation framing', 'AI', .360],
    ['Dominant Credibility Basis', 'VOC_CRD_001', 'confident institutional explanation', 'AI', .347], ['Functional Stage Inventory', 'STR_STG_001', 'mechanism explanation', 'AI', .285],
    ['Temporal Reference Types', 'TIM_CUE_003', 'historical date or period', 'human', .283], ['Article Length Class', 'PAG_FUR_011', 'short, under 800 words', 'human', .274]],
  core: { values: 10, features: 9, origValues: 33, origFeatures: 30, attribution: 25.6, f1: 90.1, msFeatures: 28, msSplit: [17, 4, 3, 2, 2, 0], origMs: 75, origMsValues: 90, origMsSplit: [32, 26, 11, 11, 7, 3] },
  /* Table 7, Fig 1b, F2, geometry */
  t7: [['Human mean rarity percentile', '0.835', '0.71'], ['AI mean rarity percentile', '0.436', '0.49'], ['Cohen’s d', '1.80', '0.83'], ['Rarity AUC', '0.898', '0.73'],
    ['Human rarest-of-prompt (chance 16.7%)', '85.6%', '57.8%'], ['Rarest decile share (human / AI)', '47.3% / 3.0%', '24.7% / 7.1%']],
  fig1b: [['Human', .83], ['GPT-5.4', .33], ['Claude 4.6', .49], ['Gemini 3', .46], ['DeepSeek 3.2', .54], ['Kimi 2.5', .36]],
  rarityModels: [['deepseek', .543], ['claude', .489], ['gemini', .456], ['kimi', .363], ['gpt', .330]],
  f2: [['Rarest 1%', 146, 2, 98.7, '42 human vs 41 AI'], ['Rarest 5%', 586, 85, 87.3, '–'], ['Rarest 10%', 1016, 319, 76.1, '–']],
  rarityTest1: [36, 0],
  geometry: { nn10: 1.42, dispersion: 1.41, centroid: 11.3, origDisp: 22, origNN: 1.13 },
  /* Table 8 / G1 */
  g1: [['Length confound', 'Headline 96.9 on a length-matched test subsample of 1,545 posts (97.0 unmatched); rarity d 1.83; corr(words, rarity) 0.08'],
    ['Publication-year check', 'Predicting a human post’s period from structure: macro-F1 49.1 (always-larger-class 47.3); removing year-linked features: 96.7–97.0'],
    ['Template-vs-direct discovery', 'Same yield (354 vs 356.7 candidates), only ~23% semantic overlap'],
    ['Deduplication cutoff sweep', 'Cutoffs 0.70–0.95 give 200/233/251/266/277/282 features; conclusions unchanged'],
    ['Discovery-set domain overlap', '11 of 82 discovery domains are in the test split; excluding them: 96.5'],
    ['Memorization', '13-gram rule flags 0.19% of 10,750 pairs (shuffled control 0.0%, original 0.70%); filtered headline 97.2'],
    ['Vertical heterogeneity', 'Kruskal–Wallis H = 9.047, p = 0.107; per-vertical macro-F1 94.8–100'],
    ['Learning curve', '95.4 / 96.4 / 96.4 / 97.0 at 25 / 50 / 75 / 100% of the training data'],
    ['Format sensitivity', 'Markdown stripped / title removed: 249 and 247 of 250 AI posts still detected; title added: 15 of 235 human posts called AI (18 as scored)']],
  learning: [[25, 95.4], [50, 96.4], [75, 96.4], [100, 97.0]],
  dedupSweep: [[0.70, 200], [0.75, 233], [0.80, 251], [0.85, 266], [0.90, 277], [0.95, 282]],
  /* §7, Table 9, App H */
  repeat: { alpha: 0.889, kappa: 0.888, exact: 0.891, origAlpha: 0.90, origKappa: 0.89, posts: 60, runs: 5 },
  t9: [['Human–human', 94.20, 0.939, '76.85% / 0.739'], ['Annotator A vs model', 95.09, 0.9482, '91.67% / 0.9056'], ['Annotator B vs model', 95.54, 0.9529, '79.86% / 0.7724'],
    ['Mean human–model', null, 0.951, '0.839']],
  gold: { annotators: 2, features: 20, posts: 12, inInstrument: 19, items: 228, bar: 0.60 },
  styleAudit: { feats: 40, a: [90.0, 0.765], b: [97.5, 0.936], hh: [92.5, 0.827], bar: 0.75 },
  /* Table E1 */
  e1: [['D1', 'Domain: B2B blog posts', 'The research question'], ['D2', 'Brief extractor gemini-3-flash (theirs gemini-2.5-flash, deprecated)', 'Declared'],
    ['D3', 'Brief prompt names the publisher as commissioner; anti-quotation clause', 'Parity with the original’s named characters and settings'],
    ['D4', 'Dedup cutoff 0.85 kept from the original', 'Parity; sweep published'], ['D5', 'Style audit 3 runs (theirs 1)', 'Exceeds the original'],
    ['D6', 'Domain-disjoint splits (theirs: random prompt split)', 'Stricter'], ['D7', 'Rarity metric re-implemented from text', 'Verified on their data'],
    ['D8', 'Extraction and discovery via OpenAI direct API', 'Provider plumbing'], ['D9', 'Encoder fixes (ordinal by position, nominal one-hot)', 'Their code deviated from their paper'],
    ['D10', 'Corpus ~1/4.5 of theirs; discovery set 4.4% vs ~1%', 'Budget; power note'], ['D11', 'Commercial-native schema from human posts', 'Fiction lens misfits'],
    ['D12', 'Mirror max_tokens 8,000 (theirs 128k/65k)', 'Matched to target lengths'], ['D13', 'Evaluation-stage models upgraded within lineage', 'Five AI models unchanged'],
    ['D14', 'Rewording: each model rewrites its own posts, all 1,450', 'Removes single-model asymmetry'], ['D15', 'Rewording prompt instruction-only', 'Domain adaptation'],
    ['D16', 'Content-preservation constraint (claims, facts, links)', 'Verified by a full census']],
  /* Table I1 */
  i1: [['B1', 'Stage config keys passed twice', 'Every stage runner crashes'], ['B2', 'Stage 5 only knows a human_story column', 'All human posts silently dropped'],
    ['B3', 'JSON path ignores the thinking setting', 'Full reasoning instead of minimal, 83× slower per call'],
    ['B4', 'Shipped stage-3 prompt compares two templates with unfilled placeholders', 'Not the six-template comparison the paper describes'],
    ['B5', 'Encoding deviates from the paper (D9)', 'Ordinal and nominal not encoded as described']],
  /* §1–2 context numbers */
  context: { geo: 40, overlap: [15, 33], wiki: 15, news: 9, press: 24, wikiNew: 5, detectgpt: [70.3, 4.6], paraphrased: 26, storyscopeDrop: 1.6, storyscopeF1: 93.2 },
  hyper: { grid: 108, sixGrid: 27, consts: '500/7/1.0', bootstrap: 10000 },
  memo: { flagged: 0.19, control: 0.0, filtered: 97.2, anachron: 0.08 }
};
