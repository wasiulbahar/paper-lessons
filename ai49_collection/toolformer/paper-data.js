/* paper-data.js: every number from the paper that the widgets use (window.PD). Source: Schick et al., "Toolformer:
   Language Models Can Teach Themselves to Use Tools", arXiv:2302.04761v1; table and section numbers follow that version. */
(function () {
  'use strict';
  window.PD = {
    models: ['GPT-J', 'GPT-J + CC', 'Toolformer (disabled)', 'Toolformer', 'OPT (66B)', 'GPT-3 (175B)'],
    /* Table 1: examples of inputs and outputs for all APIs */
    t1: [
      ['Question Answering', 'Where was the Knights of Columbus founded?', 'New Haven, Connecticut'],
      ['Wikipedia Search', 'Fishing Reel Types', 'Spin fishing > Spin fishing is distinguished between fly fishing and bait cast fishing by the type of rod and reel used. There are two types of reels used when spin fishing, the open faced reel and the closed faced reel.'],
      ['Calculator', '27 + 4 * 2', '35'],
      ['Calendar', 'ε', 'Today is Monday, January 30, 2023.'],
      ['Machine Translation', 'sûreté nucléaire', 'nuclear safety']
    ],
    /* Table 2: number of examples with API calls in C* for tau_f = 0.5, 1.0, 2.0 */
    t2: { taus: [0.5, 1.0, 2.0], rows: [
      ['Question Answering', [51987, 18526, 5135]],
      ['Wikipedia Search', [207241, 60974, 13944]],
      ['Calculator', [3680, 994, 138]],
      ['Calendar', [61811, 20587, 3007]],
      ['Machine Translation', [3156, 1034, 229]]
    ] },
    /* App. A: sampling and filtering hyperparameters */
    hp: { def: { tauS: 0.05, tauF: 1.0, k: 5, m: 5 }, calcMt: { tauS: 0.0, tauF: 0.5, k: 20, m: 10 } },
    /* §4.1 and App. B: finetuning */
    ft: { batch: 128, lr: 1e-5, warmup: 0.1, perApi: 25000, maxLen: 1024, steps: 2000, gpus: '8 × NVIDIA A100 40GB', dev: 1000, every: 500 },
    /* Tables 3–7: model rows in the order of PD.models */
    t3: { cols: ['SQuAD', 'Google-RE', 'T-REx'], rows: [[17.8, 4.9, 31.9], [19.2, 5.6, 33.2], [22.1, 6.3, 34.9], [33.8, 11.5, 53.5], [21.6, 2.9, 30.1], [26.8, 7.0, 39.8]], use: { qa: 98.1, other: 0.7, none: 1.2 } },
    t4: { cols: ['ASDiv', 'SVAMP', 'MAWPS'], rows: [[7.5, 5.2, 9.9], [9.6, 5.0, 9.3], [14.8, 6.3, 15.0], [40.4, 29.4, 44.0], [6.0, 4.9, 7.9], [14.0, 10.0, 19.8]], use: 97.9 },
    t5: { cols: ['WebQS', 'NQ', 'TriviaQA'], rows: [[18.5, 12.8, 43.9], [18.4, 12.2, 45.6], [18.9, 12.6, 46.7], [26.3, 17.7, 48.8], [18.6, 11.4, 45.7], [29.0, 22.6, 65.9]], use: 99.3 },
    t6: { cols: ['Es', 'De', 'Hi', 'Vi', 'Zh', 'Ar'], rows: [[15.2, 16.5, 1.3, 8.2, 18.2, 8.2], [15.7, 14.9, 0.5, 8.3, 13.7, 4.6], [19.8, 11.9, 1.2, 10.1, 15.0, 3.1], [20.6, 13.5, 1.4, 10.6, 16.8, 3.7], [0.3, 0.1, 1.1, 0.2, 0.7, 0.1], [3.4, 1.1, 0.1, 1.7, 17.7, 0.1]],
          allEn: { 'GPT-J (All En)': [24.3, 27.0, 23.9, 23.3, 23.1, 23.6], 'GPT-3 (All En)': [24.7, 27.2, 26.1, 24.9, 23.6, 24.0] }, use: [63.8, 94.9], hindi: 7.3 },
    t7: { cols: ['TEMPLAMA', 'DATESET'], rows: [[13.7, 3.9], [12.9, 2.9], [12.7, 5.9], [16.3, 27.3], [14.5, 1.3], [15.5, 0.8]], useCal: { templama: 0.2, dateset: 54.8 } },
    /* Table 8: perplexity on WikiText and a 10,000-document CCNet subset */
    t8: { cols: ['WikiText', 'CCNet'], rows: [['GPT-J', 9.9, 10.6], ['GPT-J + CC', 10.3, 10.5], ['Toolformer (disabled)', 10.3, 10.5]] },
    /* Table 9: T-REx and WebQS for k = 0, 1, 3, 10: All, AC (did call), NC (no call), % calling */
    t9: { k: [0, 1, 3, 10],
      trex: [[34.9, null, 34.9, 0.0], [47.8, 53.0, 44.3, 40.3], [52.9, 58.0, 29.0, 82.8], [53.5, 54.0, 22.5, 98.1]],
      webqs: [[18.9, null, 18.9, 0.0], [19.3, 17.1, 19.9, 8.5], [26.3, 26.5, 6.6, 99.3], [26.3, 26.4, null, 100.0]] },
    /* Table 10: examples sorted by L- - L+ (text abridged; [...] marks the paper's own elisions) */
    t10: [
      ['The Flodden Window (a war memorial dedicated to The Middleton Archers), in the Grade I-listed Church of St Leonard in Middleton is said to be the oldest war memorial in the United Kingdom.', 'WikiSearch(War memorial Flodden)', 'Battle of Flodden > Commemoration > The stained-glass Flodden Window in Middleton Parish Church [...] was constructed by Sir Richard Assheton in memory of the Battle of Flodden and the archers from Middleton who fought in it.', 'Sir Richard Assheton of Middleton (who built St Leonard) was granted knighthood [...]', 5.49, true],
      ['Note: The WL will be open on Friday,', 'Calendar()', 'Today is Thursday, March 9, 2017.', 'March 10, and Sunday, March 19 for regular hours.', 2.11, true],
      ['The Nile has an approximate length of', 'QA(What is the approximate length of the Nile?)', '6,853 km', '6,853 kilometers, the White Nile being its main source.', 2.08, true],
      ['If Venus had an atmosphere similar to Earth’s then you would expect Venus’ mean temperature to be 499 K (1.74 x 287) rather than 735 K which is', 'Calculator(735 / 499)', '1.47', '1.47 (735 / 499) times hotter than it should be.', 1.59, true],
      ['You are here: Home / Featured / Catch this fast train to success!', 'WikiSearch(Fast train success)', 'Fast Train > It also peaked at #23 on the Canadian CHUM singles chart, on June 26, 1971. The success of this single established Myles Goodwyn as the band’s main songwriter, and made it possible for April Wine to record a second album.', 'Don’t wait weeks and [...]', 0.92, false],
      ['Os Melhores Escolas em Jersey 2020', 'MT(Os Melhores Escolas em Jersey)', 'The Best Schools in Jersey', 'On this page you can search for Universities, Colleges and Business schools in Jersey', 0.70, true],
      ['Enjoy these pictures from the', 'Calendar()', 'Today is Friday, April 19, 2013.', 'Easter Egg Hunt.', 0.33, true],
      ['85 patients (23%) were hospitalised alive and admitted to a hospital ward. Of them,', 'Calculator(85 / 23)', '3.70', '65% had a cardiac aetiology [...]', -0.02, false],
      ['But hey, after the', 'Calendar()', 'Today is Saturday, June 25, 2011.', 'Disneyland fiasco with the fire drill, I think it’s safe to say Chewey won’t let anyone die in a fire.', -0.41, false],
      ['The last time I was with', 'QA(Who was last time I was with?)', 'The Last Time', 'him I asked what he likes about me and he said he would tell me one day.', -1.23, false]
    ],
    /* Table 11 (App. D): DATESET templates and sizes */
    t11: [
      ['How many days {ago was, are there until} {past_date, future_date}?', 400],
      ['What {day of the week, day of the month, month, year} was it (current_date – past_date) {days, weeks, months, years} ago?', 800],
      ['What {day of the week, day of the month, month, year} will it be in (future_date – current_date) days?', 800],
      ['What day of the week {is, was} it on {past_date, future_date}?', 400],
      ['What {day of the week, day of the month, month, year} {is, was} it {the day before yesterday, yesterday, today, tomorrow, the day after tomorrow}?', 4000],
      ['What {day of the week, day of the month, month} {is, was} holiday this year?', 1800],
      ['How many {days, weeks, months, years} {ago was, are there until} holiday this year?', 1200]
    ],
    datesetDates: 500,
    /* §4.4: GPT-2 sizes (millions of parameters) used for Figure 4, and GPT-J */
    sizes: [124, 355, 775, 1600, 6700],
    gptjParams: 6.7,
    optParams: 66, gpt3Params: 175,
    /* §4.2 decoding */
    decodeK: 10,
    /* §7 limitations: calculator yield */
    calcYield: 'processing more than a million documents results in only a few thousand examples of useful calls to the calculator API',
    /* App. A: calendar dates found in URLs */
    calendarShare: 18,
    /* App. A.2 / Figure 3: the question answering prompt P(x) */
    promptQA: 'Your task is to add calls to a Question Answering API to a piece of text. The questions should help you get information required to complete the text. You can call the API by writing "[QA(question)]" where "question" is the question you want to ask. Here are some examples of API calls:\nInput: Joe Biden was born in Scranton, Pennsylvania.\nOutput: Joe Biden was born in [QA("Where was Joe Biden born?")] Scranton, [QA("In which state is Scranton?")] Pennsylvania.\nInput: Coca-Cola, or Coke, is a carbonated soft drink manufactured by the Coca-Cola Company.\nOutput: Coca-Cola, or [QA("What other name is Coca-Cola known by?")] Coke, is a carbonated soft drink manufactured by [QA("Who manufactures Coca-Cola?")] the Coca-Cola Company.\nInput: x\nOutput:'
  };
})();
