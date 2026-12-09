export async function POST(request) {
  const token = process.env.PPOKER_CFR_TOKEN;
  const endpoint = process.env.PPOKER_CFR_URL;
  if (!token || !endpoint)
    return Response.json(
      { error: 'CFR service is not configured' },
      { status: 503 },
    );

  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== request.headers.get('host')) {
    return Response.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  const data = await request.json().catch(() => null);
  const { operation, session, hand, revision, action, amount, key } =
    data ?? {};
  const id = /^[A-Za-z0-9_-]{24}$/;
  const uuid = /^[a-f0-9-]{36}$/i;
  if (
    !uuid.test(key ?? '') ||
    !['create', 'deal', 'act', 'advance'].includes(operation) ||
    (operation !== 'create' &&
      (!id.test(session ?? '') || !Number.isSafeInteger(revision))) ||
    (['act', 'advance'].includes(operation) && !id.test(hand ?? '')) ||
    (operation === 'act' &&
      (!['fold', 'call', 'check', 'raise'].includes(action) ||
        (action === 'raise' && (!Number.isSafeInteger(amount) || amount <= 0))))
  ) {
    return Response.json({ error: 'Invalid game request' }, { status: 400 });
  }

  const suffix = { deal: 'hands', act: 'actions', advance: 'advance' };
  const path =
    operation === 'create'
      ? '/api/sessions'
      : `/api/sessions/${session}/${suffix[operation]}`;
  const payload =
    operation === 'create'
      ? { sessionType: 'casual', playMode: 'free', visibility: 'benchmark' }
      : {
          revision,
          ...(operation !== 'deal' && { handId: hand }),
          ...(operation === 'act' && {
            kind: action,
            raiseTo: action === 'raise' ? amount : null,
          }),
        };

  try {
    const response = await fetch(new URL(path, endpoint), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Play-Token': token,
        'Idempotency-Key': key,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000),
      redirect: 'error',
      cache: 'no-store',
    });
    if (!response.ok)
      return Response.json(
        { error: `CFR service returned ${response.status}` },
        { status: response.status },
      );
    return Response.json(await response.json());
  } catch {
    return Response.json(
      { error: 'CFR service is temporarily unavailable' },
      { status: 502 },
    );
  }
}
