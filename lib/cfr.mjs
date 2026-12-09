const decode = (card) =>
  '23456789TJQKA'.indexOf(card[0]) + 13 * 'shcd'.indexOf(card[1]);
const streets = ['preflop', 'flop', 'turn', 'river'];

export function cfrHand(state) {
  const hand = state?.hand;
  if (!hand) return null;
  const street = Math.max(
    0,
    streets.indexOf(hand.street.replaceAll(/[-_ ]/g, '').toLowerCase()),
  );
  const log = hand.events
    .filter((event) => event.event === 'action')
    .map((event) => ({
      street: Math.max(0, streets.indexOf(event.street)),
      player: event.seat,
      action: event.kind,
      amount: event.kind === 'raise' ? event.raiseTo : event.paid,
    }));
  const options = hand.legal;
  const shown = hand.players[1].shownCards;
  const humanResult = hand.result?.humanChips;
  return {
    number: hand.number + 1,
    actor: hand.actor,
    button: hand.button,
    street,
    log,
    stack: hand.players.map((player) => player.stack),
    total: hand.players.map((player) => player.contributed),
    bet: hand.players.map((player) => player.streetBet),
    pot: hand.pot,
    hole: [hand.humanCards.map(decode), shown.map(decode)],
    board: hand.board.map(decode),
    options: options && {
      call: options.call,
      min: options.minRaiseTo,
      max: options.maxRaiseTo,
      canRaise: options.kinds.includes('raise'),
      canFold: options.kinds.includes('fold'),
      aggressive: 'raise',
    },
    result: hand.result
      ? {
          winner: humanResult === 0 ? -1 : Number(humanResult < 0),
          showdown: shown.length === 2,
          payout: hand.pot,
        }
      : null,
  };
}
