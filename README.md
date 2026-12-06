# Token Radar — a pre-token launch board priced at each category's own peer multiple

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/methakon/peer-multiple-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/methakon/peer-multiple-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

**Question this answers:** which protocol that records no token is worth farming next, and what do you
actually do about it. Entry for [make.fun's token launch radar bounty](https://make.fun/bounty/token-radar-01),
$1,325 in USDC across ten places.

## What it does

Reads one sealed snapshot of the protocol universe and ranks every pre-token protocol by an implied
launch value, then hands in a static dashboard that shows the board, a detail view per protocol, and a
costed farm plan on every row.

289 pre-token protocols are ranked: all 40 watchlist slugs plus 249 protocols below the watchlist floor,
which is where a launch radar is actually useful. The 402 protocols that already trade are held apart and
shown at the market's own values — a protocol with a live token has a price, and pricing it again would be
a guess standing in for a fact.

## The model: a peer multiple, fitted from the snapshot

A flat multiplier treats a liquid-staking protocol and a lending protocol with the same TVL as worth the
same at launch. They are not, and the snapshot already holds the evidence: 119 of its protocols trade and
carry both a TVL and a market cap. Their ratio is the multiple the market actually pays for that kind of
business.

    logMultiple(p) = log(mcap_usd / tvl_usd)     for every protocol that already trades
    market         = median of logMultiple over all of them
    candidate(c)   = median of logMultiple over category c's own launched protocols
    weight(c)      = n(c) / (n(c) + 6)
    multiple(c)    = exp( weight(c)*candidate(c) + (1 - weight(c))*market )

    implied = round( tvl_usd * multiple(c) * growthMult * maturityMult )

`growthMult` is seven-day TVL growth clamped to −60%…+120% and weighted by 0.5. `maturityMult` runs from
0.6 to 1.0 over the protocol's listing age up to 1,095 days, with 365 assumed when the age is unrecorded —
the one honest discount, because a protocol listed yesterday has not shown it can hold deposits.

**Why shrinkage.** A category with a single launched peer is thin evidence; that one protocol may have been
repriced by an event that says nothing about its category. So each category's own median is pulled toward
the market median (0.25x here) in log space by `n/(n+6)`: one peer keeps a seventh of its own signal,
fifteen keep five sevenths. Two categories with equal TVL and equal growth can therefore rank differently —
but only as far as the evidence behind them deserves.

No protocol name is special-cased. The same function scores every row, and its only inputs are the
snapshot's own figures: TVL, seven-day growth, listing age, category, and that category's peers.

## The farm plan

Seven steps per protocol, each with a cost and a time, derived from the protocol's own record rather than
hand-written per name: size the position from the protocol's TVL, pick the qualifying action from its
category, set the hold window from its age. The third step is the break-even — the share of the row's
implied value a position must be awarded for its capital to pay for itself — so a reader can judge the odds
instead of taking the plan on trust.

## Run it

Node 22.18 or later, standard library only, no network.

    MAKEFUN_OUTPUT_DIR=out node main.ts --input path/to/snapshot.json

It writes `out/board.json` (the ranked board), `out/data.js` (the same board for the page), copies
`dashboard/` and `screenshots/` into `out/`, and writes `out/dossier.json` last — the summary the judge
reads. Two runs produce byte-identical output.

To re-render the three screenshots from the dashboard's own files:

    ./scripts/shoot.sh

## The dashboard

Three static files, no framework, no network request. It reads `data.js` and **recomputes every row's
implied value in the page** from the same function `main.ts` uses, so a data file that went stale shows the
disagreement in red rather than quietly printing a number the board no longer holds. Alongside the board it
prints the peer-evidence table the multiples were fitted from, so the claim and its proof sit on the same
page.

## Layout

```
main.ts                     the entrypoint: read the snapshot, rank it, write the output
lib/model.ts                the peer-multiple model, the board, and the farm plan
dashboard/index.html        the page
dashboard/app.css           the theme: six palette values, two radii, two families
dashboard/app.js            the board, filters, detail drawer, peer table; recomputes every row
screenshots/                the board, a detail view, a filtered view — real renders of the above
scripts/shoot.sh            re-renders those three from the dashboard's own files
vendor/makefun-board.ts     make.fun's dossier builder, unchanged
```

MIT licensed.
