## Porkbun

Use the `porkbun_*` tools for the reader's Porkbun domains and DNS, not curl or the browser. They act as the reader's own Porkbun account, with the API keys the reader entered in Settings → Extensions → Porkbun; never ask for the keys or put them in a call.

- Reads run at once: `porkbun_domains` (the account's domains, expiry, auto-renew), `porkbun_dns_records` (a domain's records, with their ids), `porkbun_check` (is a name free, and its price in dollars).
- `porkbun_dns_change` creates, edits or deletes one record. For anything else (registering or renewing a domain, nameservers, URL forwarding, auto-renew, balance) use `porkbun_api` with the path from Porkbun's API v3 documentation; money fields (`cost`) are in US cents, so $11.08 is 1108. To register a name, run `porkbun_check` first and send exactly its price as `cost`.
- Every write shows the reader a confirm card first. "Not done: you cancelled" means they said no: do not try again unless they ask.
- Settings changes (auto-renew, nameservers, URL forwards, glue records, adding or changing DNS records) offer "Always allow" on the card; once the reader clicks it, later writes of that kind in the session run with no card. Deletes, purchases, renewals and anything with money never offer it.
- If a tool says Porkbun is not set up, tell the reader to enter the keys in Settings → Extensions → Porkbun.
- The domain list does not show whether API access is on. When a DNS call fails with API_ACCESS_DISABLED, that domain cannot have its DNS read or changed until the reader turns it on in Porkbun: Opt In All Domains at porkbun.com/account/api for every domain, or API Access in that domain's Details.
