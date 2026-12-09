'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Blackjack from './blackjack';
import { translate } from '../lib/player-language.mjs';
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

function actionText(action, t) {
  return `${t(labels[action.action])}${action.amount ? ` ${chips(action.amount)}` : ''}`;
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

function PokerTerms({ t }) {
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
      <summary>{t('Poker terms')}</summary>
      <dl>
        {Object.entries(terms).map(([term, definition]) => (
          <div key={term}>
            <dt>{t(term)}</dt>
            <dd>{t(definition)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

const rankingExamples = [
  [
    'Royal flush',
    'The highest straight flush, from ten to ace.',
    ['Ts', 'Js', 'Qs', 'Ks', 'As'],
  ],
  [handNames[8], handDefinitions[8], ['5h', '6h', '7h', '8h', '9h']],
  [handNames[7], handDefinitions[7], ['As', 'Ah', 'Ac', 'Ad', '7d']],
  [handNames[6], handDefinitions[6], ['Qs', 'Qh', 'Qc', '7d', '7c']],
  [handNames[5], handDefinitions[5], ['Ah', 'Jh', '8h', '5h', '2h']],
  [handNames[4], handDefinitions[4], ['5s', '6h', '7c', '8d', '9s']],
  [handNames[3], handDefinitions[3], ['Qs', 'Qh', 'Qc', '9d', '4c']],
  [handNames[2], handDefinitions[2], ['Ks', 'Kh', '7c', '7d', '2c']],
  [handNames[1], handDefinitions[1], ['Ks', 'Kh', 'Js', '8d', '4c']],
  [handNames[0], handDefinitions[0], ['As', 'Jh', '9s', '6d', '3c']],
];

function HandRankings({ t }) {
  return (
    <details className="pokerTerms handRankings">
      <summary>{t('Poker hand rankings')}</summary>
      <p>
        {t(
          'Strongest to weakest. Each example shows the five cards that make the hand.',
        )}
      </p>
      <ol>
        {rankingExamples.map(([name, definition, cards]) => (
          <li key={name}>
            <strong>{t(name)}</strong>
            <div className="cards rankingCards">
              {cards.map((code) => (
                <Card
                  t={t}
                  key={code}
                  card={
                    '23456789TJQKA'.indexOf(code[0]) +
                    13 * 'shcd'.indexOf(code[1])
                  }
                />
              ))}
            </div>
            <p>{t(definition)}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}

function ActionBanner({ entry, t }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), actionDuration);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;
  return (
    <div className={`actionBanner action-${entry.action}`} aria-hidden="true">
      <small>{t(entry.player ? 'Opponent' : 'You')}</small>
      <strong>{actionText(entry, t)}</strong>
    </div>
  );
}

function Card({ card, back, empty, small, t }) {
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
        back
          ? t('Face-down card')
          : empty
            ? t('Undealt card')
            : t('{rank} of {suit}', {
                rank: face,
                suit: t(suitNames[suit(card)]),
              })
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

function Draws({ draws, street, t }) {
  return (
    <section className="draws" aria-label={t('What could you make?')}>
      <h3>{t('What could you make?')}</h3>
      <p>
        {t(
          street === 1
            ? 'The next shared card is the turn.'
            : 'The next shared card is the river.',
        )}{' '}
        {t('These are chances to make a hand. An opponent can still beat it.')}
      </p>
      {draws.outcomes.length === 0 ? (
        <p className="noDraw">
          {t('No single next card makes a higher-ranked hand.')}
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
                ? t('Any {rank}', { rank: faceOf(drawn) })
                : cardNames;
            return (
              <li key={category}>
                <div className="drawHeading">
                  <strong>{t(handNames[category])}</strong>
                  <b>{percent(cards.length / draws.unseen)}%</b>
                </div>
                <p>
                  <strong>{hits}</strong>
                  <span className="drawCount">
                    {t('{count} of {total} unseen cards', {
                      count: cards.length,
                      total: draws.unseen,
                    })}
                  </span>
                </p>
                <p className="drawExample">
                  {t('Example with {card}', {
                    card: faceOf(drawn) + symbols[suit(drawn)],
                  })}
                </p>
                <div
                  className="drawCards"
                  role="group"
                  aria-label={t(
                    'Example {hand}. Highlighted card is the next card.',
                    { hand: t(handNames[category]) },
                  )}
                >
                  {example.map((card) => (
                    <span
                      className={`drawCard ${suit(card) % 2 ? 'red' : ''} ${card === drawn ? 'drawnCard' : ''}`}
                      key={card}
                      aria-label={
                        t('{rank} of {suit}', {
                          rank: faceOf(card),
                          suit: t(suitNames[suit(card)]),
                        }) + (card === drawn ? t(', next card') : '')
                      }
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

export default function Table({ cfrEnabled, trainingEnabled }) {
  const [language, setLanguage] = useState('en');
  const [gameTab, setGameTab] = useState('poker');
  const [openedBlackjack, setOpenedBlackjack] = useState(false);
  const t = (message, values) => translate(language, message, values);

  useEffect(() => {
    const saved = localStorage.getItem('river-lab-language');
    setLanguage(
      saved === 'zh-CN' || saved === 'en'
        ? saved
        : navigator.language.toLowerCase().startsWith('zh')
          ? 'zh-CN'
          : 'en',
    );
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.title =
      gameTab === 'blackjack'
        ? `${translate(language, 'Blackjack')} · River Lab`
        : language === 'zh-CN'
          ? '德州训练室 · River Lab'
          : 'River Lab';
  }, [gameTab, language]);

  function switchLanguage() {
    const nextLanguage = language === 'en' ? 'zh-CN' : 'en';
    setLanguage(nextLanguage);
    localStorage.setItem('river-lab-language', nextLanguage);
  }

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

  const trainingSession = useRef(null);
  const recordedHands = useRef(new Set());
  useEffect(() => {
    if (!trainingEnabled || !hand?.result) return;
    trainingSession.current ??= crypto.randomUUID();
    const opponent = master ? 'cfr' : 'local';
    const id = `${trainingSession.current}:${opponent}:${hand.number}`;
    if (recordedHands.current.has(id)) return;
    recordedHands.current.add(id);

    const body = JSON.stringify({
      id,
      opponent,
      mode: teaching ? 'coaching' : 'free_play',
      outcome: ['win', 'loss'][hand.result.winner] ?? 'tie',
      pot: hand.result.payout,
      showdown: hand.result.showdown,
    });
    async function record() {
      const send = () =>
        fetch('/api/training-records', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true,
        }).catch(() => null);
      const response = await send();
      if (!response || response.status >= 500) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        await send();
      }
    }
    void record();
  }, [hand, master, teaching, trainingEnabled]);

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
          <nav aria-label={t('Play mode')}>
            <button
              aria-pressed={teaching}
              className={teaching ? 'selected' : ''}
              onClick={() => setTeaching(true)}
            >
              ✧ <span>{t('Coaching')}</span>
            </button>
            <button
              aria-pressed={!teaching}
              className={!teaching ? 'selected' : ''}
              onClick={() => setTeaching(false)}
            >
              ♠ <span>{t('Free Play')}</span>
            </button>
          </nav>
          <button
            type="button"
            className="languageButton"
            onClick={switchLanguage}
            lang={language === 'en' ? 'zh-CN' : 'en'}
          >
            {language === 'en' ? '中文' : 'English'}
          </button>
        </div>
        <nav className="gameTabs" aria-label={t('Choose a game')}>
          <button
            type="button"
            aria-pressed={gameTab === 'poker'}
            className={gameTab === 'poker' ? 'selected' : ''}
            onClick={() => setGameTab('poker')}
          >
            ♠ {t('Poker')}
          </button>
          <button
            type="button"
            aria-pressed={gameTab === 'blackjack'}
            className={gameTab === 'blackjack' ? 'selected' : ''}
            onClick={() => {
              setOpenedBlackjack(true);
              setGameTab('blackjack');
            }}
          >
            ♣ {t('Blackjack')}
          </button>
        </nav>
      </header>

      <main hidden={gameTab !== 'poker'}>
        <section className="heading">
          <div>
            <h1>
              {t('Poker Practice')}
              <span>♠</span>
            </h1>
            <p>{t('Play a hand. Learn something new.')}</p>
          </div>
          <div className="gameDetails">
            <span>{t('No-Limit Hold’em')}</span>
            <span>
              {t('Heads-up · {small} / {big}', {
                small: master ? (remote?.table?.small_blind ?? 50) : 5,
                big: master ? (remote?.table?.big_blind ?? 100) : 10,
              })}
            </span>
          </div>
        </section>
        <div className="grid">
          <section className="game" aria-label={t('Poker table')}>
            <div className="gameHeader">
              <div>
                <span className="liveDot" /> {t('Practice Table')}
              </div>
              <span>
                {t('Hand {number}', {
                  number: String(hand?.number ?? 1).padStart(2, '0'),
                })}
              </span>
            </div>
            {cfrEnabled && (
              <div className="engineSelect">
                <label>
                  {t('Opponent')}{' '}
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
                    <option value="local">{t('Practice Bot')}</option>
                    <option value="cfr">{t('CFR Research Bot')}</option>
                  </select>
                </label>
              </div>
            )}
            <div className="arena">
              <div
                className={`opponent seat ${hand?.actor === 1 && !hand.result ? 'acting' : ''}`}
              >
                <div className="avatar cpu">♞</div>
                <div>
                  <strong>
                    {master ? t('CFR Research Bot') : t('Practice Bot')}
                  </strong>
                  <small>
                    {chips(hand?.stack[1] ?? 1000)} {t('chips')}
                  </small>
                </div>
                {hand?.button === 1 && (
                  <span className="dealer" title={t('Dealer')}>
                    D
                  </span>
                )}
              </div>
              <div className="opponentCards cards">
                {[0, 1].map((i) => (
                  <Card
                    t={t}
                    key={i}
                    small
                    back={!hand?.result?.showdown}
                    card={hand?.hole[1][i]}
                  />
                ))}
              </div>
              <div className="tableCenter">
                <div className="pot">
                  <Chip /> {t('Pot')} <strong>{chips(displayedPot)}</strong>
                </div>
                <div className="community cards">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Card
                      t={t}
                      key={hand?.board[i] ?? i + 100}
                      card={hand?.board[i]}
                      empty={hand?.board[i] === undefined}
                    />
                  ))}
                </div>
                <div className="street">
                  <span>{t(streets[hand?.street ?? 0])}</span>
                </div>
              </div>
              <div className="heroCards cards">
                {hand?.hole[0].map((card) => (
                  <Card t={t} key={card} card={card} />
                ))}
              </div>
              <div className={`hero seat ${active ? 'acting' : ''}`}>
                <div className="avatar player">♠</div>
                <div>
                  <strong>{t('You')}</strong>
                </div>
                {hand?.button === 0 && (
                  <span className="dealer" title={t('Dealer')}>
                    D
                  </span>
                )}
              </div>
            </div>
            <div className="actionLane">
              {recent && (
                <ActionBanner
                  t={t}
                  key={`${master}:${hand.number}:${hand.log.length}`}
                  entry={recent}
                />
              )}
            </div>
            <div className="controls">
              <div className="tableReadout">
                <div className="tableStat stackStat">
                  <span>{t('Your stack')}</span>
                  <strong>
                    {hand ? chips(hand.stack[0]) : '—'}{' '}
                    <small>{t('chips')}</small>
                  </strong>
                </div>
                <div
                  className="tableStat moveStat"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <span>{t('Opponent’s last move')}</span>
                  <strong>
                    {opponentMove
                      ? actionText(opponentMove, t)
                      : t('No move yet')}
                  </strong>
                  {opponentMove && (
                    <small>{t(streets[opponentMove.street])}</small>
                  )}
                </div>
              </div>
              <div className="turn" aria-live="polite">
                <span>
                  <i className={active ? 'liveDot' : ''} />
                  {t(status)}
                </span>
              </div>
              {error ? (
                <div className="remoteError" role="alert">
                  {error.startsWith('CFR service returned ')
                    ? t('CFR service returned {status}', {
                        status: error.split(' ').at(-1),
                      })
                    : t(error)}{' '}
                  <button
                    onClick={() =>
                      pending.current ? request() : setError(null)
                    }
                  >
                    {pending.current ? t('Retry') : t('Continue')}
                  </button>
                </div>
              ) : hand?.result ? (
                <button disabled={busy} className="primary next" onClick={next}>
                  {!master && hand.stack.includes(0)
                    ? t('Reload chips and deal')
                    : t('Deal next hand')}{' '}
                  <span>→</span>
                </button>
              ) : (
                <>
                  <div className="actions">
                    <button
                      disabled={!bounds?.canFold}
                      onClick={() => act('fold')}
                    >
                      {t('Fold')}
                    </button>
                    <button
                      disabled={!bounds}
                      onClick={() => act(bounds.call ? 'call' : 'check')}
                    >
                      {bounds?.call
                        ? `${t('Call')} ${bounds.call}`
                        : t('Check')}
                    </button>
                    <button
                      className="primary"
                      disabled={!bounds?.canRaise}
                      onClick={() => act(bounds.aggressive, wagerValue)}
                    >
                      {bounds?.canRaise
                        ? `${t(labels[bounds.aggressive])} ${wagerValue}`
                        : t('Bet / Raise')}
                    </button>
                  </div>
                  {bounds?.canRaise && (
                    <label className="sizing">
                      <span>
                        {bounds.aggressive === 'bet'
                          ? t('Bet size')
                          : t('Raise to')}
                      </span>
                      <input
                        aria-label={t('Bet or raise to')}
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
                        {t('All-in')}
                      </button>
                    </label>
                  )}
                </>
              )}
            </div>
          </section>

          <aside className="sidebar">
            <section className="coach" aria-label={t('AI coach')}>
              <div className="coachHeader">
                <div className="spark">✧</div>
                <div>
                  <h2>{t('AI Poker Coach')}</h2>
                </div>
                <span className="coachState">
                  {teaching ? t('● Active') : t('Off')}
                </span>
              </div>
              {teaching && <HandRankings t={t} />}
              {analysis ? (
                <>
                  <div className="equity">
                    <div>
                      <span>{t('Estimated win chance')}</span>
                      <strong>
                        {percent(analysis.win)}
                        <em>%</em>
                      </strong>
                      <p>
                        {t(
                          'Chance you win the whole pot if both players stay to the end.',
                        )}
                      </p>
                    </div>
                    <div
                      role="img"
                      aria-label={t('Win chance {chance}%', {
                        chance: percent(analysis.win),
                      })}
                      className="ring"
                      style={{ '--progress': `${analysis.win * 100}%` }}
                    >
                      <span>♠</span>
                    </div>
                  </div>
                  <div className="recommendation">
                    <small>{t('✦ Suggested move')}</small>
                    <h3>
                      {advice
                        ? advice.amount
                          ? t('{move} to {amount}', {
                              move: t(labels[advice.action]),
                              amount: advice.amount,
                            })
                          : t(labels[advice.action])
                        : t('Waiting for your turn')}
                    </h3>
                    {advice && (
                      <p className="moveDefinition">
                        {t(moveDefinitions[advice.action])}
                      </p>
                    )}
                    <p>
                      {t(
                        advice?.reason ??
                          'The coach updates its advice after the opponent acts.',
                      )}
                    </p>
                  </div>
                  {draws && <Draws t={t} draws={draws} street={hand.street} />}
                  <dl className="metrics">
                    <div>
                      <dt>
                        {t('Tie chance')}{' '}
                        <strong>{percent(analysis.tie)}%</strong>
                      </dt>
                      <dd>
                        {t(
                          'Chance both players end with equally strong hands and split the pot.',
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>
                        {t('Equity')}{' '}
                        <strong>{percent(analysis.equity)}%</strong>
                      </dt>
                      <dd>
                        {t(
                          'Your expected share of the pot. A win counts in full and a tie counts as half.',
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>
                        {t('Current hand')}{' '}
                        <strong>
                          {category === null
                            ? t('Starting hand')
                            : t(handNames[category])}
                        </strong>
                      </dt>
                      <dd>
                        {category === null
                          ? t('The two private cards you were dealt.')
                          : t(handDefinitions[category])}
                      </dd>
                    </div>
                    {bounds?.call > 0 && advice && (
                      <div>
                        <dt>
                          {t('Equity needed to call')}{' '}
                          <strong>{percent(advice.price)}%</strong>
                        </dt>
                        <dd>
                          {t(
                            'Pay {cost} chips to stay in. Your call is {price}% of the pot after calling. This threshold is also called pot odds.',
                            {
                              cost: chips(bounds.call),
                              price: percent(advice.price),
                            },
                          )}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <p className="method">
                    {t(
                      'The coach tests {count} possible outcomes, treating every unseen opponent hand as equally likely.',
                      { count: chips(analysis.samples) },
                    )}
                  </p>
                </>
              ) : (
                <div className="coachEmpty">
                  <span>♠</span>
                  <p>
                    {teaching
                      ? t('Deal the next hand to get fresh coaching.')
                      : t(
                          'Free Play is on. Switch to Coaching whenever you want a hint.',
                        )}
                  </p>
                </div>
              )}
              {teaching && <PokerTerms t={t} />}
            </section>
            <section className="history">
              <button aria-expanded={replay} onClick={() => setReplay(!replay)}>
                <span>{t('≡ Action history')}</span>
                <span>{replay ? '−' : '+'}</span>
              </button>
              {replay && (
                <div>
                  {hand?.log.length ? (
                    <ol>
                      {hand.log.map((entry, index) => (
                        <li key={index}>
                          {t(streets[entry.street])} ·{' '}
                          {entry.player ? t('Opponent') : t('You')} ·{' '}
                          {actionText(entry, t)}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p>{t('No actions yet this hand.')}</p>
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
          <span>{t('No-Limit Hold’em · Practice chips')}</span>
        </footer>
      </main>
      {openedBlackjack && (
        <Blackjack
          hidden={gameTab !== 'blackjack'}
          teaching={teaching}
          t={t}
          Card={Card}
        />
      )}
    </>
  );
}
