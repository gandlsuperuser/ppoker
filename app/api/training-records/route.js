import { sameOrigin } from '../../../lib/admin.mjs';
import {
  saveTrainingHand,
  trainingAvailable,
} from '../../../lib/training-db.mjs';

export async function POST(request) {
  if (!trainingAvailable()) return new Response(null, { status: 503 });
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return new Response(null, { status: 415 });
  }

  const data = await request.json().catch(() => null);
  const { id, outcome, opponent, mode, pot, showdown } = data ?? {};
  if (
    typeof id !== 'string' ||
    !/^[a-f0-9-]{36}:(local|cfr):[1-9]\d{0,7}$/.test(id) ||
    !['win', 'loss', 'tie'].includes(outcome) ||
    !['local', 'cfr'].includes(opponent) ||
    !['coaching', 'free_play'].includes(mode) ||
    !Number.isInteger(pot) ||
    pot < 0 ||
    pot > 100000 ||
    typeof showdown !== 'boolean'
  )
    return new Response(null, { status: 400 });

  try {
    await saveTrainingHand({ id, outcome, opponent, mode, pot, showdown });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
