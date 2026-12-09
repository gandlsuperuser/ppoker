import { Game, GameStep } from '@blackjacktrainer/blackjack-simulator';

// The pinned package exports GameStep, but its Move enum is internal.
const moves = { hit: 2, stand: 5, double: 1, split: 4 };
const declineInsurance = 3;
const unit = 100;
export const blackjackBet = 10;

export function newBlackjack() {
  return new Game({
    deckCount: 6,
    hitSoft17: false,
    allowDoubleAfterSplit: true,
    allowLateSurrender: false,
    allowResplitAces: false,
    maxHandsAllowed: 4,
    autoDeclineInsurance: false,
    checkDeviations: false,
    minimumBet: blackjackBet * unit,
    playerBankroll: 1000 * unit,
  });
}

function advance(game) {
  while (true) {
    switch (game.state.step) {
      case GameStep.WaitingForPlayInput:
      case GameStep.WaitingForNewGameInput:
        return;
      case GameStep.WaitingForInsuranceInput:
        game.step(declineInsurance);
        break;
      default:
        game.step();
    }
  }
}

export function dealBlackjack(game) {
  if (game.state.step === GameStep.WaitingForNewGameInput) {
    game.step(moves.double); // The engine uses a nonempty input to start another deal.
  }
  advance(game);
  return blackjackView(game);
}

function legalMoves(game) {
  if (game.state.step !== GameStep.WaitingForPlayInput) return [];
  const actions = ['hit', 'stand'];
  const canAfford = game.player.balance >= game.betAmount;
  if (canAfford && game.focusedHand.allowDouble) actions.push('double');
  if (canAfford && game.focusedHand.allowSplit) actions.push('split');
  return actions;
}

export function playBlackjack(game, move) {
  if (legalMoves(game).includes(move)) {
    game.step(moves[move]);
    advance(game);
  }
  return blackjackView(game);
}

function displayCard(card) {
  const { id, rank, suit, showingFace } = card.attributes();
  return {
    id,
    value: showingFace
      ? '23456789TJQKA'.indexOf(rank) + 13 * 'shcd'.indexOf(suit)
      : null,
  };
}

function blackjackView(game) {
  const actions = legalMoves(game);
  const recommended = actions.length
    ? game.player.getNPCInput(game, game.focusedHand)
    : null;
  const advice = Object.keys(moves).find((name) => moves[name] === recommended);
  const dealerHand = game.dealer.firstHand;
  const { handWinner } = game.player.attributes();
  // The engine stores the hidden card first. Show the upcard first on the table.
  const dealerCards = [
    dealerHand.cards[1],
    dealerHand.cards[0],
    ...dealerHand.cards.slice(2),
  ];
  return {
    actions,
    advice,
    balance: game.player.balance / unit,
    done: game.state.step === GameStep.WaitingForNewGameInput,
    focus: game.state.focusedHandIndex,
    dealer: {
      cards: dealerCards.map(displayCard),
      total: dealerHand.cardTotal,
      blackjack: dealerHand.blackjack,
      busted: dealerHand.busted,
    },
    hands: game.player.hands.map((hand) => ({
      id: hand.id,
      cards: hand.cards.map(displayCard),
      total: hand.cardTotal,
      soft: hand.isSoft,
      busted: hand.busted,
      blackjack: hand.blackjack,
      bet: hand.betAmount / unit,
      outcome: handWinner[hand.id] ?? null,
    })),
  };
}
