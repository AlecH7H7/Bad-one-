# Phone alerts: Claude rings your phone

Two small scripts, no dependencies (Node 18+).

| Script | What it does |
|---|---|
| `call.mjs "message"` | Calls `MY_PHONE` right now and reads the message aloud (twice). |
| `crypto-watch.mjs bitcoin below 90000` | Checks the price once and calls you only if it crossed your limit. |

## One-time setup
1. Sign up at https://www.twilio.com. The trial is free, but it can only call numbers you have verified.
2. In the Twilio console, copy your **Account SID** and **Auth Token**, and get a **phone number**.
3. On a trial account, verify your own mobile under *Phone Numbers → Verified Caller IDs*.
4. `cp .env.example .env` and fill in the four values.

## Use
```bash
node phone-alerts/call.mjs "Your build finished"
node phone-alerts/crypto-watch.mjs ethereum above 5000
```

In a Claude cloud session the Twilio login is a saved network secret, so leave `TWILIO_AUTH_TOKEN`
out of `.env` and run with `NODE_USE_ENV_PROXY=1` so the request goes through the proxy that adds it.

To watch prices continuously, run `crypto-watch.mjs` on a schedule (for example cron every 15 minutes),
or ask Claude: "check BTC every hour and call me if it drops below 90k".
In a Claude session you can also just say "call me and tell me X".
