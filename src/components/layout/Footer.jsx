import { BACKEND_STATUS } from '../../services/backend';
import { WATER_QUALITY_STATUS } from '../../services/waterQuality';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div>
          <strong className="footer__brand">Ocean<b>Watch</b></strong>
          <p className="small muted" style={{ maxWidth: 420 }}>
            A concept platform built for the Surfrider Foundation challenge: helping surfers prepare their sessions while
            collecting environmental data on ocean pollution. Not an official Surfrider Foundation website.
          </p>
        </div>
        <div className="small">
          <div className="card__label" style={{ marginBottom: '.5rem' }}>Data sources</div>
          <ul className="footer__list">
            <li>Weather &amp; marine forecasts: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> (CC BY 4.0)</li>
            <li>Map tiles: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors</li>
            <li>Official water quality: <span className="badge">{WATER_QUALITY_STATUS === 'connected' ? 'data.gouv.fr' : 'off'}</span></li>
            <li>Data backend: <span className="badge">{BACKEND_STATUS === 'connected' ? 'Ocean Watch server' : 'local device only'}</span></li>
          </ul>
        </div>
      </div>
      <div className="container small muted footer__bottom">
        Marine data are model forecasts — not for navigation or safety decisions. Always check local conditions and lifeguard flags.
      </div>
    </footer>
  );
}
