import { createAccounts } from './accounts.js';
import { createCatalog } from './catalog.js';
import { createDrawer } from './drawer.js';
import { createReports } from './reports.js';

/** Wires the business modules to one database and one clock. */
export function createServices(db, { now = Date.now, timeZone = 'Asia/Baghdad' } = {}) {
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  });
  const local = () => {
    const p = Object.fromEntries(format.formatToParts(now()).map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, hour: p.hour };
  };
  const ctx = { db, now, local };
  return {
    today: () => local().date,
    timeZone,
    accounts: createAccounts(ctx),
    catalog: createCatalog(ctx),
    drawer: createDrawer(ctx),
    reports: createReports(ctx),
  };
}
