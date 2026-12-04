import { useMemo, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, AreaChart, Area, PieChart, Pie, Cell } from 'recharts';
import SectionHeader from '../components/ui/SectionHeader';
import Reveal from '../components/ui/Reveal';
import StatTile from '../components/ui/StatTile';
import ChartTooltip from '../components/ui/ChartTooltip';
import Icon from '../components/ui/Icon';
import { EmptyState, Notice } from '../components/ui/States';
import { useData } from '../services/DataContext';
import { useScrollTo } from '../components/layout/SmoothScroll';
import { POLLUTION_TYPES, SEVERITY } from '../data/pollution';
import { exportJson, exportReportsCsv } from '../services/exporter';
import { BACKEND_STATUS } from '../services/backend';
import { PALETTE, CHART_COLORS } from '../config/palette';

const axis = { stroke: PALETTE.sea, fontSize: 11, tickLine: false, axisLine: false };
const RANGES = [{ id: 30, label: '30 days' }, { id: 90, label: '90 days' }, { id: 365, label: '1 year' }, { id: 0, label: 'All time' }];
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

function useStats(reports, sessions, rangeDays) {
  return useMemo(() => {
    const since = rangeDays ? Date.now() - rangeDays * 864e5 : 0;
    const R = reports.filter((r) => new Date(r.observedAt).getTime() >= since);
    const S = sessions.filter((s) => new Date(s.startedAt).getTime() >= since);

    const byType = POLLUTION_TYPES.map((t) => ({ name: t.label, short: t.icon, value: R.filter((r) => r.types.includes(t.id)).length })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
    const bySeverity = SEVERITY.map((s) => ({ name: s.label, value: R.filter((r) => r.severity === s.value).length })).filter((x) => x.value);

    const spotAgg = {};
    R.forEach((r) => { const k = r.spotName || 'Unlisted'; spotAgg[k] = spotAgg[k] || { name: k, reports: 0, sev: 0 }; spotAgg[k].reports++; spotAgg[k].sev += r.severity || 1; });
    const topSpots = Object.values(spotAgg).map((s) => ({ ...s, avgSeverity: s.sev / s.reports })).sort((a, b) => b.reports - a.reports || b.avgSeverity - a.avgSeverity).slice(0, 6);

    const sessAgg = {};
    S.forEach((s) => { sessAgg[s.spotName] = sessAgg[s.spotName] || { name: s.spotName, sessions: 0, hours: 0 }; sessAgg[s.spotName].sessions++; sessAgg[s.spotName].hours += (s.durationMs || 0) / 3600e3; });
    const sessionsBySpot = Object.values(sessAgg).sort((a, b) => b.sessions - a.sessions).slice(0, 6);

    // daily timeline
    const days = rangeDays || Math.max(30, Math.ceil((Date.now() - Math.min(Date.now(), ...R.map((r) => +new Date(r.observedAt)), ...S.map((s) => +new Date(s.startedAt)))) / 864e5) + 1);
    const span = Math.min(days, 365);
    const timeline = [];
    for (let i = span - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 864e5);
      timeline.push({ day: dayKey(d), reports: 0, sessions: 0 });
    }
    const idx = Object.fromEntries(timeline.map((t, i) => [t.day, i]));
    R.forEach((r) => { const i = idx[dayKey(r.observedAt)]; if (i != null) timeline[i].reports++; });
    S.forEach((s) => { const i = idx[dayKey(s.startedAt)]; if (i != null) timeline[i].sessions++; });

    const hours = S.reduce((a, s) => a + (s.durationMs || 0), 0) / 3600e3;
    const withPhotos = R.filter((r) => r.photos?.length || r.photoCount).length;
    const highSeverity = R.filter((r) => r.severity === 3).length;
    const spotsSurfed = new Set(S.map((s) => s.spotName)).size;

    return { R, S, byType, bySeverity, topSpots, sessionsBySpot, timeline, hours, withPhotos, highSeverity, spotsSurfed };
  }, [reports, sessions, rangeDays]);
}

export default function Dashboard() {
  const { allReports: reports, allSessions: sessions, serverOnline, pendingCount } = useData();
  const scrollTo = useScrollTo();
  const [range, setRange] = useState(90);
  const st = useStats(reports, sessions, range);
  const empty = reports.length === 0 && sessions.length === 0;
  const tickDay = (d) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  return (
    <section id="dashboard" className="section section--alt">
      <div className="container">
        <SectionHeader
          eyebrow="Environmental Dashboard"
          title="Data that protects the line-up"
          lead="Every chart is computed from real observations and sessions recorded with this app — no simulated numbers. Export the dataset for Surfrider Foundation analysts."
        >
          <div className="stack" style={{ gap: '.6rem', justifyItems: 'end' }}>
            <div className="tabs" role="tablist" aria-label="Time range">
              {RANGES.map((r) => <button key={r.id} role="tab" className="tab" aria-selected={range === r.id} onClick={() => setRange(r.id)}>{r.label}</button>)}
            </div>
            <div className="row">
              <button className="btn btn--sm btn--ghost" disabled={empty} onClick={() => exportJson({ reports, sessions })}><Icon name="download" size={16} /> JSON</button>
              <button className="btn btn--sm btn--ghost" disabled={!reports.length} onClick={() => exportReportsCsv(reports)}><Icon name="download" size={16} /> Reports CSV</button>
            </div>
          </div>
        </SectionHeader>

        {empty ? (
          <Reveal className="card">
            <EmptyState icon="chart" title="No data collected yet" action={<div className="row" style={{ justifyContent: 'center' }}><button className="btn btn--sm" onClick={() => scrollTo('report')}>Report pollution</button><button className="btn btn--sm btn--ghost" onClick={() => scrollTo('sessions')}>Log a session</button></div>}>
              The dashboard fills up as surfers submit pollution reports and log sessions. Nothing here is simulated.
            </EmptyState>
          </Reveal>
        ) : (
          <div className="stack">
            <div className="grid grid--4">
              <Reveal><StatTile label="Pollution reports" value={st.R.length} icon="flag" sub={`${st.highSeverity} high severity`} /></Reveal>
              <Reveal delay={0.05}><StatTile label="Photo evidence" value={st.withPhotos} icon="camera" sub="reports with photos" /></Reveal>
              <Reveal delay={0.1}><StatTile label="Surf sessions" value={st.S.length} icon="board" sub={`${st.spotsSurfed} spot(s) surfed`} /></Reveal>
              <Reveal delay={0.15}><StatTile label="Hours in the water" value={st.hours} digits={1} unit="h" icon="clock" sub="potential exposure time" /></Reveal>
            </div>

            <Reveal className="card">
              <div className="card__title"><span className="icon-chip"><Icon name="activity" size={18} /></span> Activity timeline</div>
              <div className="chart-box">
                <ResponsiveContainer width="100%" height={230}>
                  <AreaChart data={st.timeline} margin={{ left: -24, right: 8, top: 8 }}>
                    <defs>
                      <linearGradient id="gR" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={PALETTE.sky} stopOpacity={0.6} /><stop offset="100%" stopColor={PALETTE.sky} stopOpacity={0} /></linearGradient>
                      <linearGradient id="gS" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={PALETTE.mist} stopOpacity={0.35} /><stop offset="100%" stopColor={PALETTE.mist} stopOpacity={0} /></linearGradient>
                    </defs>
                    <CartesianGrid stroke={PALETTE.teal} strokeOpacity={0.25} vertical={false} />
                    <XAxis dataKey="day" tickFormatter={tickDay} {...axis} minTickGap={30} />
                    <YAxis allowDecimals={false} {...axis} />
                    <Tooltip content={<ChartTooltip labelFormatter={tickDay} />} />
                    <Area type="monotone" dataKey="reports" name="Reports" stroke={PALETTE.sky} strokeWidth={2} fill="url(#gR)" />
                    <Area type="monotone" dataKey="sessions" name="Sessions" stroke={PALETTE.mist} strokeWidth={2} fill="url(#gS)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Reveal>

            <div className="grid grid--3">
              <Reveal className="card span-2">
                <div className="card__title"><span className="icon-chip"><Icon name="layers" size={18} /></span> Pollution by type</div>
                {st.byType.length ? (
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height={Math.max(180, st.byType.length * 40)}>
                      <BarChart data={st.byType} layout="vertical" margin={{ left: 10, right: 16 }}>
                        <CartesianGrid stroke={PALETTE.teal} strokeOpacity={0.25} horizontal={false} />
                        <XAxis type="number" allowDecimals={false} {...axis} />
                        <YAxis type="category" dataKey="name" width={150} {...axis} tick={{ fill: PALETTE.mist, fontSize: 12 }} />
                        <Tooltip cursor={{ fill: 'rgba(123,189,232,.1)' }} content={<ChartTooltip />} />
                        <Bar dataKey="value" name="Reports" fill={PALETTE.sky} radius={[0, 8, 8, 0]} barSize={20} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : <p className="muted small">No reports in this period.</p>}
              </Reveal>
              <Reveal className="card" delay={0.1}>
                <div className="card__title"><span className="icon-chip"><Icon name="alert" size={18} /></span> Severity mix</div>
                {st.bySeverity.length ? (
                  <>
                    <div className="chart-box">
                      <ResponsiveContainer width="100%" height={180}>
                        <PieChart>
                          <Pie data={st.bySeverity} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3} stroke="none">
                            {st.bySeverity.map((_, i) => <Cell key={i} fill={CHART_COLORS[i]} />)}
                          </Pie>
                          <Tooltip content={<ChartTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="row small" style={{ justifyContent: 'center' }}>
                      {st.bySeverity.map((s, i) => <span key={s.name} className="row" style={{ gap: '.3rem' }}><i className="chart-tooltip__dot" style={{ background: CHART_COLORS[i] }} />{s.name} ({s.value})</span>)}
                    </div>
                  </>
                ) : <p className="muted small">No reports in this period.</p>}
              </Reveal>
            </div>

            <div className="grid grid--2">
              <Reveal className="card">
                <div className="card__title"><span className="icon-chip"><Icon name="flag" size={18} /></span> Most reported spots</div>
                {st.topSpots.length ? (
                  <ol className="rank">
                    {st.topSpots.map((s, i) => (
                      <li key={s.name}>
                        <span className="rank__n">{i + 1}</span>
                        <div className="rank__body">
                          <div className="row between"><strong>{s.name}</strong><span className="mono small">{s.reports} report{s.reports > 1 ? 's' : ''}</span></div>
                          <div className="rank__bar"><span style={{ width: `${(s.reports / st.topSpots[0].reports) * 100}%` }} /></div>
                          <span className="small muted">Avg severity {s.avgSeverity.toFixed(1)}/3</span>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : <p className="muted small">No reports in this period.</p>}
              </Reveal>
              <Reveal className="card" delay={0.1}>
                <div className="card__title"><span className="icon-chip"><Icon name="board" size={18} /></span> Surfing activity by spot</div>
                {st.sessionsBySpot.length ? (
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={st.sessionsBySpot} margin={{ left: -20, right: 8 }}>
                        <CartesianGrid stroke={PALETTE.teal} strokeOpacity={0.25} vertical={false} />
                        <XAxis dataKey="name" {...axis} tickFormatter={(n) => n.split(' — ')[0].slice(0, 12)} interval={0} />
                        <YAxis allowDecimals={false} {...axis} />
                        <Tooltip cursor={{ fill: 'rgba(123,189,232,.1)' }} content={<ChartTooltip />} />
                        <Bar dataKey="sessions" name="Sessions" fill={PALETTE.sky} radius={[8, 8, 0, 0]} />
                        <Bar dataKey="hours" name="Hours" fill={PALETTE.sea} radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : <p className="muted small">No sessions in this period.</p>}
              </Reveal>
            </div>
          </div>
        )}
        <div style={{ marginTop: '1rem' }}>
          <Notice icon={serverOnline ? 'cloudUpload' : 'database'}>
            {BACKEND_STATUS !== 'connected'
              ? <>Showing data collected on <strong>this device</strong> only.</>
              : serverOnline
                ? <>Showing data from <strong>all surfers</strong>, synchronised with the Ocean Watch server.{pendingCount ? ` ${pendingCount} record(s) from this device will be sent automatically.` : ''}</>
                : <>The server is unreachable right now: showing data from <strong>this device</strong>. Nothing is lost: {pendingCount || 'new'} record(s) will be sent automatically when it is back.</>}
          </Notice>
        </div>
      </div>
    </section>
  );
}
