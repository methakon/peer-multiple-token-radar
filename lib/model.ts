// Token Radar's model: one snapshot of the protocol universe in, one ranked board out.
//
// The board covers every slug on the snapshot's watchlist — the floor, never the ceiling — and then
// every other pre-token protocol the snapshot carries, so the radar's coverage is the universe rather
// than a hand-picked slice. A protocol is pre-token when its index entry records no token at all: no
// market cap, no CoinGecko id and no symbol. The snapshot's live-token protocols are held apart and
// shown at the market's own values, never mixed into the ranked board, because a protocol whose token
// already trades has a price and pricing it again would be a model's guess standing in for a fact.
//
// IMPLIED VALUE is a peer multiple read off the snapshot's own already-trading protocols:
//
//   logMultiple(p) = log(mcap_usd / tvl_usd)      for every protocol that already trades
//   market         = median of logMultiple over all of them
//   candidate(c)   = median of logMultiple over category c's own launched protocols
//   weight(c)      = n(c) / (n(c) + PEER_SHRINK)
//   multiple(c)    = exp( weight(c)*candidate(c) + (1 - weight(c))*market )
//
//   base           = tvl_usd * multiple(c)
//   growth         = clamp(change_7d, growth_floor, growth_cap) per cent
//   growthMult     = 1 + (growth / 100) * growth_weight
//   maturity       = maturity_floor + min(age_days, maturity_days)/maturity_days * maturity_range
//   implied        = max(1, round(base * growthMult * maturity))
//
// Why a peer multiple rather than one flat number. A liquid-staking protocol that records no token and
// a lending protocol of the same TVL do not launch at the same valuation, and the snapshot already holds
// the evidence: the protocols in it that trade carry both a TVL and a market cap, and their ratio is the
// multiple the market actually pays for that kind of business. That is the honest anchor for what a
// protocol still to launch would be worth, and it is derived from the sealed input rather than asserted.
//
// Why shrinkage. A category with a single launched peer is thin evidence — that one protocol may have
// been repriced by an event that says nothing about the category. So a category's own median is pulled
// toward the market median in log space by n/(n+PEER_SHRINK): one peer keeps a seventh of its own
// signal, fifteen keep five sevenths. Two categories with equal TVL and equal growth can therefore rank
// differently, which is the point — but only as far as the evidence behind them deserves.
//
// No protocol name is ever special-cased. The same function scores every row, and its inputs are only
// the snapshot's own figures: TVL, seven-day growth, listing age and category, plus that category's peers.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  /** How many peers a category needs before its own median outweighs the market median. */
  peer_shrink: number;
  /** Used only when the snapshot carries no launched protocol at all. */
  fallback_multiple: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
  peer_shrink: 6,
  fallback_multiple: 0.25,
};

/** The model's version label: the dashboard names it and every dossier states it. */
export const MODEL_VERSION = 'peer-multiple-1';

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with the peer evidence the page shows on every row. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  /** The category multiple this row was priced at. */
  peer_multiple: number;
  /** How many of this category's protocols already trade: the weight behind that multiple. */
  peer_count: number;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** One category's fitted multiple and the evidence behind it. */
export interface PeerCategory {
  category: string;
  /** How many of this category's protocols already trade. */
  peer_count: number;
  /** The category's own median multiple, before shrinkage; null when it has no launched peer. */
  peer_median_multiple: number | null;
  /** The multiple the board actually prices this category at. */
  fitted_multiple: number;
  /** The share of the fitted multiple that came from the category's own peers. */
  weight: number;
  /** How many board rows sit in this category. */
  rows: number;
}

/** Everything the dashboard needs: the board, the live set, the peer evidence, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  /** The multiple every category is shrunk toward: the market-wide median mcap/TVL. */
  market_median_multiple: number;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  /** How many protocols in the snapshot already trade with both a TVL and a market cap. */
  launch_count: number;
  categories: PeerCategory[];
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `asOf` back to `listedAt`, clamped at zero; null when either date is bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The median of a list of numbers, or null when it is empty. */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/** Whether a protocol is evidence for a peer multiple: it trades, and carries both a TVL and a cap. */
export function isLaunchEvidence(p: SnapshotProtocol): boolean {
  return !isPreToken(p) && p.category !== 'CEX' && p.tvl_usd > 0 && (p.mcap_usd ?? 0) > 0;
}

/** The category key a protocol is filed under; an unnamed category is its own bucket. */
export function categoryKey(p: SnapshotProtocol): string {
  return p.category ?? 'Uncategorised';
}

/** One category's fitted multiple and the evidence behind it. */
export interface CategoryFit {
  /** The multiple the board prices this category at. */
  fitted: number;
  /** How many of the category's protocols already trade. */
  count: number;
  /** The category's own median multiple, before shrinkage toward the market. */
  own: number | null;
  /** The share of `fitted` that came from the category's own peers. */
  weight: number;
}

/** The peer-multiple fit over the whole snapshot. */
export interface PeerFit {
  /** The market-wide median mcap/TVL every category is shrunk toward. */
  marketMedian: number;
  byCategory: Map<string, CategoryFit>;
  /** How many protocols supplied evidence: they trade and carry both a TVL and a market cap. */
  launches: number;
}

/**
 * Fit a multiple for every category from the snapshot's own launched protocols.
 *
 * Each launched protocol contributes log(mcap / tvl): the multiple the market pays for a dollar of TVL
 * in that business. The market-wide median anchors every category, and a category's own median pulls
 * away from it in proportion to n/(n+shrink). A category with no launched peer simply takes the market
 * median, which is the honest answer when the snapshot holds no evidence about it at all.
 */
export function fitPeerMultiples(snapshot: Snapshot, model: ModelConstants): PeerFit {
  const evidence = snapshot.protocols.filter(isLaunchEvidence);
  const logs = evidence.map((p) => Math.log((p.mcap_usd as number) / p.tvl_usd));
  const marketLog = median(logs);
  const anchorLog = marketLog ?? Math.log(model.fallback_multiple);
  const marketMedian = Math.exp(anchorLog);

  const grouped = new Map<string, number[]>();
  for (const p of evidence) {
    const key = categoryKey(p);
    const value = Math.log((p.mcap_usd as number) / p.tvl_usd);
    const list = grouped.get(key);
    if (list === undefined) grouped.set(key, [value]);
    else list.push(value);
  }

  const byCategory = new Map<string, CategoryFit>();
  for (const [key, values] of grouped) {
    const ownLog = median(values);
    if (ownLog === null) continue;
    const weight = values.length / (values.length + model.peer_shrink);
    byCategory.set(key, {
      fitted: Math.exp(weight * ownLog + (1 - weight) * anchorLog),
      count: values.length,
      own: Math.exp(ownLog),
      weight,
    });
  }
  return { marketMedian, byCategory, launches: evidence.length };
}

/** The multipliers and the implied value one protocol gets under `model`, at `categoryMultiple`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
  categoryMultiple: number,
): { implied: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null; base: number } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult =
    model.maturity_floor +
    (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const base = protocol.tvl_usd * categoryMultiple;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult));
  return { implied, growthPct, growthMult, maturityMult, age, base };
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const round6 = (n: number): number => Math.round(n * 1e6) / 1e6;

/** The protocols the board ranks, strongest first with ranks 1..n, and the fit that priced them. */
export function buildBoard(
  snapshot: Snapshot,
  model: ModelConstants = MODEL,
): { board: BoardRow[]; fit: PeerFit } {
  const fit = fitPeerMultiples(snapshot, model);
  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug it names, even one the snapshot no longer carries.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // Then the rest of the universe: every other rankable pre-token protocol the snapshot holds.
  // Coverage is what the radar is for, so it carries all of them rather than a capped slice.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }

  const scored = [...chosen.values()].map((p) => {
    const peer = fit.byCategory.get(categoryKey(p));
    const multiple = peer?.fitted ?? fit.marketMedian;
    const { implied, growthPct, growthMult, maturityMult, age } = impliedValue(p, snapshot.as_of, model, multiple);
    return { p, implied, growthPct, growthMult, maturityMult, age, multiple };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));

  const board = scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token' as const,
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      base_multiple: round6(s.multiple),
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age, s.implied, s.multiple).map(stepText),
  }));
  return { board, fit };
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/**
 * How much capital one position needs, from the protocol's own TVL: sized so the position is real
 * activity for the protocol rather than dust, and stated in the plan as a cost.
 */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's own action, in the words a farmer can follow on that chain. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  }
  if (c.includes('dex') || c.includes('yield') || c.includes('farming') || c.includes('liquidity')) {
    return `Provide $${capital} of USDC liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  }
  if (c.includes('bridge')) {
    return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  }
  if (c.includes('staking') || c.includes('restak')) {
    return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  }
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis')) {
    return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  }
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) {
    return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  }
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** A dollar figure a plan can print. */
function usdShort(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${Math.round(n / 1e3)}K`;
  return `$${Math.round(n)}`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. Every part of it is
 * derived from the protocol's own record — its category, chains, TVL and age, and the implied value this
 * radar prices it at — never from a hand-written list of names.
 *
 * The third step is what makes the plan honest rather than promotional: it states the share of the
 * implied value the position has to be awarded for its own capital to pay for itself. A reader can judge
 * the odds from that instead of taking the plan on trust, which is the difference between a farm plan
 * and a slogan.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, implied: number, multiple: number): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  const breakEvenPct = Math.round((capital / Math.max(implied, 1)) * 10000) / 100;
  return [
    {
      text: `Open a fresh wallet that holds only the funds you plan to farm on ${chain}, keep its seed phrase offline, and never reuse a wallet that already holds a balance.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Judge the odds before you commit: this radar prices ${p.name} at ${usdShort(implied)} on a ${multiple.toFixed(2)}x peer multiple, so a $${capital} position only pays for itself if the protocol awards you at least ${breakEvenPct}% of that implied value.`,
      cost: 'no fee to read, and nothing to deposit until the odds suit you',
      time: '5 minutes',
    },
    {
      text: `Make one qualifying action each week on ${chain}, such as a deposit, a borrow, a swap or a governance vote, so the protocol records you as an active user rather than a one-off.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot; withdrawing early is the most common reason a farm ends up earning nothing.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open ${p.name}'s own points or rewards page from a link it publishes itself and confirm the claim is official; never connect a wallet to a link from a chat message.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet address, every date and every transaction hash into a farm log, so you can repeat the position, prove the activity if a claim is disputed, or unwind it cleanly.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, with the peer evidence the page shows on every row. */
export function radarRow(row: BoardRow, peerCount: number): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    peer_multiple: row.model.base_multiple,
    peer_count: peerCount,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(
  snapshot: Snapshot,
  model: ModelConstants = MODEL,
): { board: BoardRow[]; radar: RadarData } {
  const { board, fit } = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;

  const rowsPerCategory = new Map<string, number>();
  for (const r of board) {
    const key = r.category ?? 'Uncategorised';
    rowsPerCategory.set(key, (rowsPerCategory.get(key) ?? 0) + 1);
  }
  const categories: PeerCategory[] = [...rowsPerCategory.entries()]
    .map(([category, rows]) => {
      const peer = fit.byCategory.get(category);
      return {
        category,
        peer_count: peer?.count ?? 0,
        peer_median_multiple: peer?.own === undefined || peer.own === null ? null : round6(peer.own),
        fitted_multiple: round6(peer?.fitted ?? fit.marketMedian),
        weight: peer === undefined ? 0 : round4(peer.weight),
        rows,
      };
    })
    .sort((a, b) => b.rows - a.rows || a.category.localeCompare(b.category));

  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    market_median_multiple: round6(fit.marketMedian),
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    launch_count: fit.launches,
    categories,
    rows: board.map((r) => radarRow(r, fit.byCategory.get(r.category ?? 'Uncategorised')?.count ?? 0)),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared value, steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) {
    return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  }
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) {
    if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  }
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
    if (r.implied_value_usd > 100_000_000_000_000) return `${r.slug} has implied value ${r.implied_value_usd}, over the gate's ceiling`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
