#!/usr/bin/env node
// Ring your phone and read a message aloud, using Twilio.
// Usage: node call.mjs "Bitcoin just dropped below 90,000 dollars"
//
// Needs (in phone-alerts/.env or the environment):
//   TWILIO_ACCOUNT_SID  - from console.twilio.com (starts with AC)
//   TWILIO_AUTH_TOKEN   - from console.twilio.com
//   TWILIO_FROM         - your Twilio phone number, e.g. +15551234567
//   MY_PHONE            - the number to ring, e.g. +15557654321
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const envFile = join(here, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

export async function callMe(message) {
  const missing = ['TWILIO_ACCOUNT_SID', 'TWILIO_FROM', 'MY_PHONE'].filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Missing settings: ${missing.join(', ')}`);
  const sid = process.env.TWILIO_ACCOUNT_SID;
  // In a Claude cloud session the network proxy adds the saved login itself,
  // so only send one when a token is set locally.
  const token = process.env.TWILIO_AUTH_TOKEN;

  // Trial accounts can't send custom call instructions, so use Twilio's hosted
  // "message" helper, which reads each Message[n] aloud.
  const safe = String(message).replace(/[<>&"']/g, ' ').slice(0, 500);
  const url =
    'https://twimlets.com/message?' +
    new URLSearchParams({ 'Message[0]': `Hi, this is Claude. ${safe}`, 'Message[1]': `Again: ${safe}` });

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, {
    method: 'POST',
    headers: {
      ...(token && { Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64') }),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: process.env.MY_PHONE, From: process.env.TWILIO_FROM, Url: url }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Twilio error ${res.status}: ${body.message || JSON.stringify(body)}`);
  return body.sid;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const msg = process.argv.slice(2).join(' ') || 'You asked me to call you.';
  callMe(msg)
    .then((id) => console.log(`Calling now (call ${id})`))
    .catch((e) => {
      console.error(e.message);
      process.exit(1);
    });
}
