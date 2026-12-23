import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type LeaderboardEntry = { teamName: string; totalPoints: number; rank: number };

export default function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    getJson<{ leaderboard: LeaderboardEntry[] }>('/api/leaderboard')
      .then((data) => setLeaderboard(data.leaderboard))
      .catch(() => setError('Unable to load leaderboard'));
  }, []);
  return <section className="card h-100"><div className="card-body">
    <h2 className="h4">Leaderboard</h2>
    {error && <p role="alert">Error: {error}</p>}
    {!error && leaderboard === null && <p role="status">Loading leaderboard...</p>}
    {!error && leaderboard !== null && leaderboard.length === 0 && <p>No rankings or scores</p>}
    {!error && leaderboard && leaderboard.map((entry) => (
      <p key={entry.rank}>{entry.teamName}: {entry.totalPoints} points</p>
    ))}
  </div></section>;
}
