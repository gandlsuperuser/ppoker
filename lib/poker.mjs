export const deck = Array.from({ length: 52 }, (_, i) => i);
export const rank = (card) => (card % 13) + 2;
export const suit = (card) => Math.floor(card / 13);
export const streets = ['Preflop', 'Flop', 'Turn', 'River'];
export const handNames = [
  'High card',
  'One pair',
  'Two pair',
  'Three of a kind',
  'Straight',
  'Flush',
  'Full house',
  'Four of a kind',
  'Straight flush',
];
export const labels = {
  fold: 'Fold',
  check: 'Check',
  call: 'Call',
  raise: 'Raise',
  bet: 'Bet',
};

function pull(pool) {
  const index = Math.floor(Math.random() * pool.length);
  const value = pool[index];
  pool[index] = pool.at(-1);
  pool.pop();
  return value;
}

const score = (category, ...ranks) =>
  [category, ...ranks.slice(0, 5), 0, 0, 0, 0, 0]
    .slice(0, 6)
    .reduce((value, digit) => value * 15 + digit, 0);

function straight(ranks) {
  const set = new Set(ranks);
  if (set.has(14)) set.add(1);
  for (let high = 14; high >= 5; high--) {
    if ([0, 1, 2, 3, 4].every((offset) => set.has(high - offset))) return high;
  }
  return 0;
}

export function evaluate(cards) {
  const groups = Array(15).fill(0);
  const suits = [[], [], [], []];
  for (const card of cards) {
    groups[rank(card)]++;
    suits[suit(card)].push(rank(card));
  }
  const ranks = Array.from({ length: 13 }, (_, index) => 14 - index).filter(
    (r) => groups[r],
  );
  const flush = suits.find((cards) => cards.length >= 5)?.sort((a, b) => b - a);
  const straightFlush = flush && straight(flush);
  if (straightFlush) return score(8, straightFlush);
  const quad = ranks.find((r) => groups[r] === 4);
  if (quad)
    return score(
      7,
      quad,
      ranks.find((r) => r !== quad),
    );
  const trips = ranks.find((r) => groups[r] === 3);
  const pairs = ranks.filter((r) => groups[r] >= 2 && r !== trips);
  if (trips && pairs.length) return score(6, trips, pairs[0]);
  if (flush) return score(5, ...flush);
  const run = straight(ranks);
  if (run) return score(4, run);
  if (trips)
    return score(3, trips, ...ranks.filter((r) => r !== trips).slice(0, 2));
  if (pairs.length >= 2)
    return score(
      2,
      pairs[0],
      pairs[1],
      ranks.find((r) => !pairs.slice(0, 2).includes(r)),
    );
  if (pairs.length)
    return score(
      1,
      pairs[0],
      ...ranks.filter((r) => r !== pairs[0]).slice(0, 3),
    );
  return score(0, ...ranks);
}

// Only use cards the learner has seen. Opponent cards remain possible draws.
export function nextCardOutcomes(hole, board) {
  if (board.length !== 3 && board.length !== 4) return null;

  const known = [...hole, ...board];
  const unseen = deck.filter((card) => !known.includes(card));
  const category = (value) => Math.floor(value / 15 ** 5);
  const current = category(evaluate(known));
  const outcomes = new Map();

  for (const card of unseen) {
    const sevenOrSix = [...known, card];
    const value = evaluate(sevenOrSix);
    const result = category(value);
    if (result <= current) continue;

    if (!outcomes.has(result)) {
      // The first example uses the drawn card and the best four known cards.
      let example;
      for (let first = 0; first < known.length && !example; first++) {
        const remaining = known.filter((_, index) => index !== first);
        const candidates =
          remaining.length === 4
            ? [remaining]
            : remaining.map((_, second) =>
                remaining.filter((_, index) => index !== second),
              );
        const matching = candidates.find(
          (cards) => evaluate([...cards, card]) === value,
        );
        if (matching)
          example = [...matching, card].sort(
            (a, b) => rank(a) - rank(b) || suit(a) - suit(b),
          );
      }
      outcomes.set(result, {
        category: result,
        cards: [],
        example,
        drawn: card,
      });
    }
    outcomes.get(result).cards.push(card);
  }

  return {
    unseen: unseen.length,
    outcomes: [...outcomes.values()].sort((a, b) => b.category - a.category),
  };
}

export function odds(hole, board, samples = 1800) {
  const unseen = deck.filter(
    (card) => !hole.includes(card) && !board.includes(card),
  );
  let win = 0;
  let tie = 0;
  function compare(cards, opponent) {
    const diff =
      evaluate([...hole, ...cards]) - evaluate([...opponent, ...cards]);
    win += Number(diff > 0);
    tie += Number(diff === 0);
  }
  if (board.length === 5) {
    samples = (unseen.length * (unseen.length - 1)) / 2;
    for (let i = 0; i < unseen.length; i++) {
      for (let j = i + 1; j < unseen.length; j++)
        compare(board, [unseen[i], unseen[j]]);
    }
  } else {
    for (let i = 0; i < samples; i++) {
      const pool = [...unseen];
      const cards = [...board];
      while (cards.length < 5) cards.push(pull(pool));
      compare(cards, [pull(pool), pull(pool)]);
    }
  }
  return {
    win: win / samples,
    tie: tie / samples,
    equity: (win + tie / 2) / samples,
    samples,
  };
}

export const pot = (hand) => hand.pot ?? hand.total[0] + hand.total[1];

function commit(hand, player, chips) {
  hand.stack[player] -= chips;
  hand.bet[player] += chips;
  hand.total[player] += chips;
}

export function deal(previous) {
  const stack =
    previous && previous.stack.every(Boolean)
      ? [...previous.stack]
      : [1000, 1000];
  const number = (previous?.number ?? 0) + 1;
  const button = (number - 1) % 2;
  const pool = [...deck];
  const hand = {
    number,
    button,
    actor: button,
    street: 0,
    stack,
    bet: [0, 0],
    total: [0, 0],
    hole: [
      [pull(pool), pull(pool)],
      [pull(pool), pull(pool)],
    ],
    board: [],
    runout: Array.from({ length: 5 }, () => pull(pool)),
    increment: 10,
    acted: [false, false],
    result: null,
    log: [],
  };
  commit(hand, button, Math.min(5, stack[button]));
  commit(hand, 1 - button, Math.min(10, stack[1 - button]));
  const toCall = hand.bet[1 - button] - hand.bet[button];
  if (!hand.stack[button] || (!hand.stack[1 - button] && toCall <= 0)) {
    const owes = hand.bet[0] < hand.bet[1] ? 0 : 1;
    if (hand.stack[owes] && hand.bet[owes] !== hand.bet[1 - owes])
      hand.actor = owes;
    else runToShowdown(hand);
  }
  return hand;
}

export function legal(hand) {
  if (hand.options) return hand.options;
  const player = hand.actor;
  const other = 1 - player;
  const current = Math.max(...hand.bet);
  const call = Math.min(hand.stack[player], current - hand.bet[player]);
  const max = Math.min(
    hand.stack[player] + hand.bet[player],
    hand.stack[other] + hand.bet[other],
  );
  return {
    call,
    canFold: call > 0,
    min: Math.min(max, current + hand.increment),
    max,
    aggressive: current ? 'raise' : 'bet',
    canRaise: max > current && !!hand.stack[other],
  };
}

function finish(hand, winner, showdown) {
  const matched = Math.min(...hand.total);
  hand.stack = hand.stack.map((stack, i) => stack + hand.total[i] - matched);
  const payout = 2 * matched;
  if (winner === -1) hand.stack = hand.stack.map((stack) => stack + matched);
  else hand.stack[winner] += payout;
  hand.result = { winner, showdown, payout };
}

function runToShowdown(hand) {
  hand.board = [...hand.runout];
  hand.street = 3;
  const scores = hand.hole.map((cards) => evaluate([...cards, ...hand.board]));
  finish(
    hand,
    scores[0] === scores[1] ? -1 : Number(scores[1] > scores[0]),
    true,
  );
}

export function play(original, action, amount) {
  if (original.result) return original;
  const hand = structuredClone(original);
  const player = hand.actor;
  const other = 1 - player;
  const options = legal(hand);
  if (action === 'fold' && options.call) {
    hand.log.push({ player, street: hand.street, action });
    finish(hand, other, false);
    return hand;
  }
  if (
    action === options.aggressive &&
    options.canRaise &&
    Number.isInteger(amount) &&
    amount >= options.min &&
    amount <= options.max
  ) {
    const increase = amount - Math.max(...hand.bet);
    hand.increment = Math.max(hand.increment, increase);
    commit(hand, player, amount - hand.bet[player]);
    hand.acted[other] = false;
  } else if (action === (options.call ? 'call' : 'check')) {
    commit(hand, player, options.call);
  } else return original;
  hand.log.push({
    player,
    street: hand.street,
    action,
    amount: action === options.aggressive ? amount : options.call,
  });
  hand.acted[player] = true;
  hand.actor = other;
  if (!hand.stack[player] && hand.bet[player] <= hand.bet[other]) {
    runToShowdown(hand);
  } else if (
    hand.bet[0] === hand.bet[1] &&
    (hand.stack.includes(0) || hand.acted.every(Boolean))
  ) {
    if (hand.street === 3 || hand.stack.includes(0)) runToShowdown(hand);
    else {
      hand.street++;
      hand.board = hand.runout.slice(0, hand.street + 2);
      hand.bet = [0, 0];
      hand.acted = [false, false];
      hand.increment = 10;
      hand.actor = 1 - hand.button;
    }
  }
  return hand;
}

export function strategy(hand, probability) {
  const options = legal(hand);
  const price = options.call / (pot(hand) + options.call);
  const amount = Math.min(
    options.max,
    Math.max(options.min, Math.max(...hand.bet) + Math.round(pot(hand) * 0.55)),
  );
  if (options.canRaise && probability > (hand.street ? 0.72 : 0.66)) {
    return {
      action: options.aggressive,
      amount,
      price,
      reason:
        'Your hand looks strong. Putting in more chips can build a bigger pot if a weaker hand pays to stay in.',
    };
  }
  if (options.canFold && options.call && probability < price + 0.07) {
    return {
      action: 'fold',
      price,
      reason:
        'Your estimated share of the pot is too close to the cost of staying in. Your opponent could also be betting with stronger cards than the estimate assumes. Save your chips for another hand.',
    };
  }
  if (options.call) {
    return {
      action: 'call',
      price,
      reason:
        'Your estimated share of the pot is high enough for the price of staying in. You can see how the hand develops without increasing the bet.',
    };
  }
  return {
    action: 'check',
    price,
    reason:
      'You can stay in for free. This keeps the pot small and gives you a chance to see more cards or reach the end of the hand.',
  };
}

export function computer(hand) {
  const { equity } = odds(hand.hole[1], hand.board, 420);
  const choice = strategy(hand, equity);
  const options = legal(hand);
  if (
    options.canRaise &&
    !options.call &&
    choice.action === 'check' &&
    equity < 0.46 &&
    Math.random() < 0.14
  ) {
    return play(
      hand,
      options.aggressive,
      Math.min(options.max, Math.max(options.min, Math.round(pot(hand) * 0.5))),
    );
  }
  return play(hand, choice.action, choice.amount);
}
