// The ten lives: metadata for the hub + a lazy import for each life module.
// A life module lives in ./<id>/life.js and default-exports { id, async build(ctx) }.
// `match` is the trait profile (0..1) used for Life Match: hands-on work, people, focus, calm under pressure.

export const LIVES = [
  { id: 'firefighter', name: 'Firefighter', person: 'Marcus Reed', first: 'Marcus', role: 'Firefighter, Engine 7', age: 38, accent: '#b5482f', minutes: 12, page: '/lives/firefighter/',
    tagline: 'A 24-hour shift, a crew that feels like family, and a call that comes when it comes.',
    what: 'Check the rig, gear up fast, knock down a house fire, then make it home for golf with your daughter.',
    match: { hands: 0.8, people: 0.7, focus: 0.6, calm: 1.0 }, load: () => import('./firefighter/life.js') },
  { id: 'surgeon', name: 'Surgeon', person: 'Dr. Priya Nair', first: 'Priya', role: 'General surgeon', age: 41, accent: '#2a8a8f', minutes: 12, page: '/lives/surgeon/',
    tagline: 'Steady hands, a careful checklist, and a family waiting for good news.',
    what: 'Scrub in, run the safety time-out, operate with a camera and fine tools, and talk with the family afterward.',
    match: { hands: 0.9, people: 0.5, focus: 1.0, calm: 0.9 }, load: () => import('./surgeon/life.js') },
  { id: 'builder', name: 'Builder', person: 'Maya Torres', first: 'Maya', role: 'Lead carpenter', age: 34, accent: '#a8641f', minutes: 16, page: '/lives/builder/',
    tagline: 'From an empty lot to a framed house, one square corner at a time.',
    what: 'Stake the lot, pour the foundation, lay out studs, nail and raise a wall, and pass the framing inspection.',
    match: { hands: 1.0, people: 0.5, focus: 0.7, calm: 0.5 }, load: () => import('./builder/life.js') },
  { id: 'pilot', name: 'Pilot', person: 'Captain James Okafor', first: 'James', role: 'Airline captain', age: 45, accent: '#2f5f9a', minutes: 12, page: '/lives/pilot/',
    tagline: 'Checklists on the ground, calm decisions in the air, and a hotel far from home.',
    what: 'Walk around the jet, run the cockpit flows, take off, weigh a weather decision, and land in a gusty crosswind.',
    match: { hands: 0.6, people: 0.4, focus: 1.0, calm: 1.0 }, load: () => import('./pilot/life.js') },
  { id: 'chef', name: 'Chef', person: 'Elena Rossi', first: 'Elena', role: 'Chef and bistro owner', age: 36, accent: '#9a4458', minutes: 12, page: '/lives/chef/',
    tagline: 'Market at dawn, a hot line at night, and a restaurant with your name on the door.',
    what: 'Pick produce, set your station, practice knife cuts, cook to safe temperatures, and run a full Saturday service.',
    match: { hands: 0.9, people: 0.6, focus: 0.8, calm: 0.7 }, load: () => import('./chef/life.js') },
  { id: 'teacher', name: 'Teacher', person: 'Daniel Kim', first: 'Daniel', role: 'Third-grade teacher', age: 29, accent: '#357f4e', minutes: 12, page: '/lives/teacher/',
    tagline: 'Twenty-four kids, one classroom, and a guitar waiting at home.',
    what: 'Set up the room, learn names, teach fractions with tiles, notice who needs help, and host family night.',
    match: { hands: 0.3, people: 1.0, focus: 0.6, calm: 0.8 }, load: () => import('./teacher/life.js') },
  { id: 'vet', name: 'Veterinarian', person: 'Dr. Hannah Brooks', first: 'Hannah', role: 'Small-animal veterinarian', age: 33, accent: '#7a68a8', minutes: 12, page: '/lives/vet/',
    tagline: 'Patients who cannot tell you what hurts, and owners who need you to explain.',
    what: 'Examine a puppy, read an X-ray, prepare vaccines, clean teeth, and handle a walk-in emergency at closing time.',
    match: { hands: 0.7, people: 0.8, focus: 0.8, calm: 0.8 }, load: () => import('./vet/life.js') },
  { id: 'electrician', name: 'Electrician', person: 'Andre Williams', first: 'Andre', role: 'Journeyman electrician', age: 27, accent: '#9c7a12', minutes: 12, page: '/lives/electrician/',
    tagline: 'Test before you touch. Then make the lights come on.',
    what: 'Lock out and test a circuit, wire a receptacle, match breakers to wire, pull cable, and track down a dead circuit.',
    match: { hands: 1.0, people: 0.4, focus: 0.9, calm: 0.6 }, load: () => import('./electrician/life.js') },
  { id: 'astronaut', name: 'Astronaut', person: 'Commander Sofia Alvarez', first: 'Sofia', role: 'Space station commander', age: 44, accent: '#454b8c', minutes: 12, page: '/lives/astronaut/',
    tagline: 'Home is a station moving around the Earth, and every task has a checklist.',
    what: 'Exercise, tend an experiment, capture a cargo ship with the robotic arm, and go outside on a spacewalk.',
    match: { hands: 0.7, people: 0.6, focus: 1.0, calm: 1.0 }, load: () => import('./astronaut/life.js') },
  { id: 'rancher', name: 'Rancher', person: 'Jack Lawson', first: 'Jack', role: 'Cattle rancher', age: 52, accent: '#6b7a3a', minutes: 12, page: '/lives/rancher/',
    tagline: 'Up before the sun, out with the herd, and home to the porch.',
    what: 'Do the dawn chores, ride out to count the herd, mend a fence, move cattle with your dog, and face a spring storm.',
    match: { hands: 0.9, people: 0.3, focus: 0.6, calm: 0.8 }, load: () => import('./rancher/life.js') }
];

/** Small test life used by the engine QA tools (play/?life=_demo). Not shown in the hub. */
export const DEMO = { id: '_demo', name: 'Engine Demo', person: 'Sam Rivera', first: 'Sam', role: 'Workshop tester', age: 30, accent: '#2f6f8f', minutes: 4, page: '',
  tagline: 'A short test life that tries every part of the engine.', what: 'Every kind of beat and every kind of task, in a small workshop.',
  match: { hands: 0.7, people: 0.5, focus: 0.7, calm: 0.7 }, hidden: true, load: () => import('./_demo/life.js') };

/** Ids that may appear in ?life= and in the save file. */
export function lifeIds(includeDemo = false) { const ids = LIVES.map(l => l.id); if (includeDemo) ids.push(DEMO.id); return ids; }
/** Look up a life by id. Anything that is not exactly a known id returns null. */
export function getLife(id) {
  if (typeof id !== 'string') return null;
  if (id === DEMO.id) return DEMO;
  for (const l of LIVES) if (l.id === id) return l;
  return null;
}
/** Rank the ten lives against accumulated traits { hands, people, focus, calm }. Returns [{ life, score 0..1 }], best first; [] with no traits yet. */
export function lifeMatch(traits) {
  // Centered cosine (how the *shape* of what you showed matches each life), mapped to 0..1.
  const keys = ['hands', 'people', 'focus', 'calm'];
  const t = keys.map(k => Math.max(0, +(traits && traits[k]) || 0));
  if (Math.hypot(...t) < 1e-6) return [];
  const center = v => { const m = v.reduce((a, x) => a + x, 0) / v.length; return v.map(x => x - m); };
  const cos = (a, b) => { const la = Math.hypot(...a), lb = Math.hypot(...b); return la < 1e-9 || lb < 1e-9 ? 0 : a.reduce((s, x, i) => s + x * b[i], 0) / (la * lb); };
  const tc = center(t);
  return LIVES.map(life => {
    const m = keys.map(k => life.match[k]);
    const score = (cos(tc, center(m)) + 1) / 2;
    return { life, score: Math.max(0, Math.min(1, score)) };
  }).sort((a, b) => b.score - a.score);
}
