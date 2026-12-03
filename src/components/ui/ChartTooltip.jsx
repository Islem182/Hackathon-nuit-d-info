export default function ChartTooltip({ active, payload, label, labelFormatter, unit = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <div className="small muted">{labelFormatter ? labelFormatter(label) : label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="row" style={{ gap: '.4rem' }}>
          <span className="chart-tooltip__dot" style={{ background: p.color }} />
          <span>{p.name}:</span>
          <strong className="mono">{typeof p.value === 'number' ? p.value.toFixed(2).replace(/\.00$/, '') : p.value}{p.unit ?? unit}</strong>
        </div>
      ))}
    </div>
  );
}
