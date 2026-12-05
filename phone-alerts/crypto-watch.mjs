#!/usr/bin/env node
// Check a crypto price once and ring your phone if it crosses your limit.
// Usage: node crypto-watch.mjs <coin> <below|above> <usd-price>
//   node crypto-watch.mjs bitcoin below 90000
//   node crypto-watch.mjs ethereum above 5000
// Run it on a schedule (cron, or ask Claude to set up a scheduled task).
import { callMe } from './call.mjs';

const [coin = 'bitcoin', dir = 'below', limitArg] = process.argv.slice(2);
const limit = Number(limitArg);
if (!['below', 'above'].includes(dir) || !Number.isFinite(limit)) {
  console.error('Usage: node crypto-watch.mjs <coin> <below|above> <usd-price>');
  process.exit(2);
}

const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coin)}&vs_currencies=usd`;
const data = await (await fetch(url)).json();
const price = data?.[coin]?.usd;
if (typeof price !== 'number') {
  console.error(`No price for "${coin}"`, data);
  process.exit(1);
}

const hit = dir === 'below' ? price < limit : price > limit;
console.log(`${coin}: $${price} (alert when ${dir} $${limit}) -> ${hit ? 'CALLING' : 'ok'}`);
if (hit) {
  const id = await callMe(
    `${coin} is now ${Math.round(price)} dollars, which is ${dir} your limit of ${limit} dollars.`
  );
  console.log(`Call placed (${id})`);
}
