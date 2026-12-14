# asherah · security audit

audit date 2026-12-14 · scope: everything in this repo (static site, no backend) · framework: the domain map from the "cybersecurity knowledge map" artifact, applied to the domains a static web app actually touches.

## attack surface

- static html, css and js only, served by vercel. no server code, no database, no api, no forms, no logins.
- zero third-party code: no npm packages, no cdn scripts, no web fonts, no analytics.
- browser storage: `localStorage` keys `asherah-log` (sessions + journal notes), `asherah-safety`, `asherah-mode`.
- browser apis: web audio, speech synthesis, service worker, install prompt.

## findings and fixes

| # | domain | finding | severity | status |
|---|---|---|---|---|
| 1 | browser · xss | content is rendered with `innerHTML`. everything goes through `esc()`, but `esc()` didn't escape `'` and some ids were inserted raw | medium (defence in depth: all content is first-party) | **fixed**: `esc()` now covers `& < > " '`, every id is escaped |
| 2 | browser · xss | no content security policy | medium | **fixed**: strict CSP in `vercel.json`: `default-src 'self'`, no inline scripts or styles, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'` |
| 3 | browser · csp | inline `<script>` and inline `style=""` attributes on the landing page would break a strict CSP | low | **fixed**: moved to `main.js` and css classes |
| 4 | browser · clickjacking | site could be framed | medium | **fixed**: `frame-ancestors 'none'` and `X-Frame-Options: DENY` |
| 5 | network · tls | no hsts | low (vercel serves https) | **fixed**: `Strict-Transport-Security` 2 years, includeSubDomains, preload; `upgrade-insecure-requests` |
| 6 | browser · mime | content sniffing | low | **fixed**: `X-Content-Type-Options: nosniff` |
| 7 | browser · fingerprinting / privacy | no permissions policy | low | **fixed**: camera, mic, geolocation, payment, usb, bluetooth, serial, hid and topics all denied; `Referrer-Policy: strict-origin-when-cross-origin` |
| 8 | browser · cross-origin | no isolation headers | low | **fixed**: `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin` |
| 9 | software · debug | `window.__asherahTraining` (with a `seek()` that changes session state) was exposed on every page | low | **fixed**: only defined on `file:` and `localhost` |
| 10 | human · privacy | journal notes are stored in plain text on the device, with no way to remove them (shared or public computers) | medium | **fixed**: "delete my data" wipes every asherah key; the page states that data stays on the device |
| 11 | browser · prototype pollution | values read back from `localStorage` were trusted | low | **fixed**: reading mode is allow-listed (`original`/`simple`/`both`), the url hash must match `^[a-z]+$`, and lookups by id are harmless for `__proto__` (they only read `.name`) |
| 12 | browser · service worker abuse | a service worker can cache attacker content or hijack requests | low | **mitigated**: it only handles same-origin `GET`s, only caches `res.ok` + `type === 'basic'`, caches are versioned and old ones deleted, `sw.js` is served `no-cache`, and it registers only over https |
| 13 | supply chain | dependency poisoning, typosquatting, cdn compromise | none | **n/a**: no dependencies, everything self-hosted, so no SRI is needed |
| 14 | human · deception | the old landing page had app store / google play buttons pointing to `#` (fake store links) | low | **fixed**: replaced with a real install button (pwa) and per-device instructions |
| 15 | physical · photosensitivity | visuals pulsing at the beat rate (4–30 hz) could trigger seizures | high if present | **not present**: the orb breathes on a 10 s cycle and the wave visualiser moves smoothly; nothing flashes at the beat frequency. `prefers-reduced-motion` turns motion off |
| 16 | human · safety | audio entrainment and health | medium | **mitigated**: safety gate before the first session (headphones, never while driving, epilepsy/medical, not treatment), fixed low tone level |
| 17 | legal | monroe institute material | n/a | the booklets are not reproduced: guides are original writing with short attributed quotes. the army report is public domain |

## not applicable (no surface)

server-side injection (sql, ssrf, rce), auth and session hijacking, csrf (no state-changing requests), cors, secrets in code (none), dns/bgp (vercel-managed), hardware, rf, bluetooth.

## residual risks and recommendations

- **shared devices:** anyone using the same browser profile can read the journal. the delete button helps; add a lock or passphrase only if notes become sensitive.
- **speech synthesis:** cues are spoken by the operating system's voice engine. on some platforms that may go through a cloud tts service. cue text is fixed and contains no user data.
- **domain:** when a custom domain is attached on vercel, submit it to hstspreload.org only after confirming every subdomain serves https.
- **re-audit** whenever a backend, accounts, analytics or third-party scripts are added. the csp will block them until they are explicitly allowed, which is intended.

## how to verify

```bash
curl -sI https://<your-domain>/ | grep -iE "content-security|strict-transport|x-frame|permissions|referrer|x-content"
```

then check https://securityheaders.com and https://observatory.mozilla.org against the live url.
