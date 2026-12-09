'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cfrHand } from '../lib/cfr.mjs';
import {
  computer,
  deal,
  evaluate,
  handNames,
  labels,
  legal,
  nextCardOutcomes,
  odds,
  play,
  pot,
  rank,
  strategy,
  streets,
  suit,
} from '../lib/poker.mjs';

const symbols = ['♠', '♥', '♣', '♦'];
const suitNames = ['spades', 'hearts', 'clubs', 'diamonds'];
const faceOf = (card) => '23456789TJQKA'[rank(card) - 2].replace('T', '10');
const percent = (value) => (value * 100).toFixed(1);
const chips = (value) => new Intl.NumberFormat('en-US').format(value);
const actionDuration = 960;

function actionText(action) {
  return `${labels[action.action]}${action.amount ? ` ${chips(action.amount)}` : ''}`;
}

const handDefinitions = [
  'You have no pair or stronger combination. Your highest cards matter.',
  'Two cards of the same rank, such as two kings.',
  'Two different pairs, such as two kings and two sevens.',
  'Three cards of the same rank, such as three queens.',
  'Five cards in order, such as 5–6–7–8–9.',
  'Five cards of the same suit, such as five hearts.',
  'Three of one rank and two of another, such as three queens and two sevens.',
  'Four cards of the same rank, such as four aces.',
  'Five cards in order that all share the same suit.',
];

const moveDefinitions = {
  fold: 'Give up this hand. The chips you already put in stay in the pot.',
  check: 'Pass the turn without putting in chips. You stay in the hand.',
  call: 'Put in enough chips to match the current bet and stay in the hand.',
  bet: 'Be the first player to put in chips voluntarily this round.',
  raise:
    'Increase the current bet. “Raise to 50” means 50 total for this round.',
};

function PokerTerms() {
  const terms = {
    Pot: 'The chips players have put in. The winner takes them, or players split them if they tie.',
    'Starting hand':
      'The two private cards dealt to you before any shared cards appear.',
    'Community cards':
      'The shared cards in the middle. Use any five cards from your two private cards and the shared cards to make your best hand.',
    'Preflop, flop, turn, river':
      'Preflop is before shared cards. The flop adds three cards, the turn adds the fourth, and the river adds the fifth.',
    Showdown:
      'Players still in the hand reveal their cards after betting ends. The best five-card hand wins.',
    Blinds:
      'Forced bets placed before cards are dealt. In a 5 / 10 game, the small blind pays 5 chips and the big blind pays 10.',
    'All-in': 'Put in all your chips.',
    ...Object.fromEntries(
      Object.entries(moveDefinitions).map(([move, definition]) => [
        labels[move],
        definition,
      ]),
    ),
  };
  return (
    <details className="pokerTerms">
      <summary>Poker terms</summary>
      <dl>
        {Object.entries(terms).map(([term, definition]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{definition}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function ActionBanner({ entry }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), actionDuration);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;
  return (
    <div className={`actionBanner action-${entry.action}`} aria-hidden="true">
      <small>{entry.player ? 'Opponent' : 'You'}</small>
      <strong>{actionText(entry)}</strong>
    </div>
  );
}

function Card({ card, back, empty, small }) {
  const face = card === undefined ? '' : faceOf(card);
  const symbol = symbols[suit(card)];
  const red = !back && card !== undefined && suit(card) % 2;
  return (
    <div
      className={[
        'card',
        back ? 'back' : '',
        empty ? 'empty' : '',
        small ? 'small' : '',
        red ? 'red' : '',
      ].join(' ')}
      aria-label={
        back ? 'Face-down card' : empty ? 'Undealt card' : face + symbol
      }
    >
      {back ? (
        <span>♠</span>
      ) : empty ? (
        <span>✧</span>
      ) : (
        <>
          <div className="corner">
            {face}
            <span>{symbol}</span>
          </div>
          <b>{symbol}</b>
          <div className="corner bottom">
            {face}
            <span>{symbol}</span>
          </div>
        </>
      )}
    </div>
  );
}

function Draws({ draws, street }) {
  return (
    <section className="draws" aria-label="What could you make?">
      <h3>What could you make?</h3>
      <p>
        {street === 1
          ? 'On the turn, the next shared card'
          : 'On the river, the final shared card'}
        . These are chances to make a hand. An opponent can still beat it.
      </p>
      {draws.outcomes.length === 0 ? (
        <p className="noDraw">
          No single next card makes a higher-ranked hand.
        </p>
      ) : (
        <ul className="drawList">
          {draws.outcomes.map(({ category, cards, example, drawn }) => {
            const ordered = [...cards].sort(
              (a, b) => rank(a) - rank(b) || suit(a) - suit(b),
            );
            const cardNames = ordered
              .map((card) => `${faceOf(card)}${symbols[suit(card)]}`)
              .join(', ');
            const hits =
              cards.length === 4 &&
              cards.every((card) => rank(card) === rank(drawn))
                ? `Any ${faceOf(drawn)}`
                : cardNames;
            return (
              <li key={category}>
                <div className="drawHeading">
                  <strong>{handNames[category]}</strong>
                  <b>{percent(cards.length / draws.unseen)}%</b>
                </div>
                <p>
                  <strong>{hits}</strong>
                  <span className="drawCount">
                    {cards.length} of {draws.unseen} unseen cards
                  </span>
                </p>
                <p className="drawExample">
                  Example with {faceOf(drawn)}
                  {symbols[suit(drawn)]}
                </p>
                <div
                  className="drawCards"
                  role="group"
                  aria-label={`Example ${handNames[category]}. Highlighted card is the next card.`}
                >
                  {example.map((card) => (
                    <span
                      className={`drawCard ${suit(card) % 2 ? 'red' : ''} ${card === drawn ? 'drawnCard' : ''}`}
                      key={card}
                      aria-label={`${faceOf(card)} of ${suitNames[suit(card)]}${card === drawn ? ', next card' : ''}`}
                    >
                      {faceOf(card)}
                      {symbols[suit(card)]}
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Chip() {
  return (
    <span className="chip" aria-hidden="true">
      ◉
    </span>
  );
}

export default function Table({ cfrEnabled }) {
  const [localHand, setHand] = useState(null);
  const [remote, setRemote] = useState(null);
  const [master, setMaster] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(null);
  const inFlight = useRef(false);
  const hand = useMemo(
    () => (master ? cfrHand(remote) : localHand),
    [master, remote, localHand],
  );

  const request = useCallback(
    async (operation, action, amount) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setBusy(true);
      setError(null);
      const packet = pending.current ?? {
        operation,
        action: action === 'bet' ? 'raise' : action,
        amount,
        session: remote?.sessionId,
        hand: remote?.hand?.id,
        revision: remote?.revision,
        key: crypto.randomUUID(),
      };
      pending.current = packet;
      try {
        const response = await fetch('/api/cfr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(packet),
        });
        const payload = await response.json();
        if (!response.ok) {
          if (response.status < 500) pending.current = null;
          throw new Error(payload.error);
        }
        pending.current = null;
        setRemote(payload);
      } catch (failure) {
        setError(failure.message || 'Could not connect to the CFR service');
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    },
    [remote],
  );

  useEffect(() => {
    if (!master || busy || error) return;
    const operation = !remote
      ? 'create'
      : !hand
        ? 'deal'
        : !hand.result && hand.actor === 1
          ? 'advance'
          : null;
    if (!operation) return;
    const timer = setTimeout(
      () => request(operation),
      operation === 'advance' ? 1050 : 0,
    );
    return () => clearTimeout(timer);
  }, [master, busy, error, remote, hand, request]);
  const [teaching, setTeaching] = useState(true);
  const [wager, setWager] = useState(null);
  const [replay, setReplay] = useState(false);

  useEffect(() => {
    setHand((current) => current ?? deal());
  }, []);
  useEffect(() => {
    if (master || !hand || hand.result || hand.actor !== 1) return;
    const timer = setTimeout(
      () => setHand((current) => (current === hand ? computer(hand) : current)),
      1050,
    );
    return () => clearTimeout(timer);
  }, [hand, master]);

  const active = !busy && !error && !!hand && !hand.result && hand.actor === 0;
  const bounds = active ? legal(hand) : null;
  const analysis = useMemo(
    () =>
      teaching && hand && !hand.result ? odds(hand.hole[0], hand.board) : null,
    [hand, teaching],
  );
  const draws = useMemo(
    () =>
      teaching && hand && !hand.result
        ? nextCardOutcomes(hand.hole[0], hand.board)
        : null,
    [hand, teaching],
  );
  const advice = bounds && analysis ? strategy(hand, analysis.equity) : null;
  const wagerValue = bounds
    ? Math.max(
        bounds.min,
        Math.min(bounds.max, wager ?? advice?.amount ?? bounds.min),
      )
    : 0;
  const recent = hand?.log.at(-1);
  const opponentMove = hand?.log.findLast((entry) => entry.player === 1);
  const displayedPot = hand?.result ? hand.result.payout : hand ? pot(hand) : 0;
  const status = hand?.result
    ? (['You win the pot', 'Opponent wins the pot'][hand.result.winner] ??
      'Split pot')
    : !hand
      ? 'Dealing cards'
      : busy
        ? 'Processing action'
        : active
          ? 'Your turn'
          : 'Opponent is thinking';
  const category = hand?.board.length
    ? Math.floor(evaluate([...hand.hole[0], ...hand.board]) / 15 ** 5)
    : null;

  function act(action, amount) {
    if (!active) return;
    if (master) request('act', action, amount);
    else
      setHand((current) =>
        current === hand ? play(current, action, amount) : current,
      );
    setWager(null);
  }

  function next() {
    if (master) request('deal');
    else setHand((current) => (current?.result ? deal(current) : current));
    setWager(null);
  }

  return (
    <>
      <header className="topbar">
        <div className="topInner">
          <div className="brand">
            <div className="brandIcon">♠</div>
            <span>River Lab</span>
          </div>
          <nav aria-label="Play mode">
            <button
              aria-pressed={teaching}
              className={teaching ? 'selected' : ''}
              onClick={() => setTeaching(true)}
            >
              ✧ <span>Coaching</span>
            </button>
            <button
              aria-pressed={!teaching}
              className={!teaching ? 'selected' : ''}
              onClick={() => setTeaching(false)}
            >
              ♠ <span>Free Play</span>
            </button>
          </nav>
          <span className="topTag">
            <i /> Practice chips
          </span>
        </div>
      </header>

      <main>
        <section className="heading">
          <div>
            <h1>
              Poker Practice<span>♠</span>
            </h1>
            <p>Play a hand. Learn something new.</p>
          </div>
          <div className="gameDetails">
            <span>No-Limit Hold’em</span>
            <span>
              {master
                ? `Heads-up · ${remote?.table?.small_blind ?? 50} / ${remote?.table?.big_blind ?? 100}`
                : 'Heads-up · 5 / 10'}
            </span>
          </div>
        </section>
        <div className="grid">
          <section className="game" aria-label="Poker table">
            <div className="gameHeader">
              <div>
                <span className="liveDot" /> Practice Table
              </div>
              <span>Hand {String(hand?.number ?? 1).padStart(2, '0')}</span>
            </div>
            {cfrEnabled && (
              <div className="engineSelect">
                <label>
                  Opponent{' '}
                  <select
                    disabled={busy}
                    value={master ? 'cfr' : 'local'}
                    onChange={(event) => {
                      setMaster(event.target.value === 'cfr');
                      setError(null);
                      setWager(null);
                      pending.current = null;
                    }}
                  >
                    <option value="local">Practice Bot</option>
                    <option value="cfr">CFR Research Bot</option>
                  </select>
                </label>
              </div>
            )}
            <div className="arena">
              <div className="rail">
                <div className="felt">
                  <div className="feltLine" />
                </div>
              </div>
              <div
                className={`opponent seat ${hand?.actor === 1 && !hand.result ? 'acting' : ''}`}
              >
                <div className="avatar cpu">♞</div>
                <div>
                  <strong>
                    {master ? 'CFR Research Bot' : 'Practice Bot'}
                  </strong>
                  <small>{chips(hand?.stack[1] ?? 1000)} chips</small>
                </div>
                {hand?.button === 1 && (
                  <span className="dealer" title="Dealer">
                    D
                  </span>
                )}
              </div>
              <div className="opponentCards cards">
                {[0, 1].map((i) => (
                  <Card
                    key={i}
                    small
                    back={!hand?.result?.showdown}
                    card={hand?.hole[1][i]}
                  />
                ))}
              </div>
              <div className="tableCenter">
                <div className="pot">
                  <Chip /> Pot <strong>{chips(displayedPot)}</strong>
                </div>
                <div className="community cards">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Card
                      key={hand?.board[i] ?? i + 100}
                      card={hand?.board[i]}
                      empty={hand?.board[i] === undefined}
                    />
                  ))}
                </div>
                <div className="street">
                  <span>{streets[hand?.street ?? 0]}</span>
                </div>
              </div>
              {recent && (
                <ActionBanner
                  key={`${master}:${hand.number}:${hand.log.length}`}
                  entry={recent}
                />
              )}
              <div className="heroCards cards">
                {hand?.hole[0].map((card) => (
                  <Card key={card} card={card} />
                ))}
              </div>
              <div className={`hero seat ${active ? 'acting' : ''}`}>
                <div className="avatar player">♠</div>
                <div>
                  <strong>You</strong>
                </div>
                {hand?.button === 0 && (
                  <span className="dealer" title="Dealer">
                    D
                  </span>
                )}
              </div>
            </div>
            <div className="controls">
              <div className="tableReadout">
                <div className="tableStat stackStat">
                  <span>Your stack</span>
                  <strong>
                    {hand ? chips(hand.stack[0]) : '—'} <small>chips</small>
                  </strong>
                </div>
                <div
                  className="tableStat moveStat"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <span>Opponent’s last move</span>
                  <strong>
                    {opponentMove ? actionText(opponentMove) : 'No move yet'}
                  </strong>
                  {opponentMove && (
                    <small>{streets[opponentMove.street]}</small>
                  )}
                </div>
              </div>
              <div className="turn" aria-live="polite">
                <span>
                  <i className={active ? 'liveDot' : ''} />
                  {status}
                </span>
              </div>
              {error ? (
                <div className="remoteError" role="alert">
                  {error}{' '}
                  <button
                    onClick={() =>
                      pending.current ? request() : setError(null)
                    }
                  >
                    {pending.current ? 'Retry' : 'Continue'}
                  </button>
                </div>
              ) : hand?.result ? (
                <button disabled={busy} className="primary next" onClick={next}>
                  {!master && hand.stack.includes(0)
                    ? 'Reload chips and deal'
                    : 'Deal next hand'}{' '}
                  <span>→</span>
                </button>
              ) : (
                <>
                  <div className="actions">
                    <button
                      disabled={!bounds?.canFold}
                      onClick={() => act('fold')}
                    >
                      Fold
                    </button>
                    <button
                      disabled={!bounds}
                      onClick={() => act(bounds.call ? 'call' : 'check')}
                    >
                      {bounds?.call ? `Call ${bounds.call}` : 'Check'}
                    </button>
                    <button
                      className="primary"
                      disabled={!bounds?.canRaise}
                      onClick={() => act(bounds.aggressive, wagerValue)}
                    >
                      {bounds?.canRaise
                        ? `${labels[bounds.aggressive]} ${wagerValue}`
                        : 'Bet / Raise'}
                    </button>
                  </div>
                  {bounds?.canRaise && (
                    <label className="sizing">
                      <span>
                        {bounds.aggressive === 'bet' ? 'Bet size' : 'Raise to'}
                      </span>
                      <input
                        aria-label="Bet or raise to"
                        type="range"
                        min={bounds.min}
                        max={bounds.max}
                        value={wagerValue}
                        onChange={(e) => setWager(Number(e.target.value))}
                      />
                      <output>{wagerValue}</output>
                      <button
                        type="button"
                        onClick={() => setWager(bounds.max)}
                      >
                        All-in
                      </button>
                    </label>
                  )}
                </>
              )}
            </div>
          </section>

          <aside className="sidebar">
            <section className="coach" aria-label="AI coach">
              <div className="coachHeader">
                <div className="spark">✧</div>
                <div>
                  <h2>AI Poker Coach</h2>
                </div>
                <span className="coachState">
                  {teaching ? '● Active' : 'Off'}
                </span>
              </div>
              {analysis ? (
                <>
                  <div className="equity">
                    <div>
                      <span>Estimated win chance</span>
                      <strong>
                        {percent(analysis.win)}
                        <em>%</em>
                      </strong>
                      <p>
                        Chance you win the whole pot if both players stay to the
                        end.
                      </p>
                    </div>
                    <div
                      role="img"
                      aria-label={`Win chance ${percent(analysis.win)}%`}
                      className="ring"
                      style={{ '--progress': `${analysis.win * 100}%` }}
                    >
                      <span>♠</span>
                    </div>
                  </div>
                  <div className="recommendation">
                    <small>✦ Suggested move</small>
                    <h3>
                      {advice
                        ? `${labels[advice.action]}${advice.amount ? ` to ${advice.amount}` : ''}`
                        : 'Waiting for your turn'}
                    </h3>
                    {advice && (
                      <p className="moveDefinition">
                        {moveDefinitions[advice.action]}
                      </p>
                    )}
                    <p>
                      {advice?.reason ??
                        'The coach updates its advice after the opponent acts.'}
                    </p>
                  </div>
                  {draws && <Draws draws={draws} street={hand.street} />}
                  <dl className="metrics">
                    <div>
                      <dt>
                        Tie chance <strong>{percent(analysis.tie)}%</strong>
                      </dt>
                      <dd>
                        Chance both players end with equally strong hands and
                        split the pot.
                      </dd>
                    </div>
                    <div>
                      <dt>
                        Equity <strong>{percent(analysis.equity)}%</strong>
                      </dt>
                      <dd>
                        Your expected share of the pot. A win counts in full and
                        a tie counts as half.
                      </dd>
                    </div>
                    <div>
                      <dt>
                        Current hand{' '}
                        <strong>
                          {category === null
                            ? 'Starting hand'
                            : handNames[category]}
                        </strong>
                      </dt>
                      <dd>
                        {category === null
                          ? 'The two private cards you were dealt.'
                          : handDefinitions[category]}
                      </dd>
                    </div>
                    {bounds?.call > 0 && advice && (
                      <div>
                        <dt>
                          Equity needed to call{' '}
                          <strong>{percent(advice.price)}%</strong>
                        </dt>
                        <dd>
                          Pay {chips(bounds.call)} chips to stay in. Your call
                          is {percent(advice.price)}% of the pot after calling.
                          This threshold is also called pot odds.
                        </dd>
                      </div>
                    )}
                  </dl>
                  <p className="method">
                    The coach tests {chips(analysis.samples)} possible outcomes,
                    treating every unseen opponent hand as equally likely.
                  </p>
                </>
              ) : (
                <div className="coachEmpty">
                  <span>♠</span>
                  <p>
                    {teaching
                      ? 'Deal the next hand to get fresh coaching.'
                      : 'Free Play is on. Switch to Coaching whenever you want a hint.'}
                  </p>
                </div>
              )}
              {teaching && <PokerTerms />}
            </section>
            <section className="history">
              <button aria-expanded={replay} onClick={() => setReplay(!replay)}>
                <span>≡ Action history</span>
                <span>{replay ? '−' : '+'}</span>
              </button>
              {replay && (
                <div>
                  {hand?.log.length ? (
                    <ol>
                      {hand.log.map((entry, index) => (
                        <li key={index}>
                          {streets[entry.street]} ·{' '}
                          {entry.player ? 'Opponent' : 'You'} ·{' '}
                          {actionText(entry)}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p>No actions yet this hand.</p>
                  )}
                </div>
              )}
            </section>
          </aside>
        </div>
        <footer>
          <span>
            <b>♠</b> River Lab
          </span>
          <span>No-Limit Hold’em · Practice chips</span>
        </footer>
      </main>
    </>
  );
}
