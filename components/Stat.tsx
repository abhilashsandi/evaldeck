export const pct = (x: number) => `${Math.round(x * 100)}%`;

export function Stat({ label, value, delta, better = 'up' }: { label: string; value: string; delta?: number; better?: 'up' | 'down' }) {
  const good = delta === undefined || delta === 0 ? null : (delta > 0) === (better === 'up');
  return (
    <div className="rounded-lg border border-line p-4">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-1 text-2xl tabular-nums">{value}</div>
      {delta !== undefined && delta !== 0 && (
        <div className={`text-sm tabular-nums ${good ? 'text-ok' : 'text-bad'}`}>
          {delta > 0 ? '+' : ''}
          {Number.isInteger(delta) ? delta : delta.toFixed(2)}
        </div>
      )}
    </div>
  );
}

export function PassBadge({ passed }: { passed: boolean }) {
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${passed ? 'bg-ok/15 text-ok' : 'bg-bad/15 text-bad'}`}>{passed ? 'pass' : 'fail'}</span>;
}
