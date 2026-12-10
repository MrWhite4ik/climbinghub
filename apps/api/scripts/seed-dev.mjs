// Fills a local development database with sample sessions, through the API.
// Usage (API running): npm run seed
// Everything is sample data; delete it with `npm run db:reset`.

const API = process.env.API_URL ?? 'http://localhost:3000/api';

async function post(path, body) {
  const response = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`POST ${path} → ${response.status} ${await response.text()}`);
  return response.json();
}

const timeZone = 'Europe/Paris';
const crag = await post('/locations', { name: 'Sample crag – Bas Cuvier', type: 'crag' });
const gym = await post('/locations', { name: 'Sample gym', type: 'gym' });
const sector = await post('/locations', { name: 'Sample crag – Ceüse', type: 'crag' });

const sessions = [
  {
    date: '2026-12-06',
    location: crag,
    durationMinutes: 240,
    notes: 'Cold, perfect friction.',
    ascents: [
      { newClimb: { name: 'Sample 7C', discipline: 'boulder', grade: '7C' }, style: 'redpoint', attempts: 8, suggestedGrade: '7C', rating: 5 },
      { newClimb: { name: 'Sample 6C+', discipline: 'boulder', grade: '6C+' }, style: 'flash' },
      { newClimb: { name: 'Sample 6C', discipline: 'boulder', grade: '6C' }, style: 'flash' },
      { newClimb: { name: 'Sample 6B+', discipline: 'boulder', grade: '6B+' }, style: 'repeat' },
      { newClimb: { name: 'Sample 7A', discipline: 'boulder', grade: '7A' }, style: 'redpoint', attempts: 3, suggestedGrade: '6C+', notes: 'Soft for the grade.' },
      { newClimb: { name: 'Sample 6A', discipline: 'boulder', grade: '6A' }, style: 'flash' },
      { newClimb: { name: 'Sample 7C+', discipline: 'boulder', grade: '7C+' }, style: 'attempt', attempts: 5, notes: 'Project.' },
    ],
  },
  {
    date: '2026-12-03',
    location: gym,
    durationMinutes: 120,
    ascents: [
      { newClimb: { name: 'Blue circuit 12', discipline: 'boulder', grade: 'V5' }, style: 'flash' },
      { newClimb: { name: 'Black circuit 3', discipline: 'boulder', grade: 'V7' }, style: 'redpoint', attempts: 4 },
      { newClimb: { name: 'Black circuit 5', discipline: 'boulder', grade: 'V8' }, style: 'attempt', attempts: 6 },
    ],
  },
  {
    date: '2026-11-21',
    location: sector,
    durationMinutes: 360,
    ascents: [
      { newClimb: { name: 'Sample 7b route', discipline: 'sport', grade: '7b' }, style: 'onsight', rating: 4 },
      { newClimb: { name: 'Sample 7c route', discipline: 'sport', grade: '7c' }, style: 'redpoint', attempts: 4, suggestedGrade: '7c+' },
    ],
  },
];

for (const { location, ascents, ...session } of sessions) {
  const created = await post('/sessions', { ...session, timeZone, locationId: location.id });
  for (const ascent of ascents) await post(`/sessions/${created.id}/ascents`, ascent);
  console.log(`${session.date}  ${location.name}: ${ascents.length} climbs`);
}
console.log(`Done. Try ${API}/sessions or ${API}/days/2026-12-06`);
