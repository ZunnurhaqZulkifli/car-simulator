# Pad connection log: checks

The scripts start their own copy of `scripts/pad-relay.mjs` on a spare port (`PAD_PORT`, and the next one up for its
Wi-Fi side). They put a fake `tailscale` on PATH, so the copy never re-points `tailscale serve` and never touches the
clipboard. They point `PAD_CERT_DIR` at a temp dir, so they never use the real certificate or token in
`storage/app/private/pad/`: lan-test.mjs makes its own certificate there, the others leave it empty. None of them goes
near the real relay on :8765 / :8766, which the phone and the drive page use. Run them while you drive if you like.

```sh
node tools/pad/relay-test.mjs              # ~10 s, the relay's own checks
node tools/pad/lan-test.mjs                # ~3 s, the Wi-Fi way in (https on PAD_PORT+1) and scripts/pad-cert.sh
node tools/pad/page-probe.mjs <out dir>    # ~35 s, public/pad.html in headless Chrome, screenshots in <out dir>
node tools/pad/map-probe.mjs <out dir>     # ~5 s, Map tab drag / pinch / twist / double tap, the header's Settings button (WORLD=<json>: a real mapOverview() dump)
```

To test a staged copy before it goes live, pass its relay as the last argument. The relay serves the `public/pad.html`
next to it: `<stage>/scripts/pad-relay.mjs` serves `<stage>/public/pad.html`. Symlink `node_modules` into `<stage>` so
`ws` resolves.

**relay-test.mjs** fakes a phone and a drive page (and `tailscale` reporting a made-up tailnet name, and `pbcopy`)
and checks:
- Only the app, the pad itself and this Mac's own tailnet name may connect: another tailnet's page, plain http and
  other sites are refused. The phone link goes to the drive page and the clipboard.
- `{hb}` reaches phones only, once a second.
- A client that sends no pong is terminated after 6-8 s and logged as `client-timeout`, then `client-close` (code 1006).
- A drive page gets the `padEvents` backlog on connect (the last 100), then live one-item arrays.
- `padLog` entries are written to the log one line each, and still forwarded.
- Junk JSON doesn't take the relay down.
- Ping and pong pass straight through.
- Every log line starts with an ISO time.
- With no certificate there's no Wi-Fi side, and the phone link is Tailscale's.

**lan-test.mjs** runs `scripts/pad-cert.sh` (the one beside the relay) twice into a temp dir, then starts the relay
with that certificate and checks:
- A rerun keeps the CA and the token (128-bit base64url) and renews the certificate.
- The CA has keyCertSign, lasts 10 years and may only vouch for `.local` names. The certificate has this Mac's
  lower-case `.local` name in its SAN, serverAuth, 825 days at most, SHA-256 and P-256. macOS's own verifier
  (`security verify-cert`, iOS's rules) takes it.
- The page is served at `/<token>` only: `/`, a wrong token and any other path are 404. The http side still serves `/`.
- A websocket with no token or a wrong one is cut off, and one with the token but any origin other than
  `https://<mac>.local:<PAD_PORT+1>` is refused.
- The phone link (drive page and clipboard) is the Wi-Fi one.
- A phone that comes in over Wi-Fi swaps ping and pong with a drive page on the http side, and gets `{hb}`.
- A phone coming in the Tailscale way still works beside it.
- The token is never written to the log.

**page-probe.mjs** loads the pad from the test relay at 852×393 and 667×375, with a fake drive page that answers pings
after a delay you set. It checks:
- The readout's text and colour: `-- ms`, green below 50, amber below 120, red above.
- The header fits.
- `rtt-spike` is logged.
- With the relay frozen (SIGSTOP), the pad calls the link `stale` after 3 s. The entry waits in localStorage until the
  reconnect flushes it.
- With the relay killed for 3.5 s, the pad logs `ws-close` (1006, how long it was up) and only the first failed retry.
- Hidden and visible, boot, pagehide and pageshow are logged.
- Junk messages don't throw.

## The protocol (frozen: drive.html's Settings › Pad reads it)

| | From → to | Message |
|---|---|---|
| P1 | phone → drive | `{ ping: <performance.now() ms>, rtt: <smoothed ms or null> }` once a second |
| P2 | drive → phone | `{ pong: <the same number> }`, so RTT = `performance.now()` - pong |
| P3 | phone → drive | `{ padLog: [{ t, ev, ...flat details }] }`: the queue right after each (re)connect, then live one-item arrays |
| P4 | relay → drive pages | `{ padEvents: [{ t, ev, ...details }] }`: the last 100 when the page connects, then live |
| P5 | relay → phones | `{ hb: <Date.now()> }` once a second |

- **Phone events:** `boot {ua}`, `ws-open`, `ws-close {code, reason, clean, up}`, `ws-error`, `stale {silent}`,
  `hidden`, `visible`, `pagehide {persisted}`, `pageshow {persisted}`, `offline`, `online`, `wakelock-lost`,
  `wakelock-fail {msg}`, `rtt-spike {ms}`.
- **Relay events:** `relay-start`, `client-open {origin, kind}`, `client-close {origin, kind, code, reason, up, idle}`,
  `client-timeout {origin, kind, idle}`.

The relay's log is `storage/logs/pad-relay.log`. Relay events are written as `<time> client-close {...}`, and the
phone's entries as `<time> pad {"t":"<phone time>","ev":...}`. The Wi-Fi side adds `wi-fi link on :8766` when it's up,
or `no wi-fi link: <why>` when it couldn't start. It never logs the token.
