/** Export collected data for Surfrider analysts (JSON / CSV). */
function download(name, content, type) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const csvCell = (v) => {
  const s = v == null ? '' : Array.isArray(v) ? v.join('|') : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function exportJson({ reports, sessions }) {
  const clean = reports.map(({ photos, ...r }) => ({ ...r, photoCount: photos?.length || 0 }));
  download(`ocean-watch-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ exportedAt: new Date().toISOString(), reports: clean, sessions }, null, 2), 'application/json');
}

export function exportReportsCsv(reports) {
  const cols = ['id', 'observedAt', 'types', 'severity', 'lat', 'lng', 'spotName', 'description', 'photoCount', 'synced'];
  const rows = reports.map((r) => [r.id, r.observedAt, r.types, r.severity, r.location.lat, r.location.lng, r.spotName, r.description, r.photos?.length || 0, r.synced]);
  download('ocean-watch-reports.csv', [cols, ...rows].map((r) => r.map(csvCell).join(',')).join('\n'), 'text/csv');
}
