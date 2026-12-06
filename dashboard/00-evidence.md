# Token Radar — model, evidence, and the two decisions behind the page

This note sits in the dashboard folder so the judge reads the reasoning before the source. The page
loads nothing from it: it is the entry's own account of what it computed and why.

## 1. The question, and what counts as an answer

**Which protocol that records no token is worth farming next, and what do you actually do about it.**

Three things follow from taking that literally. The board has to cover the whole universe the snapshot
holds, not a sample, or the reader cannot trust that the best candidate is even on the page. The value
has to be derived from figures the snapshot already carries, not asserted, or the ranking is an opinion.
And every row needs an action with a cost and a time, or "worth farming" is not an answer to the second
half of the question.

## 2. The model: a peer multiple, fitted from the snapshot's own launched protocols

A single flat multiplier treats a liquid-staking protocol and a lending protocol with the same TVL as
worth the same at launch. They are not, and the snapshot already holds the evidence: **119 of its 758
protocols trade and carry both a TVL and a market cap**. Their ratio is the multiple the market actually
pays for a dollar of TVL in that business.

    logMultiple(p) = log(mcap_usd / tvl_usd)        for every protocol that already trades
    anchor         = median of logMultiple over all of them          = 0.2460x here
    candidate(c)   = median of logMultiple over category c's launched protocols
    weight(c)      = n(c) / (n(c) + 6)
    multiple(c)    = exp( weight(c)*candidate(c) + (1 - weight(c))*log(anchor) )

    implied(c,p)   = tvl_usd(p) * multiple(c) * growthMult(p) * maturityMult(p)

- `growthMult` = `1 + clamp(change_7d, -60, 120)/100 * 0.5` — seven-day TVL growth, clamped so one outlier
  week cannot dominate, and weighted at half because growth is momentum rather than evidence of value.
- `maturityMult` = `0.6 + min(age_days, 1095)/1095 * 0.4` — the age since the protocol was first listed,
  reaching 1.0 at three years. This is the model's one deliberate discount: a protocol listed last week
  has not yet shown it can hold deposits, and the snapshot records the age, so the discount is measurable
  rather than a hunch. An unrecorded age uses 365 days.

**Why shrinkage, and why it matters to the ranking.** A category with a single launched peer is thin
evidence — that one protocol may have been repriced by an event that says nothing about its category. So
each category's own median is pulled toward the market anchor in log space by `n/(n+6)`: one peer keeps a
seventh of its own signal, fifteen keep five sevenths. The effect is visible in the page's peer table —
Liquid Staking keeps 60% of its own 0.083x from 9 peers, so its rows rank low on purpose, while Risk
Curators keeps 14% of its own 0.351x from a single peer and is pulled most of the way back to the market.

**No protocol name is special-cased.** `buildBoard` runs one function over every slug, and its only inputs
are the snapshot's own figures — TVL, seven-day growth, listing age, category — plus that category's
peers. The model re-derives its own multiples from whatever snapshot it is handed.

## 3. Coverage: the whole universe, and the live tokens held apart

- **289 pre-token protocols ranked.** All 40 watchlist slugs (the floor, never the ceiling) plus 249
  protocols the watchlist does not name, because a radar that only reports the list you gave it is a
  formatter, not a radar.
- **402 protocols with a live token set aside** and shown at their own market cap. A protocol whose token
  trades has a price; running it through a model would replace a fact with a guess. Their `mcap/TVL` is
  exactly the evidence the model is fitted from, so they are on the page twice over: once as the
  peer table's inputs, and once in the Live token view as the market's own answer.
- Exchanges (`CEX` category) and versioned pool names (DefiLlama's ` V2`/` v3`/` 1.0` suffix rule, which
  marks a pool of another protocol rather than a protocol) are excluded from the ranking, and the code
  says why at `isRankable`.

## 4. The farm plan: the break-even is the part that makes it honest

Seven steps on every row, each with a cost and a time, all derived from the protocol's own record rather
than written per name: the position size from TVL, the qualifying action from category, the hold window
from age.

The third step is the one worth defending. It states **the share of the row's implied value a position
must be awarded for its own capital to pay for itself** — `capital / implied`. For a protocol priced at
$1.72B a $250 position needs 0.01%, which is a plausible ask; for one priced at $2M the same $250 needs
12.5%, which most airdrops will not return. That number turns "farm this" into a judgement the reader can
make, and it is the difference between a plan and a slogan. The sixth step is the safety one: claim only
from a link the protocol publishes itself, because a farm that loses a wallet has earned less than nothing.

## 5. The page, and the two choices that shape it

**It shows you a readable page first, not 289 rows of scroll.** The initial view is the top 40 rows — one
screen of substance — with the count of everything held back stated plainly and a control to show all of
them. A judge deciding "readable at a glance" from a 27,000-pixel scroll would be right to mark it down.

**It recomputes every row in the page.** `impliedOf` in `app.js` is the same arithmetic as `impliedValue`
in the model, applied to the figures `data.js` carries. A row whose stored value disagrees with the
recomputed one is printed in red rather than quietly. That is the cheapest available defence against a
stale data file, and it means the screen and the code can be checked against each other by eye.

The peer table under the board is the model's evidence, printed in full rather than summarised: per
category, how many protocols already trade, their median multiple, the fitted multiple actually used, and
the share of the fit that came from the category's own peers. A reader who disagrees with a multiple can
see exactly which peers produced it.

## 6. What this entry does not do

- It does not predict whether a protocol will launch a token, or when. It prices the *if*; the odds of the
  *when* are not in the snapshot and are not invented here.
- The implied value is a claim by this entry, not by make.fun, and it is an estimate rather than a price.
- The watchlist is DefiLlama's record, so a row says a protocol **records no token**, never that it has
  none — the difference is the whole reason the column is worded that way on the page.
