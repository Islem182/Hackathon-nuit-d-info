import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, Legend } from 'recharts';
import { motion } from 'framer-motion';
import SectionHeader from '../components/ui/SectionHeader';
import Reveal from '../components/ui/Reveal';
import SpotSelect from '../components/ui/SpotSelect';
import ChartTooltip from '../components/ui/ChartTooltip';
import Icon from '../components/ui/Icon';
import { ErrorState, Notice } from '../components/ui/States';
import { useSelectedSpot } from '../services/SpotContext';
import { useSurfConditions } from '../hooks/useSurfConditions';
import { describeWeather, isRainCode } from '../utils/weatherCodes';
import { degToCompass } from '../utils/geo';
import { fmt, formatHour, formatDate } from '../utils/format';
import { PALETTE } from '../config/palette';

const axis = { stroke: PALETTE.sea, fontSize: 11, tickLine: false, axisLine: false };

function Metric({ label, value, unit, sub }) {
  return (
    <div className="metric">
      <span className="card__label">{label}</span>
      <span className="metric__value mono">{value}<small>{unit}</small></span>
      {sub && <span className="small muted">{sub}</span>}
    </div>
  );
}

function WindArrow({ deg }) {
  if (deg == null) return null;
  // meteorological direction = where wind comes FROM; arrow points where it blows TO
  return (
    <motion.svg viewBox="0 0 40 40" width="46" height="46" animate={{ rotate: deg + 180 }} transition={{ type: 'spring', stiffness: 60 }} aria-hidden="true">
      <circle cx="20" cy="20" r="18" fill="none" stroke={PALETTE.teal} strokeWidth="1.5" />
      <path d="M20 6 L26 22 L20 18 L14 22 Z" fill={PALETTE.sky} />
    </motion.svg>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid--4">
      {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 170 }} />)}
      <div className="skeleton span-2" style={{ height: 280 }} />
      <div className="skeleton span-2" style={{ height: 280 }} />
    </div>
  );
}

export default function Conditions() {
  const { spot, spotId, setSpotId } = useSelectedSpot();
  const { status, error, retry, derived, data } = useSurfConditions(spot);
  const c = derived?.current || {};
  const wx = describeWeather(c.weather_code);
  const tickTime = (t) => formatHour(t);

  return (
    <section id="conditions" className="section section--alt">
      <div className="container">
        <SectionHeader
          eyebrow="Surf Conditions"
          title="Read the ocean before you paddle out"
          lead="Live weather, swell, wind and tide forecasts for each spot, pulled from Open-Meteo's global weather and marine models."
        >
          <div style={{ minWidth: 260 }}><SpotSelect value={spotId} onChange={(id) => id && setSpotId(id)} id="conditions-spot" /></div>
        </SectionHeader>

        {status === 'loading' && <SkeletonGrid />}
        {status === 'error' && <div className="card"><ErrorState title="Couldn't load conditions" error={error} onRetry={retry} /></div>}

        {status === 'success' && derived && (
          <div className="stack">
            {(data.marineError || data.weatherError) && (
              <Notice icon="alert">
                Partial data: {data.marineError ? `marine forecast unavailable (${data.marineError.message})` : `weather unavailable (${data.weatherError.message})`}.{' '}
                <button className="btn btn--sm btn--ghost" onClick={retry}>Retry</button>
              </Notice>
            )}

            <div className="grid grid--4">
              <Reveal className="card conditions__rating">
                <span className="card__label">Session outlook · {spot.name.split(' — ')[0]}</span>
                {derived.rating ? (
                  <>
                    <div className="rating">
                      {Array.from({ length: derived.rating.max }).map((_, i) => (
                        <span key={i} className={i < derived.rating.score ? 'is-on' : ''} />
                      ))}
                    </div>
                    <strong className="rating__label">{derived.rating.label}</strong>
                    <ul className="small muted factor-list">{derived.rating.factors.map((f) => <li key={f}>{f}</li>)}</ul>
                    <span className="small muted">Rule-based estimate from the live values below.</span>
                  </>
                ) : <p className="muted small">Not enough marine data to estimate.</p>}
              </Reveal>

              <Reveal className="card" delay={0.05}>
                <div className="card__title"><span className="icon-chip"><Icon name={isRainCode(c.weather_code) ? 'cloud' : 'sun'} size={18} /></span> Weather</div>
                <Metric label={wx.label} value={fmt(c.temperature_2m, 0)} unit="°C" sub={`Feels like ${fmt(c.apparent_temperature, 0, '°C')} · Clouds ${fmt(c.cloud_cover, 0, '%')}`} />
                {derived.daily && (
                  <p className="small muted" style={{ marginTop: '.6rem' }}>
                    Sunrise {formatHour(derived.daily.sunrise?.[2] ?? derived.daily.sunrise?.[0])} · Sunset {formatHour(derived.daily.sunset?.[2] ?? derived.daily.sunset?.[0])} · UV max {fmt(derived.daily.uv_index_max?.[2], 0)}
                  </p>
                )}
              </Reveal>

              <Reveal className="card" delay={0.1}>
                <div className="card__title"><span className="icon-chip"><Icon name="swell" size={18} /></span> Waves &amp; swell</div>
                <Metric label="Wave height" value={fmt(c.wave_height, 1)} unit=" m" sub={`From ${degToCompass(c.wave_direction)} · ${fmt(c.wave_period, 0, ' s')} period`} />
                <hr className="divider" />
                <Metric label="Primary swell" value={fmt(c.swell_wave_height, 1)} unit=" m" sub={`${degToCompass(c.swell_wave_direction)} · ${fmt(c.swell_wave_period, 0, ' s')}`} />
              </Reveal>

              <Reveal className="card" delay={0.15}>
                <div className="card__title"><span className="icon-chip"><Icon name="wind" size={18} /></span> Wind</div>
                <div className="row">
                  <WindArrow deg={c.wind_direction_10m} />
                  <Metric label={`From ${degToCompass(c.wind_direction_10m)}`} value={fmt(c.wind_speed_10m, 0)} unit=" km/h" sub={`Gusts ${fmt(c.wind_gusts_10m, 0, ' km/h')}`} />
                </div>
                <hr className="divider" />
                <Metric label="Sea surface" value={fmt(c.sea_surface_temperature, 1)} unit=" °C" sub={c.sea_surface_temperature != null ? (c.sea_surface_temperature < 15 ? 'Thick wetsuit (4/3+)' : c.sea_surface_temperature < 19 ? '3/2 wetsuit' : 'Spring suit / boardshorts') : 'n/a'} />
              </Reveal>
            </div>

            <div className="grid grid--2">
              <Reveal className="card">
                <div className="card__title"><span className="icon-chip"><Icon name="activity" size={18} /></span> Wave &amp; swell forecast · next 48 h</div>
                {derived.marineHourly.length ? (
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height={260}>
                      <AreaChart data={derived.marineHourly} margin={{ left: -18, right: 8, top: 8 }}>
                        <defs>
                          <linearGradient id="gWave" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={PALETTE.sky} stopOpacity={0.7} /><stop offset="100%" stopColor={PALETTE.sky} stopOpacity={0} /></linearGradient>
                          <linearGradient id="gSwell" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={PALETTE.mist} stopOpacity={0.45} /><stop offset="100%" stopColor={PALETTE.mist} stopOpacity={0} /></linearGradient>
                        </defs>
                        <CartesianGrid stroke={PALETTE.teal} strokeOpacity={0.25} vertical={false} />
                        <XAxis dataKey="time" tickFormatter={tickTime} {...axis} minTickGap={40} />
                        <YAxis {...axis} unit=" m" />
                        <Tooltip content={<ChartTooltip labelFormatter={(t) => formatDate(t)} unit=" m" />} />
                        <Legend wrapperStyle={{ fontSize: 12, color: PALETTE.mist }} />
                        <Area type="monotone" dataKey="wave_height" name="Wave height" stroke={PALETTE.sky} strokeWidth={2} fill="url(#gWave)" />
                        <Area type="monotone" dataKey="swell_wave_height" name="Swell" stroke={PALETTE.mist} strokeWidth={2} fill="url(#gSwell)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : <p className="muted small">No marine forecast available for this location.</p>}
              </Reveal>

              <Reveal className="card" delay={0.1}>
                <div className="card__title"><span className="icon-chip"><Icon name="tide" size={18} /></span> Tide (modelled sea level) · next 48 h</div>
                {derived.hasTide ? (
                  <>
                    <div className="chart-box">
                      <ResponsiveContainer width="100%" height={190}>
                        <LineChart data={derived.marineHourly} margin={{ left: -18, right: 8, top: 8 }}>
                          <CartesianGrid stroke={PALETTE.teal} strokeOpacity={0.25} vertical={false} />
                          <XAxis dataKey="time" tickFormatter={tickTime} {...axis} minTickGap={40} />
                          <YAxis {...axis} unit=" m" />
                          <Tooltip content={<ChartTooltip labelFormatter={(t) => formatDate(t)} unit=" m" />} />
                          <Line type="monotone" dataKey="sea_level_height_msl" name="Sea level" stroke={PALETTE.sea} strokeWidth={2.5} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="tide-list">
                      {derived.tides.map((t) => (
                        <div key={t.time} className="tide-item">
                          <span className={`badge ${t.type === 'High' ? 'badge--accent' : ''}`}>{t.type === 'High' ? '▲' : '▼'} {t.type}</span>
                          <span className="mono">{formatDate(t.time, { dateStyle: undefined, weekday: 'short', hour: '2-digit', minute: '2-digit', timeStyle: undefined })}</span>
                          <span className="mono muted">{fmt(t.height, 2, ' m')}</span>
                        </div>
                      ))}
                    </div>
                    <p className="small muted" style={{ marginTop: '.6rem' }}>Model-based sea level including tides; accuracy is limited near the coast. Check official tide tables before surfing.</p>
                  </>
                ) : <p className="muted small">Tide data not available for this location.</p>}
              </Reveal>
            </div>

            {derived.rain48 != null && (
              <Reveal>
                <Notice icon={derived.rain48 >= 10 || isRainCode(c.weather_code) ? 'alert' : 'droplet'}>
                  <strong>Surfer health check:</strong> {fmt(derived.rain48, 1, ' mm')} of rain modelled in the last 48 h.{' '}
                  {derived.rain48 >= 10
                    ? 'Heavy rainfall flushes urban runoff and sewage overflows into the line-up — consider waiting 48–72 h, avoid river mouths, and check official bathing-water advisories.'
                    : 'Low recent rainfall — runoff risk is lower, but always check local water-quality advisories.'}
                </Notice>
              </Reveal>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
