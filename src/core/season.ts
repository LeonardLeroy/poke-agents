/** Seasons of the lab: the real one from the month (northern hemisphere), or one picked in the layout editor. */
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];
/** What the editor stores: a season, or `auto` to follow the calendar. */
export type SeasonChoice = Season | 'auto';

/** March to May is spring, June to August summer, September to November autumn, December to February winter. */
export const seasonOf = (date: Date): Season => SEASONS[Math.floor(((date.getMonth() + 10) % 12) / 3)]!;

/** The season choice of a stored or posted value; anything unknown follows the calendar. */
export const cleanSeason = (value: unknown): SeasonChoice => (SEASONS.includes(value as Season) ? (value as Season) : 'auto');

export const seasonFor = (choice: SeasonChoice, date: Date): Season => (choice === 'auto' ? seasonOf(date) : choice);
