import { t, type Lang } from './i18n';
const TEXT: Record<Lang, [string, string][]> = {
  km: [
    ['EMA គឺជាអ្វី', 'EMA ជាតម្លៃមធ្យមដែលផ្ដល់ទម្ងន់ច្រើនលើតម្លៃថ្មីៗ។ EMA20, 50 និង 200 ជួយមើលទិសខ្លី មធ្យម និងវែង។'],
    ['RSI និង ATR', 'RSI វាស់ថាតម្លៃឡើង ឬចុះលឿនប៉ុណ្ណា ក្នុងមាត្រដ្ឋានពីសូន្យដល់មួយរយ។ ATR វាស់ថាជាមធ្យមតម្លៃរំកិលប៉ុន្មានក្នុងមួយទៀន។'],
    ['តំបន់', 'តំបន់មើលទិញ គឺកន្លែងដែលចន្លោះ EMA ត្រួតគ្នានឹងកន្លែងដែលតម្លៃធ្លាប់ងើបវិញ។ បើមិនត្រួតគ្នា គ្មានតំបន់ទេ។'],
    ['ចំណុចបែក', 'ចំណុចបែក គឺតម្លៃដែលបើទៅដល់ មានន័យថាគំនិតនេះខុស។ តំបន់ហានិភ័យ គឺចន្លោះពីគែមតំបន់ទៅចំណុចបែក។'],
    ['រង្វាន់ធៀបហានិភ័យ (R:R)', 'គឺចម្ងាយទៅគោលដៅដំបូង ចែកនឹងចម្ងាយទៅចំណុចបែក។ បើតិចជាង ១.៥ យើងមិនបង្ហាញគម្រោងទេ។'],
    ['តំបន់ជាការសន្មត', 'តំបន់មួយជាសម្មតិកម្មដែលត្រូវតាមដាន មិនមែនការសន្យាទេ។ តម្លៃអាចរំលងវា ឬមិនទៅដល់វា។'],
    ['កម្រិតស្របគ្នា', 'លេខនេះរាប់ថាមានលក្ខខណ្ឌប៉ុន្មានស្របគ្នា។ វាមិនមែនជាឱកាសឈ្នះ ឬឱកាសចំណេញទេ។'],
  ],
  en: [
    ['EMA', 'An average price that gives more weight to recent prices. EMA20, 50 and 200 show short, medium and long direction.'],
    ['RSI and ATR', 'RSI measures how fast price has risen or fallen on a scale from zero to one hundred. ATR measures how far price usually moves in one candle.'],
    ['Zone', 'A buy-watch zone is where the EMA band overlaps a place price bounced before. No overlap means no zone.'],
    ['Invalidation', 'The price that shows the idea was wrong. The risk zone runs from the zone edge to that price.'],
    ['Reward to risk (R:R)', 'Distance to the first level divided by distance to invalidation. Below 1.5, no plan is shown.'],
    ['A zone is a hypothesis', 'It is something to watch, not a promise. Price can jump past it or never reach it.'],
    ['Agreement', 'A count of conditions that agree. It is not a chance of winning or of profit.'],
  ],
};
export const Method = ({ lang }: { lang: Lang }) => (
  <section className="card">
    <h2>{t(lang, 'method')}</h2>
    {TEXT[lang].map(([h, p]) => <div key={h}><h3>{h}</h3><p>{p}</p></div>)}
    <p className="warn">{t(lang, 'disclaimer')}</p>
  </section>
);
