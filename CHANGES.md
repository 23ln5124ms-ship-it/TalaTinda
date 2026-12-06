# Review fixes

## Bugs fixed
1. **Credit sale of a ₱0 item crashed with HTTP 500** (database CHECK failure). Now a clear 400 message.
2. **Helpers could see cost prices** through POST /api/sales and GET /api/sales/:id (`unit_cost`). Now removed for helpers.
3. **Malformed sale items** (`[null]`) caused a 500. Now a 400. `true`, `[2]` and blanks are no longer accepted as quantities/amounts.
4. **No upper limits**: a price of 1e308 became Infinity (null in JSON). Prices max ₱10,000,000; quantities/stock max 1,000,000.
5. **AUTH_SECRET example value was accepted**, so anyone could forge an owner token. Production now refuses missing/example/short secrets (checked at start-up); development prints a warning.
6. **Old tokens stayed valid after a password reset** for up to 12 hours. Tokens are now tied to the password.
7. **Login rate limit behind a proxy** blocked everyone at once; set `TRUST_PROXY=1` when hosted. Also stopped the attempts map growing forever.
8. **Sales exports and the daily report were silently cut at 1000 rows.**
9. **Impossible dates** (2026-02-31) were accepted.
10. **CSV export**: temp files piled up in /exports and could overwrite each other; they are now unique and deleted after download. Formula-injection guard also covers tab/CR.
11. **Archived customers could never be restored** from the UI. Owners now have "Show archived" + "Restore".
12. **Reports ignored utang payments collected.** Added "Utang collected".
13. Sales page now warns when only the latest 300 sales are shown.
14. Email format is validated when creating a helper.

## Still to decide (not changed)
- Money is stored as REAL (floating point). Works thanks to rounding; storing centavos as integers is safer long-term.
- No void/refund for a wrong sale or payment, and no GCash/e-wallet payment type.
- No idempotency key: if the network drops after the server saved a sale, pressing "Record sale" again creates a second sale.
- Icons/charts/fonts load from CDNs, so the browser needs internet.

New tests: tests/hardening.test.js
