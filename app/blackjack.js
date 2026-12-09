'use client';

import { useRef, useState } from 'react';
import {
  blackjackBet,
  dealBlackjack,
  newBlackjack,
  playBlackjack,
} from '../lib/blackjack.mjs';

const moves = {
  hit: [
    'Hit',
    'Take one more card.',
    'Another card can improve this total. If you go over 21, you lose the hand.',
  ],
  stand: [
    'Stand',
    'Keep your cards and end your turn.',
    'Keeping this total avoids the risk of going over 21 on another card.',
  ],
  double: [
    'Double down',
    'Double your bet and take exactly one more card.',
    'Your starting cards have a good chance to improve with one draw against this dealer card.',
  ],
  split: [
    'Split',
    'Turn your pair into two hands with an equal bet on each.',
    'Playing the two cards separately is stronger against this dealer card.',
  ],
};

function resultReason(hand, dealer) {
  if (hand.outcome === 'push') return 'The hands tie, so your bet is returned.';
  if (hand.busted) return 'Your total went over 21, so the hand loses.';
  if (dealer.blackjack)
    return 'The dealer has blackjack, an ace and a ten-value card on the first two cards.';
  if (hand.blackjack)
    return 'Your first two cards made blackjack, which pays 3:2.';
  if (dealer.busted) return 'The dealer went over 21, so your hand wins.';
  return hand.outcome === 'player'
    ? 'Your total is closer to 21 than the dealer’s.'
    : 'The dealer’s total is closer to 21 than yours.';
}

const outcomes = { player: 'Win', dealer: 'Loss', push: 'Push' };
const number = new Intl.NumberFormat('en-US');

function CardRow({ cards, Card, t }) {
  return (
    <div className="cards blackjackCards">
      {cards.map(({ id, value }) => (
        <Card key={id} card={value ?? undefined} back={value === null} t={t} />
      ))}
    </div>
  );
}

export default function Blackjack({ teaching, t, Card, hidden }) {
  const engine = useRef(null);
  const [round, setRound] = useState(null);

  function deal() {
    if (round && !round.done) return;
    if (!engine.current || round.balance < blackjackBet)
      engine.current = newBlackjack();
    setRound(dealBlackjack(engine.current));
  }

  function play(move) {
    setRound(playBlackjack(engine.current, move));
  }

  const hand = round?.hands[round.focus];
  const advice = round?.advice ? moves[round.advice] : null;
  const canUseAdvice = round?.actions.includes(round.advice);

  return (
    <main hidden={hidden}>
      <section className="heading">
        <div>
          <h1>
            {t('Blackjack')} <span>♠</span>
          </h1>
          <p>{t('Get closer to 21 than the dealer without going over.')}</p>
        </div>
        <div className="gameDetails">
          <span>{t('Dealer stands on 17')}</span>
        </div>
      </section>

      <div className="grid">
        <section className="game" aria-label={t('Blackjack table')}>
          <div className="gameHeader">
            <div>
              <span className="liveDot" /> {t('Blackjack table')}
            </div>
            <span>{t('Practice chips')}</span>
          </div>
          <div className="blackjackArena">
            <div className="blackjackRail">
              <div className="blackjackFelt">
                <div className="blackjackGroup">
                  <strong>
                    {t('Dealer')}
                    {round && ` · ${round.dealer.total}`}
                  </strong>
                  {round ? (
                    <CardRow cards={round.dealer.cards} Card={Card} t={t} />
                  ) : (
                    <div className="cards blackjackCards" aria-hidden="true">
                      <Card empty t={t} />
                      <Card empty t={t} />
                    </div>
                  )}
                </div>
                <p className="blackjackRule">{t('Blackjack pays 3:2')}</p>
                <div className="blackjackHands">
                  {round ? (
                    round.hands.map((playerHand, index) => (
                      <div
                        className="blackjackGroup blackjackHand"
                        key={playerHand.id}
                        data-active={!round.done && index === round.focus}
                      >
                        <strong>
                          {round.hands.length === 1
                            ? t('You')
                            : t('Hand {number}', { number: index + 1 })}{' '}
                          · {playerHand.total}
                        </strong>
                        <CardRow cards={playerHand.cards} Card={Card} t={t} />
                        <span className="blackjackWager">
                          {t('{amount} chips bet', {
                            amount: number.format(playerHand.bet),
                          })}
                          {playerHand.outcome && (
                            <> · {t(outcomes[playerHand.outcome])}</>
                          )}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="blackjackGroup blackjackHand">
                      <strong>{t('You')}</strong>
                      <div className="cards blackjackCards" aria-hidden="true">
                        <Card empty t={t} />
                        <Card empty t={t} />
                      </div>
                      <span className="blackjackWager">
                        {t('{amount} chips bet', { amount: blackjackBet })}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="controls">
            <div className="tableReadout">
              <div className="tableStat stackStat">
                <span>{t('Your stack')}</span>
                <strong>
                  {number.format(round?.balance ?? 1000)}{' '}
                  <small>{t('chips')}</small>
                </strong>
              </div>
              <div className="tableStat moveStat" aria-live="polite">
                <span>{t('Round status')}</span>
                <strong>
                  {t(
                    !round
                      ? 'Ready to deal'
                      : round.done
                        ? 'Round complete'
                        : 'Your turn',
                  )}
                </strong>
              </div>
            </div>
            {!round || round.done ? (
              <button className="primary next" onClick={deal}>
                {t(
                  round && round.balance < blackjackBet
                    ? 'Reload chips and deal'
                    : 'Deal next hand',
                )}{' '}
                · {blackjackBet} {t('chips')}
              </button>
            ) : (
              <div className="actions blackjackActions">
                {Object.entries(moves).map(([move, [label]]) => (
                  <button
                    key={move}
                    disabled={!round.actions.includes(move)}
                    className={
                      teaching && round.advice === move ? 'primary' : ''
                    }
                    onClick={() => play(move)}
                  >
                    {t(label)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
        <aside className="sidebar">
          <section className="coach" aria-label={t('Blackjack coach')}>
            <div className="coachHeader">
              <div className="spark">✧</div>
              <h2>{t('Blackjack coach')}</h2>
              <span className="coachState">
                {t(teaching ? '● Active' : 'Off')}
              </span>
            </div>
            {!teaching ? (
              <div className="coachEmpty">
                <p>
                  {t(
                    'Free Play is on. Switch to Coaching whenever you want a hint.',
                  )}
                </p>
              </div>
            ) : (
              <>
                <div className="recommendation">
                  {round?.done ? (
                    <>
                      <h3>{t('Why this hand ended')}</h3>
                      {round.hands.map((finished, index) => (
                        <div className="blackjackExplanation" key={finished.id}>
                          <strong>
                            {round.hands.length > 1 && (
                              <>
                                {t('Hand {number}', { number: index + 1 })}{' '}
                                ·{' '}
                              </>
                            )}
                            {t(outcomes[finished.outcome])}
                          </strong>
                          <p>{t(resultReason(finished, round.dealer))}</p>
                        </div>
                      ))}
                    </>
                  ) : advice && hand ? (
                    <>
                      <small>{t('✦ Suggested move')}</small>
                      <h3>{t(advice[0])}</h3>
                      <p className="moveDefinition">{t(advice[1])}</p>
                      <p>{t(advice[2])}</p>
                      <p className="method">
                        {t(
                          hand.soft
                            ? 'Your total is soft: an ace is counting as 11 and can drop to 1.'
                            : 'Your total is hard: any ace in it already counts as 1.',
                        )}
                      </p>
                      {!canUseAdvice && (
                        <p className="method">
                          {t(
                            'This move requires more practice chips than you have available.',
                          )}
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <h3>{t('How to play')}</h3>
                      <p>
                        {t(
                          'Cards 2–10 count as shown. J, Q, and K count as 10. An ace counts as 1 or 11, whichever helps your hand most without going over 21.',
                        )}
                      </p>
                    </>
                  )}
                </div>
                <details className="pokerTerms">
                  <summary>{t('Blackjack terms')}</summary>
                  <dl>
                    {Object.values(moves).map(([name, definition]) => (
                      <div key={name}>
                        <dt>{t(name)}</dt>
                        <dd>{t(definition)}</dd>
                      </div>
                    ))}
                    <div>
                      <dt>{t('Bust')}</dt>
                      <dd>{t('Go over 21 and lose the hand.')}</dd>
                    </div>
                    <div>
                      <dt>{t('Push')}</dt>
                      <dd>{t('A tie. Your bet is returned.')}</dd>
                    </div>
                    <div>
                      <dt>{t('Blackjack')}</dt>
                      <dd>
                        {t(
                          'An ace plus a 10, J, Q, or K on your first two cards.',
                        )}
                      </dd>
                    </div>
                  </dl>
                </details>
              </>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
