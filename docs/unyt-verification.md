# Automatic permanent purchases and 24-hour rentals in Unyt Sandbox

Experimental, opt-in, native desktop source build. This checks direct payments
accepted by the artist's Unyt cell. It cannot accept a payment on the artist's
behalf. If Unyt requires acceptance, complete that step in Unyt. Music polls
independently of the artist screen. No MainNet or production validation has
been performed.

## Setup

1. Use a dedicated local Sandbox conductor you administer. Keep both interfaces
   on loopback and allow the origin `holochain-music`. Use the actual app ID,
   existing admin and app ports, alliance cell DNA and recipient agent key.
   No wallet seed or payment credentials go in Music. The helper uses the
   conductor admin interface at startup for one app token and a signing
   capability limited to transactor get_history and get_status. This requires
   a trusted computer and conductor. A packaged Unyt app may not expose these
   interfaces. Do not expose ports publicly.
2. From the Music source root with Node 22 or 24 run
   `npm install --no-save --package-lock=false --ignore-scripts @holochain/client@0.21.1`.
   Start Music from source so the reader resolves that local dependency.
3. Publish the Sandbox payment URL and selected rates as separate biography lines,
   substituting the network and recipient from Unyt.

       https://link.unyt.dev/NETWORK/pay?to=RECIPIENT
       Unyt rental 24h: 2.50 HF
       Unyt purchase: 10.00 HF

   Artist Studio generates these lines when you select both options. Each
   price is per track across the catalogue. For purchases only, omit the
   rental line and the JSON price field. For rentals only, omit the purchase
   line and purchase_price. Both rates use the same unit. Publish only after
   the local policy matches the rates exactly, including decimal places.

4. Save this JSON outside the repository. Replace every example value. The
   artist is the Music agent ID. The recipient is the Unyt agent ID.
   Check the unit index against the chosen Sandbox network. It is a decimal
   string, independent of the display symbol. The operator pins this mapping
   and the Sandbox DNA. The sandbox flag alone cannot identify a network.

       {
         "sandbox": true,
         "artist": "MUSIC_AGENT",
         "appId": "SANDBOX_APP_ID",
         "adminPort": 1234,
         "appPort": 1235,
         "dna": "NETWORK",
         "recipient": "RECIPIENT",
         "index": "0",
         "symbol": "HF",
         "price": "2.50",
         "purchase_price": "10.00",
         "tracks": ["MUSIC_FILE_ID"]
       }

5. Set `HOLOCHAIN_MUSIC_UNYT_CONFIG` to the absolute JSON path before launching
   Music. Restart after changing policy. Open Access requests to see reader
   status. Unset the variable and restart for the previous manual mode.
   While configured, manual paid approvals are disabled even if the reader
   fails. Ordinary unpaid requests remain manual.

The profile advertises every track. Include every advertised file ID in the
policy and keep the exact displayed rate in sync. Use one dedicated receiving
account per Music installation. Do not change terms with payments outstanding.
The first version has no refund automation or payer-to-Music identity binding.
Anyone can pay for the listener identified by the private request.

## Verification and recovery

Music checks up to ten pages of 50 history items each cycle, then waits 30
seconds. For an ungranted paid request received within the last 24 hours it
requires a direct Commitment with the exact Rental or Purchase memo, a matching positive
Accept authored by the pinned recipient and Completed status from get_status.
The two parties, opposite exact amounts, unit index and timestamps must agree.
Clocks must be synchronised. Wait until the request reaches the artist before
paying. Late, ambiguous, queued or out-of-window payments may need review.
A 24-hour rental starts when the grant is issued, including when delivery is queued.

Keep the artist host directory and its unyt-rentals.sqlite3 file together.
Back up the database with Music stopped. The table reserves the request,
commitment, acceptance and memo before signing. Issued means handed to the
delivery service. A reserved row after interruption requires operator review.
Check issued-grants.json, the delivery outbox and the listener's library
before resolving it manually. Do not delete the reservation or ask the
listener to pay again. Losing this database loses the durable replay history.

## Validation

Run from the repository root.

    python -m unittest discover -s tests -p test_unyt_verification.py
    node tests/unyt_reader_smoke.mjs
    node tests/unyt_sandbox_smoke.cjs

These use fixtures. Before any real deployment, test with two Music profiles
and two Sandbox agents. Confirm no grant before acceptance, then one private
24-hour stream grant after matching acceptance, no second grant after restart,
no permanent export and no playback after expiry. Recheck these assumptions
when changing the [Unyt transaction contract](https://github.com/unytco/unyt-app/tree/01880b0623b73713e991e96d7a3a1520ea9ffae2).

## Keeping a purchased track

Choose Buy on the artist page, send the purchase request, then check the
amount, recipient and Purchase memo in Unyt before confirming once. A
purchase is priced independently of any active rental. After the permanent
personal licence arrives, download the track while a host is available.
Use Export licensed WAV to keep a local copy. Back it up. The licence has
no expiry and does not transfer copyright. The verifier still checks that
the payment and request are recent. This is a Sandbox workflow.

Existing rental-only configurations cannot automatically issue purchases.
Both payment types share the same replay database. A listener with a pending
order should resolve it before starting another for the same track.
