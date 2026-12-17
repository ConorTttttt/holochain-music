# Unified React frontend

The foundation and offline native vertical slice run on Music main using the supplied AI Studio React design. The existing Python application owns all storage, authorisation, media verification and audio output. The existing desktop interface remains the default while the React interface is opt-in. The experimental web engine remains on PRs #58 and #59.

## Build and launch

```sh
cd frontend
npm ci
npm run typecheck
npm test
npm run build
cd ..
python -m holochain_music start --react
```

Use Node 24 for build and CI. For a local offline trial, add `--offline` and use an existing profile with legally downloaded content. The native launcher uses a per-launch fragment bootstrap. React scrubs the fragment and keeps the bearer in memory, so use `holochain-music open` to reconnect after a page reload. Existing profiles use their existing native data directories and formats. Backups and restoration remain available through the native CLI.

The wheel configuration includes generated JS/CSS when built after the frontend. Debian and Windows assembly stage only the validated native manifest, entry HTML, and declared assets when they exist. Node is a build dependency. The wheel was built, inspected and launched offline in an isolated profile. Debian and Windows assembly changes were exercised through asset staging only. The normal installed launcher default still opens the legacy UI. Build the isolated demonstration with `npm run build:demo` and serve `frontend/dist-demo` through a static HTTP server if needed. Its sample data, mock images, and mock operations are excluded from native assets.

## Architecture and trust

`frontend/src/api/apiClient.ts` is the presentation contract over the authenticated, same-origin native HTTP API. The build selects a native or demo dependency at bundle resolution. `capabilities.ts` records native requirements. The backend independently enforces playback, export, access, request and settings restrictions. A serial request lane orders native player snapshots and commands. The React lifecycle schedules the next snapshot after completion, slows when hidden or disconnected, invalidates seek state on track changes, and reconciles playlists from backend responses. Search and artist detail use request generations. The backend retains automatic advancement. Queue edits from concurrent clients and commands racing an automatic transition still need dedicated acceptance tests.

The Python server keeps loopback binding, strict Host and Origin checks, mandatory API bearer, same-origin assets, no CORS and the existing CSP. The static allow-list includes only generated hashed entry assets. React receives public labels, identifiers, state and progress. Native keys, grant bodies, PCM and ciphertext stay in the engine. File operations retain the existing absolute path fields, backend checks and confirmation UI. OS picker integration remains open. The scrubber uses uniform progress marks and measured player frames. Explicit offline verification is time-limited in the UI and cleared when library state, grants, downloads, identity or connection change. Out-of-band corruption is caught by explicit verification or the trusted playback engine.

## Capability and verification matrix

| Capability | Native React | Existing browser engine | Demo |
|---|---|---|---|
| Identity, library, saved filters and playback status | Offline HTTP and Chromium smoke verified for local library and status | Separate HWC runtime on #59 | Sample identity and data |
| Catalogue, search, artists | Native endpoints wired, conductor acceptance pending | Experimental verified catalogue on #59 | Fixtures |
| Play, pause, resume, seek, queue | Offline play via React verified, other controls wired to existing player and queue | Experimental AudioWorklet engine on #59 | Simulated |
| Playlists and Favourites | Real persistence and React Favourites verified, edits and removal exercised by HTTP | React adapter pending | In-memory sample |
| Request access, sync grants and artist approval | Existing services wired, live UI acceptance pending | Private native-to-browser delivery exercised in original CI | Requests never automatically become grants |
| Publish, create albums and local artwork | Existing operations wired with separate command results, live acceptance pending | React adapter pending, artist workflow unavailable on existing browser | Simulated |
| Album editing and distributed artwork | Unsupported on this base | No integrated support | Outside scope |
| Download, offline verify and removal | Wired, network download acceptance pending | Persistent offline downloads unavailable | Simulated |
| WAV export | Native licence-gated path wired, original API suite covers export | Unavailable | Simulated |
| Host and identity settings | Wired to native settings and status, native CLI for backup and restore | Admission and identity held by HWC | Simulated |

## Upstream revisions and disposition

| Source | Inspected head |
|---|---|
| Music main | `a3bd1e63a83ca1cdeb799016dd987f3f7d5cdc50` |
| Media Core main | `9027a1026dff0bf62f655dfbbb99ec54fd0a44f9` |
| MoQ main | `fba4ccf0e11b9840d1f0fa6636d5450fe56fb1e5` |
| Music #58 | `ad8eec2303f052e8983680b1fec9321b8acc88b7` |
| Music #59, stacked on #58 | `4cd6f171abb3ed87c6fe941151adefa8d7cdb3b7` |
| Holo Web Conductor | `0c391226e78769d44ccb4661881ed8998b15f903` |
| Imposter baseline | `a39aaf926ebcc2aadad71ee4bba0b7c2677de67f` |
| H2HC upstream | `cab242d32c988fe5e4e9fd06ebc82ed043541aa2` |
| Gateway archive, source, recipe | `81ddc627cdac30d1af42ea67bc803a570ad93925`, `9f5eb04b5be12e3e9e7fcc304bd905da1449ade9`, `293563649f7fd18a6bc2e0d1426c31132bf2b8c7` |

PR #59 pins Holochain 0.7.0 and Playwright 1.57.0. Its pin file includes artifact digests and the exact-bundle DNA equality gate. Its existing catalogue, grants, player and media adapter are the reusable browser boundary. Browser acceptance requires the real extension, gateway admission, unchanged hApp and two native authorities. The [original CI run](https://github.com/ConorTttttt/holochain-music/actions/runs/44909015736) completed successfully at `2dfd3f68016329f53d12f17a9232c70a88897097`. The 29 interoperability checks belong to that run. No React changes are included in that result.

| Music PRs observed open | Disposition |
|---|---|
| #23, #24 | Preserve request management and album metadata operations as future adapters after service acceptance |
| #25, #29, #39 | Overlapping appearance work. Review accessibility, typography and player improvements independently |
| #38, #43 | Prioritise signed peer artwork and transfer resume after live compatibility acceptance |
| #44, #47, #52, #54 | Opt-in identity, grant anchor and grant v2 work. Separate protocol and immutable-verification gates |
| #48, #57 | Private delivery documentation and future mailbox work |
| #50 | Optional Media Core readiness and native comparison tooling |
| #53 | UX triage and review evidence |
| #55, #56 | Packaging provenance and physical acceptance gates |
| #58, #59 | Reuse existing browser services and acceptance harness on a stacked branch |

Media Core main is CORE-001. Open #2, #3, #8 and #9 contain CORE-002 manifest/receipt compatibility, CORE-003 verified CAS/repair, CORE-004 identity/MoQ retrieval and CORE-005 entitlement work respectively. `integration/core-005-validation-20261117` is at `afffdfab644adf0d9fa76afa9f0a108e96f88eb4` and stages CORE-004 with the CORE-005 Windows clock correction. #10, #4, #6, #5, #14 and #16 track proof-of-possession binding, key lifecycle, anchors, grant v2 and verification changes. #17 records CORE-009 prototype acceptance and threat review. These branches are candidates for separate compatibility testing. The React integration uses existing Music services, with zero Media Core adoption or schema changes.

## Test evidence and remaining gates

- `npm run typecheck`, `npm test`, `npm run build` and `npm run build:demo` use the frontend lockfile.
- `python -m unittest discover -s tests` requires socket permission. The initial restricted baseline had five socket errors and 36 skips. The network-enabled integration run exposed a legacy source-shape assertion during development, corrected by preserving the original static lookup. The socket-enabled main baseline completed 447 tests with 36 skips and zero failures. The integration suite completed 448 tests with 36 skips and zero failures.
- From PR #59's `web/`, `npm run vectors && npm test` passed both test files. Running without the generator initially failed because vectors are generated inputs.
- `PYTHONPATH=tests:. HM_CHROMIUM_PATH=/usr/bin/chromium python frontend/tests/native-smoke.py` exercises the real server with an isolated, signed native offline test package and null audio output. Set `HM_SCREENSHOTS` to save captures. The test covers missing session, fragment scrubbing, local library, playlist writes, Favourites, start of offline playback, desktop and mobile viewport layout, and CSP. Chromium playback here verifies application state and native fixtures, with physical audio outside the run.
- Rust toolchains, conductors and a prebuilt Music hApp were absent from this workspace. Live network workflow, physical audio/LAN/offline, installers, browser revocation, Firefox and Android acceptance remain outside this evidence.
- No measured UI latency baseline. The production build is roughly 373 kB JavaScript and 60 kB CSS before compression. No acoustic claims follow from existing null-output timing.
- Licensing and redistribution, private-grant review, clean installation, Windows propagation/import and independent security review remain release gates.

### Follow-up implementation prompts

1. Build pinned Music network binaries and run the real native listener/artist flow through React. Add a platform file picker without introducing arbitrary filesystem or upload routes.
2. Stack on PR #59 and expose a typed presentation adapter over HWC state, catalogue, verified grant metadata and TrackPlayer. Run the original acceptance harness through React and retain its negative controls.
3. Build clean Linux and Windows packages with compiled assets, run existing upgrade tests and add an explicit installer choice before making React the default.

## Round 2 native network acceptance

PR #60 starts this round at `a98f8052105d549cd4fd66e42be958351c516cea`. The native base is still `a3bd1e63a83ca1cdeb799016dd987f3f7d5cdc50`. The presentation contracts in `frontend/src/api/services.ts` describe runtime state, library, catalogue, playback, artist, access, storage and settings operations independently of HTTP transport.

The `native-network` CI job builds the existing locked catalogue and storage zomes, packs the native Music hApp with hc 0.7.0 and builds both existing native binaries. It verifies all four upstream Linux Holochain tools against the checksums from PR #59. Its Playwright driver uses existing native Music fixtures with two independent running conductors and authenticates with each loopback server. It publishes a generated WAV using Artist Studio. It discovers the track, verifies refusal before access, and exercises the real request and approval controls. The test asserts that playback processes PCM and that the exported offline WAV matches the canonical WAV byte for byte. A screenshot can be written through `HM_SCREENSHOTS`.

Run after building the frontend and installing the pinned Holochain tools, bridge, MoQ host and matching hApp:

```sh
PYTHONPATH=tests:. HOLOCHAIN_MUSIC_E2E=1 HM_CHROMIUM_PATH=/usr/bin/chromium \
  python frontend/tests/native-network.py
```

### Windows regression investigation

The [reported Windows run](https://github.com/ConorTttttt/holochain-music/actions/runs/48181644227/job/147887238635) passed the catalogue/profile checkpoint but timed out during host resolution with `ResolveError('no owner-manifest key binding for agent')`. The flow stops before the first access request. It uses the native classes directly and never starts the loopback UI. The [prior React-head run](https://github.com/ConorTttttt/holochain-music/actions/runs/48181563594/job/147886421617) failed at catalogue/profile propagation; the [intervening head](https://github.com/ConorTttttt/holochain-music/actions/runs/48181262391) passed Windows and the installer. The [exact main baseline](https://github.com/ConorTttttt/holochain-music/actions/runs/44165311527) passed its two-conductor job and failed the installed smoke test later on grant import. These are separate intermittent checkpoints. The current evidence places the reported failure in the existing native propagation path; it does not establish why that DHT binding was missing. No assertion, timeout or key verification rule was changed. NSIS and install checks were skipped on the reported failing run.

### Local network and packaging evidence

On Debian 13, Node 24.22.3 and Python 3.12.14, the native React acceptance passed with verified Holochain/hc 0.7.0 binaries and locked Rust 1.96.1 builds. The run passed twice, first with the environment's cryptography 50.0.0 and again with the supported 47.0.0 pin. The hApp SHA-256 was `edf8cc10a88d721a03bda0646165e4c6db7b90abdb3fa5189839f12140b2758d`. The bridge and MoQ host SHA-256 values were `e1ac784d052f250462ec9781a7a3e931c00a4f007b40fd7ec9c229e465c27504` and `3263bcb1deb16f2c61f9c3bdb143ca8eb9f94ac29db16295e0bcfb64c3d4f882`.

The acceptance covered profile, album, intentional failed publication, WAV publication, search, artist and album views, no-access refusal, private streaming grant, MoQ streaming, pause/resume, seek, volume, completion, permanent licence, Favourites, encrypted download and verification. After both conductors and hosts stopped, a restarted offline listener retained the identity, history and Favourites. All 1,323,000 stereo frames matched the canonical PCM (5,292,000 bytes). The exported WAV SHA-256 was `e58fe45ed3e8592f0801a359dbb9aa128d9f854364163edf785bf486b89a4057`. Removal cleared 5,292,380 bytes of encrypted storage and preserved the licence. Audio was routed to a PCM-recording null output.

Earlier native runs exposed two test and application issues. A track could appear via the search index before the direct catalogue record was queryable. The dialog now stays open on failure, and the harness retries only that explicit pre-delivery error. An in-progress transfer could appear when a streaming session had already requested encrypted content. The harness now waits for readiness and calls the actual verification endpoint.

`PATH=<pinned-tools>:$PATH packaging/build-deb.sh --skip-build <output>` assembled the real Debian package using the same hApp and native binaries. `dpkg-deb -x` confirmed the four expected React files, and the extracted launcher started both legacy and React sessions, preserved a playlist between launches, and shut down cleanly. The existing `--root-owner-group` flag supplies deterministic ownership directly, so the assembly no longer depends on a fakeroot wrapper. No package-manager upgrade, Windows installation, physical output or uninstallation was exercised here.

The supported Python environment also passed 412 unit and regression tests with 36 skips, the compiled offline Chromium smoke, and all six existing live grant-security checks. The live grant-security assertions cover malformed requests, authenticated sender provenance, forged and forwarded grants, duplicate delivery, per-sender limits, and queue delivery after the native artist reconnects. Run them with the same environment as the native React harness using `python -m unittest discover -s tests -p test_v1_e2e_grant_security.py -v`.

A wheel built from a clean source tree and the compiled assets contained exactly the four manifest-listed UI files and launched and shut down in a clean profile. When rebuilding wheels in place, clear the generated setuptools `build/` staging directory so older compiled assets cannot be carried into the wheel. A local incremental wheel build exposed that stale staging behavior.

The shipping desktop launchers pass arguments into the native Python CLI and do not expose a file-picker IPC. The reviewable next step is an OS chooser tied to a specific local operation, with cancellation and path validation in the trusted desktop process. The current explicit path workflow remains usable on both platforms.

## Round 2 experimental browser adapter

The browser integration branch starts from PR #59 at `4cd6f171abb3ed87c6fe941151adefa8d7cdb3b7` and incorporates PR #60's native service-contract and acceptance work. Review the browser branch against PR #59. Native PR #60 remains based on main.

```text
Music main
├── PR #60 native React and network acceptance
└── PR #58 browser engine
    └── PR #59 private delivery
        └── feat/unified-react-browser (includes PR #60)
```

Build with `cd frontend && npm ci && npm run build:browser`. Pass `--react-assets frontend/dist-browser` to the established web build or interoperability runner. The web server retains its existing interface at `/` and serves React at `/react/` on the same origin. Both use the same operator-configured hApp, SHA-256, role hashes, gateway and ciphertext adapter. No native Python server or desktop bearer is involved in this deployment.

| Capability | React browser listener |
|---|---|
| Identity and connection | HWC authorization, hApp install, pinned cells, admission and reconnect |
| Catalogue | Browse, search, artist profiles and album/track metadata from the existing verified services |
| Private access | Requests and grant synchronization through the existing HWC and IndexedDB services |
| Playback | Manifest, receipt and grant checked before engine startup. In-memory queue and playback history. |
| Native-only features | Artist hosting and publishing, playlists, offline storage, export, and filesystem settings are unavailable. |

The adapter stores ordinary catalogue metadata for the UI. Verified grant bodies, private keys and content keys remain in the original grant and player services. The UI receives summaries and public playback counters. Gateway and HWC source, zomes, signed media formats, grant validation, PCM processing and buffering policies remain those inherited from PR #59.

The `--react-assets` interoperability run preserves the original test controls and appends a separate fresh React profile for admission, discovery, private access, playback, restart and revocation. Its new checks must pass before claiming interoperability through React. Browser acceptance belongs to this separate branch and cannot be inferred from PR #59's historical green run.

The local HWC 0.7.0 harness accepts the optional `HM_HEADLESS_CHROMIUM=1` flag when using a headless Chromium channel that supports unpacked extensions. The default CI path retains the original headed Chromium checks. For troubleshooting against an already running stack, `HM_REACT_INTEROP_ONLY=1` runs only the new React checks with an independent evidence file and browser profile directory. The full CI run still executes the original acceptance checks before the React profile.

The candidate H2HC gateway built locally using the unmodified PR #59 patch recipe and passed 217 tests with two ignored. The first local interoperability attempt halted before navigation because hc 0.7.0 printed a logging line on stdout before the actual DNA hash. The runner now requires one correctly formatted hash and continues to require exact equality between the packaged, native and HWC role hashes.
