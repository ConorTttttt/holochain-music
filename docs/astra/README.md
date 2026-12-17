# Shared Music UI review

The opt-in React player keeps the native Python audio engine and HWC browser adapter. The classic interface remains the default. The same views render at mobile widths. This branch adds no native phone runtime.

## Integration history

| Source | Revision | Disposition |
| --- | --- | --- |
| Music main | a3bd1e63a83ca1cdeb799016dd987f3f7d5cdc50 | Common history |
| #59 ccr-a374655a-i2n45d | 4cd6f171abb3ed87c6fe941151adefa8d7cdb3b7 | Open draft on claude/holochain-music-web-browser-53gri5, included through #61 |
| #60 feat/unified-react-frontend | 725c9265e3f5491a9807b4efa61ff172bdcfea81 | Open draft on main. Merged the two remaining documentation and Debian packaging commits |
| #61 feat/unified-react-browser | 85b446d800ab42107c08262d3f96e2fd8869733a | Open draft on #59, integration base |
| feat/unyt-studio-toggle | 03e16ccf9d4ee0558ea8fd8ab8fe38a77f39451b | Merged the entire Sandbox payments, earnings and preference chain. Preserved React and reader package data |
| feat/astra-shared-ui | c2cac2a35473de6bc032295e9aae6b94b15728fe | Tested implementation before evidence commit |
| Media Core main | 9027a1026dff0bf62f655dfbbb99ec54fd0a44f9 | Unchanged |

Review the shared UI with `git diff 85b446d..HEAD -- frontend`. The payment engine came from the separate Unyt branch in merge 7e53a45. No DNA files changed relative to #61. The supplied export already matched Home, Search, History, album, playlist and queue views and the core stylesheet. We retained their React implementation, local styling, theme choices, artwork accents, skeletons and navigation. The export's mock fallback and AI Studio server were excluded. The explicit demo target stays separate.

## Capability matrix

| Feature | Native React | HWC React | Mobile viewport |
| --- | --- | --- | --- |
| Identity | Loopback launcher session | Extension and configured cells | Same adapter as host |
| Browse, search, requests and grants | Online conductor | HWC listener | Shared responsive views |
| Playback and queue | Native verified audio, persistent mini-player UI | Browser player, session queue | Mini-player and full-screen controls |
| Library | Local licences and downloads, verification, export, playlists and favourites | Grant-backed library, no offline export or playlists | Host capabilities apply |
| Studio | Profile setting controls publishing, releases, requests and earnings | Hidden | Four listener tabs or five with Studio |
| Unyt Sandbox | Artist page rentals, purchases and discounted albums, queued review, purchased receipts and sale journal | Checkout unavailable | Native adapter required |

A request or external link never confers rights. The artist-side verifier and signed grants remain authoritative. See [Sandbox configuration](../unyt-verification.md). Use classic desktop to configure payment destinations and pricing, manually review paid requests and see detailed balance and ranking reports. Hiding Studio changes only a preference. It does not pause background verification.

## Visual evidence

The before set uses #61's presentation with the merged backend. The initial authentication probe left a transient launcher notice in some baseline captures. The after set waits for the actual session. The offline fixture uses an encrypted half-second test tone with no cover. The record placeholder and illustrative seek bars are intentional. The earlier p2 screenshot shows a different cover size and inline queue. The current export uses a larger cover and a separate queue panel. We retained the current layout. No demo artwork was introduced.

| Width | Native before | Native after | Browser without configuration |
| --- | --- | --- | --- |
| 360 | [Library](before/library-360.png) | [Library](after/library-360.png) | [Settings](after/browser-360.png) |
| 390 | [Library](before/library-390.png) | [Library](after/library-390.png) | [Settings](after/browser-390.png) |
| 768 | [Library](before/library-768.png) | [Library](after/library-768.png) | [Settings](after/browser-768.png) |
| 1024 | [Library](before/library-1024.png) | [Library](after/library-1024.png) | [Settings](after/browser-1024.png) |
| 1440 | [Library](before/library-1440.png) | [Library](after/library-1440.png) | [Settings](after/browser-1440.png) |

[Settings before](before/settings.png) · [Settings after](after/settings.png) · [Listener](after/listener.png) · [Studio](after/studio.png) · [Mini-player](after/holochain-music-native-mobile.png) · [Now Playing](after/now-playing.png)

## Validation

| Check | Passed | Failed | Skipped |
| --- | --- | --- | --- |
| Media Core Rust tests | 7 | 0 | 0 |
| Storage and catalogue integrity | 9 | 0 | 0 |
| MoQ release tests | 8 | 0 | 0 |
| Python with MoQ and storage binaries | 456 | 0 | 15 |
| Frontend Node tests | 23 | 0 | 0 |
| Web Node tests | 19 | 0 | 0 |
| Chromium crypto | 23 grant verdicts, 6 canonical vectors, 4 chunks | 0 | 0 |

Media Core formatting and Clippy, storage Wasm check, TypeScript, locked npm install, three Vite targets, wheel contents and native launcher passed. Chromium tested missing and expired authentication, null-output playback, persisted favourites, queue insertion, Studio persistence, four themes, responsive navigation and Now Playing. Browser checks covered missing web-config.json, capability gating, subpath assets and fixture exclusion. Checkout, reader and verification tests used fixtures. No live funds moved.

Run with Node 24, Python 3.12 and the project dependencies installed from the Music checkout.

```sh
(cd frontend && npm ci && npm run typecheck && npm test && npm run build && npm run build:browser)
export HM_CHROMIUM_PATH=/usr/bin/chromium
PYTHONPATH=tests:. python frontend/tests/native-smoke.py
node frontend/tests/browser-smoke.mjs
python -m holochain_music start --react --offline --audio null
```

Set HM_SCREENSHOTS to an output directory for captures. The Python skips comprise seven opt-in conductor tests and eight Windows checks. Next run native grant and HWC interoperability CI with the pinned bridge, packed hApp, extension and gateway. Verify a live Sandbox order and receipt before expanding payment support. Physical audio, mobile devices, installers and live settlement remain untested. Review artwork and longer tracks on real devices.
