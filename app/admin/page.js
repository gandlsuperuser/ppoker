import { cookies } from 'next/headers';
import {
  adminAvailable,
  adminCookie,
  validAdminSession,
} from '../../lib/admin.mjs';
import {
  recentTrainingHands,
  trainingAvailable,
} from '../../lib/training-db.mjs';
import './admin.css';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Admin · River Lab',
  robots: { index: false, follow: false },
};

const messages = {
  invalid: 'Incorrect username or password.',
  limited: 'Too many attempts. Try again in a few minutes.',
  unavailable: 'Admin login has not been set up.',
};

function Login({ status }) {
  const message = Object.hasOwn(messages, status) ? messages[status] : null;
  return (
    <section className="adminCard loginCard">
      <h1>Admin sign-in</h1>
      {message && <p role="alert">{message}</p>}
      {adminAvailable() ? (
        <form action="/admin/session" method="post">
          <label>
            Username
            <input
              name="username"
              autoComplete="username"
              maxLength={100}
              required
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              required
            />
          </label>
          <button>Sign in</button>
        </form>
      ) : (
        <p>
          Admin login is unavailable until the server credentials are
          configured.
        </p>
      )}
    </section>
  );
}

const timestamp = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

async function Dashboard() {
  let rows;
  let message;
  if (trainingAvailable()) {
    try {
      rows = await recentTrainingHands();
    } catch {
      message = 'The training database is temporarily unavailable.';
    }
  } else {
    message =
      'Connect a training database to start collecting completed hands.';
  }

  return (
    <section className="adminCard">
      <header className="adminHeader">
        <div>
          <h1>Training records</h1>
          <p>Up to 100 recent hands reported by the practice table.</p>
        </div>
        <form action="/admin/session" method="post">
          <button name="action" value="logout">
            Sign out
          </button>
        </form>
      </header>
      {message && <p role="status">{message}</p>}
      {rows?.length ? (
        <div className="adminTable">
          <table>
            <thead>
              <tr>
                <th scope="col">Completed (UTC)</th>
                <th scope="col">Result</th>
                <th scope="col">Pot</th>
                <th scope="col">Mode</th>
                <th scope="col">Opponent</th>
                <th scope="col">Ended by</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{timestamp.format(new Date(row.created_at))}</td>
                  <td className={`outcome ${row.outcome}`}>{row.outcome}</td>
                  <td>{row.pot.toLocaleString('en-US')} chips</td>
                  <td>{row.mode === 'coaching' ? 'Coaching' : 'Free Play'}</td>
                  <td>
                    {row.opponent === 'local'
                      ? 'Practice Bot'
                      : 'CFR Research Bot'}
                  </td>
                  <td>{row.showdown ? 'Showdown' : 'Fold'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        !message && (
          <p>No finished hands yet. Play a hand to add your first record.</p>
        )
      )}
    </section>
  );
}

export default async function AdminPage({ searchParams }) {
  const [jar, params] = await Promise.all([cookies(), searchParams]);
  return (
    <main className="adminPage">
      <a className="adminBack" href="/">
        ← Back to the practice table
      </a>
      {validAdminSession(jar.get(adminCookie)?.value) ? (
        <Dashboard />
      ) : (
        <Login status={params.status} />
      )}
    </main>
  );
}
