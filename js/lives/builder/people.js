// Builder life: the people (and the dog) in Maya's days. All fictional.
// Each person is built once during loading and moved between scenes by the scenes' onEnter (see `stage`).
import { crew } from './kit.js';

/** Build everyone. Returns { cast, people, dog, stage(list), update(dt, t) }. */
export async function buildPeople(ctx) {
  const P = ctx.people, A = ctx.kit && ctx.kit.animals;
  const mk = (name, o) => {
    const p = P.createPerson({ name, ...o });
    p.group.name = 'person-' + name;
    return p;
  };
  const specs = {
    sam: ['Sam', { seed: 4411, sex: 'm', age: 35, build: 'average', skin: 3, eyes: 'hazel', hair: { style: 'short-curls', color: 'dark-brown' }, facialHair: 'stubble', outfit: { preset: 'casual-shirt-chinos', colors: { top: '#5b7a99', bottom: '#4a4540' } }, expression: 'smile' }, 'idle'],
    earl: ['Earl', { seed: 812, sex: 'm', age: 58, build: 'sturdy', skin: 2, eyes: 'blue', hair: { style: 'balding', color: 'salt-pepper' }, facialHair: 'mustache', outfit: { preset: 'construction', colors: { top: '#6b5a44' }, extras: ['no-tool-belt'] } }, 'idle'],
    rosa: ['Rosa', { seed: 3020, sex: 'f', age: 46, build: 'sturdy', skin: 4, eyes: 'dark-brown', hair: { style: 'ponytail', color: 'black' }, outfit: { preset: 'construction', colors: { top: '#3f5a6e' }, extras: ['gloves', 'no-tool-belt', 'safety-glasses'] } }, 'idle'],
    dee: ['Dee', { seed: 5150, sex: 'f', age: 41, build: 'average', skin: 6, eyes: 'brown', hair: { style: 'braids', color: 'black' }, outfit: { preset: 'construction', colors: { top: '#7a3f34' }, extras: ['safety-glasses'] } }, 'idle'],
    tommy: ['Tommy', { seed: 2024, sex: 'm', age: 20, build: 'slim', skin: 4, eyes: 'dark-brown', hair: { style: 'short', color: 'black' }, outfit: { preset: 'construction', colors: { top: '#41604a' }, extras: ['safety-glasses'] } }, 'idle'],
    ruth: ['Ruth', { seed: 7777, sex: 'f', age: 62, build: 'slim', skin: 1, eyes: 'gray', hair: { style: 'bob', color: 'gray' }, glasses: true, outfit: 'inspector' }, 'idle'],
    andre: ['Andre', { seed: 1199, sex: 'm', age: 27, build: 'average', skin: 7, eyes: 'dark-brown', hair: { style: 'buzz', color: 'black' }, facialHair: 'goatee', outfit: 'electrician' }, 'idle'],
  };
  const extras = {
    jo: ['Jo', { seed: 61, sex: 'f', age: 33, skin: 5, hair: { style: 'ponytail-high', color: 'brown' }, outfit: { preset: 'athletic', colors: { top: '#b2432f', bottom: '#2b2f36' } }, detail: 'extra' }],
    luis: ['Luis', { seed: 62, sex: 'm', age: 38, skin: 4, hair: { style: 'crew', color: 'black' }, facialHair: 'beard', outfit: { preset: 'athletic', colors: { top: '#b2432f', bottom: '#2b2f36' } }, detail: 'extra' }],
    pat: ['Pat', { seed: 63, sex: 'm', age: 52, skin: 2, hair: { style: 'side-part', color: 'gray' }, outfit: { preset: 'athletic', colors: { top: '#2f5a8a', bottom: '#2b2f36' } }, detail: 'extra' }],
    kim: ['Kim', { seed: 64, sex: 'f', age: 36, skin: 3, hair: { style: 'shoulder', color: 'auburn' }, outfit: { preset: 'casual-tee-jeans', colors: { top: '#c9a24a' } }, detail: 'extra' }],
    ben: ['Ben', { seed: 65, sex: 'm', age: 39, skin: 6, hair: { style: 'afro-short', color: 'black' }, outfit: { preset: 'casual-shirt-chinos', colors: { top: '#5d7f62' } }, detail: 'extra' }],
  };
  // the same crew after work: same faces, street clothes (no hard hats at a fire pit or a ball game)
  const offDuty = {
    dee: { outfit: { preset: 'casual-tee-jeans', colors: { top: '#7a3f34' } } },
    tommy: { outfit: { preset: 'casual-tee-jeans', colors: { top: '#41604a' } } },
    earl: { outfit: { preset: 'casual-shirt-chinos', colors: { top: '#6b5a44' } } },
  };
  const people = {}, cast = {}, off = {};
  let i = 0; const n = Object.keys(specs).length + Object.keys(extras).length + Object.keys(offDuty).length + 1;
  for (const [id, [name, o, base]] of Object.entries(specs)) { people[id] = mk(name, o); cast[id] = crew(people[id], { base }); ctx.progress && ctx.progress(0.3 + 0.35 * (++i / n)); await ctx.tick(); }
  for (const [id, o] of Object.entries(offDuty)) { const [name, base] = specs[id]; off[id] = mk(name, { ...base, ...o, extras: undefined }); ctx.progress && ctx.progress(0.3 + 0.35 * (++i / n)); await ctx.tick(); }
  for (const [id, [name, o]] of Object.entries(extras)) { people[id] = mk(name, o); cast[id] = crew(people[id]); ctx.progress && ctx.progress(0.3 + 0.35 * (++i / n)); await ctx.tick(); }
  let dog = null;
  if (A && A.dog) {
    dog = A.dog({ breed: 'lab', coat: 'yellow', seed: 9, collar: true, collarColor: 'blue' });
    dog.group.name = 'biscuit';
    cast.biscuit = { lookAt(v) { try { dog.lookAt(v); } catch { /* optional */ } }, play() {}, talk() {} };
  }
  const all = [...Object.values(people), ...Object.values(off)];
  const active = new Set();
  return {
    people, cast, dog,
    /**
     * Put people where a scene wants them. list: [[id, parent, x, z, ry, clip?, y?, expression?]].
     * An id like 'dee~off' stages that person's off-duty version (the cast entry follows it).
     * Anyone not listed leaves their old parent (so nobody is in two scenes).
     */
    stage(list) {
      active.clear();
      for (const p of all) if (p.group.parent) p.group.parent.remove(p.group);
      if (dog && dog.group.parent) dog.group.parent.remove(dog.group);
      for (const [id, parent, x, z, ry, clip, y, expr] of list) {
        if (id === 'biscuit') { if (!dog) continue; parent.add(dog.group); dog.group.position.set(x, y || 0, z); dog.group.rotation.set(0, ry || 0, 0); try { dog.play(clip || 'idle'); } catch { /* clip missing */ } active.add(dog); continue; }
        const [pid, variant] = id.split('~');
        const p = variant === 'off' && off[pid] ? off[pid] : people[pid]; if (!p) continue;
        const a = cast[pid]; a.person = p; a.place(parent, x, z, ry || 0, y || 0);
        a.base = clip || 'idle';
        try { p.play(a.base, { fade: 0 }); p.lookAt(null); if (expr) p.setExpression(expr); } catch { /* optional */ }
        active.add(p);
      }
    },
    update(dt, t) { for (const p of active) p.update(dt, t); },
    active,
  };
}
