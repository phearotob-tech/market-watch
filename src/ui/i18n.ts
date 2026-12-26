export type Lang = 'km' | 'en';
type P = [km: string, en: string];
export const T = {
  appName: ['តាមដានទីផ្សារ', 'Market Watch'],
  disclaimer: [
    'នេះជាព័ត៌មានសិក្សា មិនមែនដំបូន្មានវិនិយោគ ឬការអញ្ជើញឲ្យទិញលក់ទេ។ Crypto និងមាសអាចបាត់តម្លៃខ្លាំងក្នុងពេលខ្លី រួមទាំងអាចបាត់បង់លុយភាគច្រើន ឬទាំងអស់។ លទ្ធផលកន្លងមកមិនប្រាប់លទ្ធផលថ្ងៃក្រោយទេ។ តំបន់ទិញ លក់ និងហានិភ័យ ជាលទ្ធផលរបស់ច្បាប់គណនា អាចខុស។ ពិនិត្យតម្លៃជាមួយប្រភពផ្ទាល់ខ្លួន មុនសម្រេចចិត្ត។',
    'This is educational information, not investment advice or an invitation to buy or sell. Crypto and gold can lose a lot of value quickly, and you can lose most or all of your money. Past results do not tell future results. The buy, sell and risk zones are the output of calculation rules and can be wrong. Check prices with your own source before deciding.'],
  buyZone: ['តំបន់មើលទិញ', 'Buy-watch zone'], sellZone: ['តំបន់មើលលក់ ឬចេញ', 'Sell or exit watch zone'],
  shortZone: ['តំបន់មើលលក់ខ្លី', 'Short-watch zone'], riskZone: ['តំបន់ហានិភ័យ', 'Risk zone'],
  invalidation: ['ចំណុចបែក', 'Invalidation'], wait: ['ឈប់សិន', 'Stand aside'],
  stale: ['ទិន្នន័យចាស់ កុំប្រើសម្រេចចិត្ត', 'Old data. Do not use it to decide'],
  nextRun: ['វិភាគបន្ទាប់', 'Next run'], agreement: ['កម្រិតស្របគ្នា', 'Agreement'],
  agreementNote: ['ចំនួនលក្ខខណ្ឌដែលស្របគ្នា មិនមែនឱកាសចំណេញទេ', 'How many conditions agree. Not a chance of profit'],
  lastRun: ['វិភាគចុងក្រោយ', 'Last run'], age: ['អាយុទិន្នន័យ (នាទី)', 'Data age (min)'],
  warning: ['មិនមែនសញ្ញាទិញលក់ ឬដំបូន្មានវិនិយោគ', 'Not a trading signal or advice'],
  goldFirst: ['មាសមុន', 'Gold first'], cryptoFirst: ['គ្រីបតូមុន', 'Crypto first'],
  home: ['ទំព័រដើម', 'Home'], method: ['វិធីគណនា', 'Method'], settings: ['ការកំណត់', 'Settings'], back: ['ត្រឡប់', 'Back'],
  up: ['ឡើង', 'up'], down: ['ចុះ', 'down'], h24: ['២៤ ម៉ោង', '24h'], targets: ['គោលដៅដែលត្រូវមើល', 'Levels to watch'],
  rr: ['ផលធៀបរង្វាន់លើហានិភ័យ', 'Reward to risk'], reasons: ['ហេតុផល', 'Reasons'], conflicts: ['ចំណុចត្រូវប្រយ័ត្ន', 'Cautions'],
  history: ['ប្រវត្តិការវិភាគ', 'Run history'], changed: ['ផ្លាស់ពីមុន', 'Changed'], error: ['ទាញទិន្នន័យមិនបាន', 'Could not load data'],
  oldShown: ['កំពុងបង្ហាញទិន្នន័យចាស់', 'Showing the old snapshot'], loading: ['កំពុងទាញទិន្នន័យ…', 'Loading…'], noData: ['គ្មានទិន្នន័យ', 'No data'],
  counter: ['ផ្ទុយនិន្នាការ ហានិភ័យខ្ពស់', 'Counter-trend, higher risk'],
  planNote: ['ផែនការខាងក្រោមប្រើគ្រប់ក្របខណ្ឌពេល។ ការប្ដូរក្រាបមិនប្ដូរផែនការទេ។', 'The plan below uses all timeframes. Switching the chart does not change it.'],
  forming: ['ទៀនស្រាល = មិនទាន់បិទ', 'Faded candle = not closed yet'],
  language: ['ភាសា', 'Language'], shorts: ['បង្ហាញខ្លី', 'Show shorts'],
  shortWarn: ['ព្រមានខ្លាំង៖ ការលក់ខ្លីអាចខាតលើសលុយដើម ជាពិសេសបើប្រើលុយខ្ចី។', 'Strong warning: short selling can lose more than you put in, especially with borrowed money.'],
  sound: ['សំឡេងពេលមានការផ្លាស់ប្ដូរ', 'Sound on changes'], visible: ['ទីផ្សារដែលបង្ហាញ', 'Visible markets'],
  prices: ['តម្លៃជាការប្រមាណ មិនមែនតម្លៃដែលឈ្មួញរបស់អ្នកធានាឲ្យទេ។', 'Prices are indicative, not a dealable quote from your broker.'],
} satisfies Record<string, P>;
export const t = (lang: Lang, k: keyof typeof T) => T[k][lang === 'km' ? 0 : 1];

export const STATUS: Record<string, P> = {
  BUY_WATCH: ['មើលទិញ', 'Buy watch'], SELL_WATCH: ['មើលលក់ ឬចេញ', 'Exit watch'], SHORT_WATCH: ['មើលលក់ខ្លី', 'Short watch'],
  STAND_ASIDE: ['ឈប់សិន', 'Stand aside'], NO_TRADE: ['គ្មានគម្រោង', 'No trade'], INVALIDATED: ['គំនិតខុសហើយ', 'Invalidated'], DATA_STALE: ['ទិន្នន័យចាស់', 'Old data'],
};
export const REGIME: Record<string, P> = {
  TREND_UP: ['និន្នាការឡើង', 'Uptrend'], TREND_DOWN: ['និន្នាការចុះ', 'Downtrend'], RANGE: ['រត់ក្នុងក្របខណ្ឌ', 'Range'], SHOCK: ['រញ្ជួយខ្លាំង', 'Shock'], UNKNOWN: ['មិនទាន់ដឹង', 'Unknown'],
};
export const CODES: Record<string, P> = {
  REGIME_TREND_UP: ['ក្រាបបួនម៉ោង៖ និន្នាការឡើង', 'Four-hour: uptrend'], REGIME_TREND_DOWN: ['ក្រាបបួនម៉ោង៖ និន្នាការចុះ', 'Four-hour: downtrend'], REGIME_RANGE: ['ក្រាបបួនម៉ោង៖ រត់ក្នុងក្របខណ្ឌ', 'Four-hour: range'],
  DAILY_UP: ['ក្រាបថ្ងៃ៖ ឡើង', 'Daily: up'], DAILY_DOWN: ['ក្រាបថ្ងៃ៖ ចុះ', 'Daily: down'], DAILY_MIXED: ['ក្រាបថ្ងៃ៖ មិនច្បាស់', 'Daily: mixed'], DAILY_LIMITED: ['ទិន្នន័យប្រចាំថ្ងៃមានកម្រិត', 'Daily bias is limited'],
  ABOVE_EMA200: ['តម្លៃលើ EMA200 ប្រចាំថ្ងៃ', 'Above the daily EMA200'], BELOW_EMA200: ['តម្លៃក្រោម EMA200 ប្រចាំថ្ងៃ', 'Below the daily EMA200'], NO_EMA200: ['ប្រវត្តិមិនគ្រប់សម្រាប់ EMA200 ប្រចាំថ្ងៃ', 'Not enough history for daily EMA200'],
  PULLBACK: ['តម្លៃមិនរត់ឆ្ងាយពី EMA20', 'Price is not chasing away from EMA20'], CHASING: ['តម្លៃរត់ឆ្ងាយពេក', 'Price has run too far'],
  RSI_OK: ['RSI ស្ថិតក្នុងកម្រិតដែលទទួលបាន', 'RSI is in the accepted range'], RSI_OUT: ['RSI មិនទាន់សម', 'RSI does not fit'],
  ZONE_OVERLAP: ['តំបន់ EMA ត្រួតគ្នានឹងតំបន់ទ្រ', 'EMA zone overlaps support or resistance'], NO_ZONE: ['គ្មានតំបន់ត្រួតគ្នា', 'No overlapping zone'],
  RR_OK: ['រង្វាន់ធៀបហានិភ័យយ៉ាងតិច ១.៥', 'Reward to risk is at least 1.5'], RR_LOW: ['រង្វាន់ធៀបហានិភ័យទាបពេក', 'Reward to risk is too low'], NO_TARGET: ['គ្មានគោលដៅសម្រាប់វាស់', 'No level to measure reward against'],
  IN_SUPPLY: ['តម្លៃចូលតំបន់ដែលធ្លាប់មានអ្នកលក់ច្រើន', 'Price is inside a supply area'], STRETCHED: ['តម្លៃឡើងលឿនពេក', 'Price is stretched'],
  COUNTER_TREND: ['ផ្ទុយនឹងក្រាបថ្ងៃ ហានិភ័យខ្ពស់ជាង', 'Against the daily chart, higher risk'], TF_DISAGREE: ['ក្រាបខ្លី និងក្រាបធំមិនស្របគ្នា', 'Short and long timeframes disagree'],
  BELOW_INVALIDATION: ['តម្លៃហួសចំណុចបែករួចហើយ', 'Price is already past invalidation'], BROKE_INVALIDATION: ['តម្លៃបានឆ្លងចំណុចបែក', 'Price passed invalidation'],
  SHOCK: ['ចលនាខ្លាំងខុសធម្មតា', 'Unusually violent movement'], NOT_ENOUGH_DATA: ['ទិន្នន័យមិនគ្រប់', 'Not enough data'], STALE: ['ទិន្នន័យចាស់', 'Data is old'],
  ATR_SHORT_HISTORY: ['វាស់ភាពរញ្ជួយដោយប្រវត្តិខ្លីជាង ២០០ ទៀន', 'Volatility ranked on fewer than 200 bars'],
  RANGE_NO_ZONE: ['ទីផ្សាររត់ក្នុងក្របខណ្ឌ គ្មានតំបន់ទិញ', 'Sideways market, no buy zone'], DOWNTREND_NO_LONG: ['និន្នាការចុះ មិនមើលទិញ', 'Downtrend, no buy watch'], SHORT_RISK: ['ការលក់ខ្លីហានិភ័យខ្ពស់ខ្លាំង', 'Shorts carry very high risk'],
  GOLD_SAMPLED: ['ទៀនមាសបង្កើតពីតម្លៃរៀងរាល់ ៥ នាទី ចំណុចខ្ពស់ទាបអាចខ្វះ', 'Gold bars are built from 5-minute samples; highs and lows may be missed'],
  GOLD_HISTORY_UNVERIFIED: ['ផ្ទៀងផ្ទាត់ប្រវត្តិមាសមិនបាន ទិសធំមានកម្រិត', 'Gold history could not be verified; higher-timeframe bias is limited'],
  GOLD_SOURCES_DIFFER: ['ប្រភពតម្លៃមាសពីរខុសគ្នាខ្លាំង', 'The two gold sources disagree'],
};
export const pick = (lang: Lang, p: P | undefined, fallback: string) => (p ? p[lang === 'km' ? 0 : 1] : fallback);
