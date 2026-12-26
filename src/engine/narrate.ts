import { fmt } from './format';
import type { Result, Sym } from './types';

export const NAMES: Record<Sym, { km: string; en: string; short: string }> = {
  XAUUSD: { km: 'មាស', en: 'Gold', short: 'XAU/USD' },
  BTCUSDT: { km: 'ប៊ីតខញ', en: 'Bitcoin', short: 'BTC' },
  ETHUSDT: { km: 'អ៊ីធើរៀម', en: 'Ethereum', short: 'ETH' },
  SOLUSDT: { km: 'សូឡាណា', en: 'Solana', short: 'SOL' },
  BNBUSDT: { km: 'ប៊ីអិនប៊ី', en: 'BNB', short: 'BNB' },
  XRPUSDT: { km: 'អិក្សអរភី', en: 'XRP', short: 'XRP' },
};

/** Template only. Every digit in the output comes from a field of the result. */
export function narrate(r: Result): Result {
  const n = NAMES[r.symbol], p = fmt(r.price), z = r.entryZone;
  const km: string[] = [], en: string[] = [];
  const say = (k: string, e: string) => { km.push(k); en.push(e); };
  if (r.stale) {
    say(`ទិន្នន័យ${n.km} (${n.short}) ចាស់ហើយ កុំប្រើសម្រេចចិត្ត។`, `${n.en} (${n.short}) data is old; do not use it to decide.`);
    say(`តម្លៃចុងក្រោយដែលមានគឺ ${p} ដុល្លារ។`, `The last available price is ${p} USD.`);
    say('យើងលាក់តំបន់ និងចំណុចបែក ព្រោះវាអាចលែងត្រូវ។', 'Zones and the invalidation level are hidden because they may no longer hold.');
    say('សូមរង់ចាំទិន្នន័យថ្មី។', 'Wait for fresh data.');
    return { ...r, plainKhmer: km.join(' '), plainEnglish: en.join(' ') };
  }
  say(`ឥឡូវ${n.km} (${n.short}) មានតម្លៃប្រហែល ${p} ដុល្លារ។`, `${n.en} (${n.short}) is about ${p} USD.`);
  const big = {
    TREND_UP: ['ក្នុងរូបភាពធំ (ក្រាបបួនម៉ោង) តម្លៃកំពុងមាននិន្នាការឡើង', 'On the four-hour chart the trend is up'],
    TREND_DOWN: ['ក្នុងរូបភាពធំ (ក្រាបបួនម៉ោង) តម្លៃកំពុងមាននិន្នាការចុះ', 'On the four-hour chart the trend is down'],
    RANGE: ['ក្នុងរូបភាពធំ (ក្រាបបួនម៉ោង) តម្លៃកំពុងរត់ចុះឡើងក្នុងក្របខណ្ឌ', 'On the four-hour chart the price is moving sideways'],
    SHOCK: ['តម្លៃកំពុងរញ្ជួយខ្លាំងខុសធម្មតា', 'The price is swinging unusually hard'],
    UNKNOWN: ['ទិន្នន័យមិនគ្រប់ដើម្បីដឹងទិសធំ', 'There is not enough data to judge the bigger direction'],
  }[r.regime];
  const counter = r.conflicts.includes('COUNTER_TREND');
  say(`${big[0]}${counter ? ' តែគំនិតនេះផ្ទុយនឹងក្រាបប្រចាំថ្ងៃ ដូច្នេះហានិភ័យខ្ពស់ជាង' : ''}។`,
      `${big[1]}${counter ? ', but this idea goes against the daily chart, so risk is higher' : ''}.`);

  if (r.status === 'INVALIDATED' && r.invalidation != null) {
    say(`តម្លៃបានឆ្លងចំណុចបែក ${fmt(r.invalidation)} ហើយ។`, `The price has passed the invalidation level ${fmt(r.invalidation)}.`);
    say('គំនិតមុននេះខុសហើយ។', 'The earlier idea was wrong.');
    say('នេះមិនមែនមានន័យថាត្រូវធ្វើផ្ទុយវិញទេ។', 'This does not mean you should do the opposite.');
  } else if (z && r.invalidation != null) {
    const lo = fmt(z.low), hi = fmt(z.high), inv = fmt(r.invalidation);
    const label = z.side === 'buy' ? ['តំបន់មើលទិញ', 'Buy-watch zone'] : z.side === 'sell' ? ['តំបន់មើលលក់ ឬចេញ', 'Sell or exit watch zone'] : ['តំបន់មើលលក់ខ្លី', 'Short-watch zone'];
    say(`${label[0]} គឺចន្លោះ ${lo} ដល់ ${hi}។`, `${label[1]}: ${lo} to ${hi}.`);
    say(`ចំណុចបែកគឺ ${inv}។`, `Invalidation level: ${inv}.`);
    say(z.side === 'buy' ? `បើតម្លៃធ្លាក់ដល់ ${inv} គំនិតនេះខុស។` : `បើតម្លៃឡើងដល់ ${inv} គំនិតនេះខុស។`,
        z.side === 'buy' ? `If the price falls to ${inv}, the idea is wrong.` : `If the price rises to ${inv}, the idea is wrong.`);
  } else {
    say('ពេលនេះគ្មានតំបន់ច្បាស់លាស់ទេ ហើយក៏គ្មានចំណុចបែកដែរ។', 'There is no clear zone and no invalidation level right now.');
    say('ឈប់សិន ហើយរង់ចាំការវិភាគបន្ទាប់។', 'Stand aside and wait for the next run.');
    say('ការស្មានតំបន់ដោយគ្មានលក្ខខណ្ឌគ្រប់ អាចនាំឲ្យខុស។', 'Guessing a zone without the conditions can easily be wrong.');
  }
  return { ...r, plainKhmer: km.join(' '), plainEnglish: en.join(' ') };
}
