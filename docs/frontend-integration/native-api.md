# Native API compatibility

The current Python route table is authoritative. Requests use a bearer header on every row and a same-origin loopback Host. A POST from a browser must pass the Origin check. POST bodies are strict JSON capped at 16 KiB, with `{}` for no fields. The server responds with `{error}` on invalid input and failed user operations (400), missing or invalid bearer (401), invalid Host or Origin (403), unknown route or missing artwork (404), and unhandled exceptions (500). Secrets never appear in response schemas. React uses a same-origin fetch with redirects disabled for authenticated requests.

`file_id` is 64 lowercase hexadecimal characters. `track_key` is an artist agent ID followed by a colon and a 32-character lowercase hexadecimal track ID. Playlists accept either reference format and use 16-character lowercase hexadecimal playlist IDs. Play, send to queue, download, verify and export use file IDs. Album IDs and action hashes follow the respective backend validators. Durations are milliseconds, positions are sample frames, sample rates are Hz, volume is 0–1, and history and grant time stamps are Unix seconds.

| Method and path | Body | Result and state | React consumer and validation | Evidence |
|---|---|---|---|---|
| GET `/api/state` | — | player, queue, online, status, agent | lifecycle, player object and queue shape | HTTP and Chromium |
| GET `/api/identity` | — | public identities, host, settings and network state | settings, JSON object | HTTP |
| GET `/api/library` | — | tracks with availability, licence and cached state | library, tracks array | HTTP and Chromium |
| GET `/api/playlists` | — | playlists array | saved collections, array | HTTP and Chromium |
| GET `/api/history` | — | history array | home and history, array | HTTP wiring |
| POST `/api/catalogue/browse` | empty | tracks, online required | browse and home, array | Offline denial exercised |
| POST `/api/catalogue/search` | query, max 80 characters | tracks, online required | search, array and request generation | Live pending |
| POST `/api/catalogue/artists` | empty | artists, online required | artist directory, array | Live pending |
| POST `/api/catalogue/artist` | agent | profile, albums and tracks, online required | artist detail, JSON object and request generation | Live pending |
| POST `/api/access/request` | track_key, kind, optional note | requested, file_id and delivery outcome | access dialog, JSON object | Live pending |
| POST `/api/grants/sync` | empty | new_grants count after native verification | sync control, JSON object | Live pending |
| POST `/api/play` | file_id, optional start_frame | player state, trusted access required | player, numeric and structural checks | HTTP and Chromium offline |
| POST `/api/pause` | empty | player state | player, numeric and structural checks | Engine tests, React wiring |
| POST `/api/resume` | empty | player state | player, numeric and structural checks | Engine tests, React wiring |
| POST `/api/stop` | empty | player state | API client, numeric and structural checks | HTTP |
| POST `/api/seek` | frame | player state | scrubber, numeric and structural checks | HTTP and engine suite |
| POST `/api/volume` | volume | player state | player, numeric and structural checks | HTTP |
| POST `/api/queue` | items of file IDs | authoritative queue | queue editor, array | HTTP |
| POST `/api/next` | empty | player state, requires queued track | player, numeric and structural checks | HTTP |
| POST `/api/playlists` | playlists containing id, name and tracks | persisted playlists | playlist and Favourites actions, array | HTTP CRUD and Chromium |
| POST `/api/download` | file_id | download state and chunk counts (when transfer exists), permanent licence | library and download controls, JSON object | Engine suite, network UI pending |
| POST `/api/offline/verify` | file_id | readiness state and message from engine | library and audio details, JSON object | Engine suite |
| GET `/api/offline/storage` | — | bytes and object counts | settings and storage, JSON object | Storage suite |
| POST `/api/offline/remove` | file_id | removed bytes and shared object count | storage actions, JSON object | Storage suite |
| POST `/api/export` | file_id, absolute WAV path under home | exported path, requires permanent licence and verified data | confirmation dialog, JSON object | HTTP |
| POST `/api/artist/profile` | display_name, optional biography | action_hash publication receipt, online required | studio, validated receipt | Live pending |
| POST `/api/artist/album` | title, optional release_date and artwork_path | album_id and local_artwork, online required | studio, validates creation result and refreshes authoritative albums | Live pending |
| POST `/api/artist/albums` | empty | albums | studio, array | Live pending |
| POST `/api/artist/publish` | absolute WAV path, title, optional album_id, track_number and rights_basis | track_id, file_id, manifest_sha256, channels, sample_rate, frames and duration_ms | studio, checks identifiers and duration and refreshes releases and library | Live pending |
| POST `/api/artist/tracks` | empty | tracks | studio, array | Live pending |
| POST `/api/artist/requests` | empty | requests | studio, array | Live pending |
| POST `/api/artist/grant` | request_hash and kind | granted, kind and delivery outcome | studio, JSON object | Live pending |
| GET `/api/artwork/{album_id}` | — | authenticated local PNG only | album art, MIME and byte limits | Server and artwork suite |
| POST `/api/settings` | allowed host, bootstrap, relay, LAN and audio fields | settings and restart_required | settings, JSON object | HTTP |
| POST `/api/shutdown` | empty | stopping | confirmation, JSON object | HTTP |

The native backend accepts `stream` and `perpetual-personal` access kinds. A request response indicates delivery or queueing. An artist approval response indicates that the artist service processed the approval. Listener access derives from the engine's grant state after verification. React reports these separately.

The native adapter validates known nested response fields and their identifier formats, enums, counters and nullability. Older metadata may omit album labels, and an already-complete download may return only its state. Additional diagnostic fields are tolerated. The parser rejects malformed responses before they shape UI state. Live contract acceptance uses pinned native binaries and conductors and remains separate from the offline HTTP smoke.
