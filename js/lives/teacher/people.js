// Everyone in Daniel Kim's two days. All fictional. Built once at load; moved between scenes by the stager.
// Kids are 8 and 9 years old (third grade). 'hero' detail for anyone who comes within about 2.5 m, 'extra' for the rest.
const kid = (seed, name, sex, age, skin, hair, color, o = {}) => ({ seed, name, sex, age, skin, hair: { style: hair[0], color: hair[1] },
  outfit: o.outfit || { preset: 'school-kid', colors: { top: color }, extras: ['no-backpack'] }, detail: o.hero ? 'hero' : 'extra', glasses: !!o.glasses, expression: o.expr || 'smile', build: 'average' });

/** The class. `detail` text is what the narration uses to tell kids apart. */
export const KIDS = {
  zoe: kid(12, 'Zoe Reed', 'f', 9, 3, ['pigtails', 'auburn'], '#d9667a', { hero: true }),
  theo: kid(201, 'Theo', 'm', 8, 2, ['child-mop', 'blonde'], '#4f8a55', { hero: true, glasses: true, outfit: { preset: 'casual-hoodie', colors: { top: '#4f8a55' } } }),
  amara: kid(202, 'Amara', 'f', 9, 7, ['braids', 'black'], '#e0b93c', { hero: true }),
  mateo: kid(203, 'Mateo', 'm', 8, 4, ['child-short', 'black'], '#2f4a6e', { hero: true, expr: 'concern' }),
  lily: kid(204, 'Lily', 'f', 8, 1, ['ponytail', 'blonde'], '#7a5a94', { hero: true }),
  jamal: kid(205, 'Jamal', 'm', 9, 6, ['afro-short', 'black'], '#b2402f', { hero: true, outfit: { preset: 'casual-hoodie', colors: { top: '#b2402f' } } }),
  sofia: kid(206, 'Sofia', 'f', 9, 4, ['long-straight', 'dark-brown'], '#3f8a86', { hero: true }),
  ethan: kid(207, 'Ethan', 'm', 8, 2, ['crew', 'brown'], '#8a8d90'),
  hana: kid(208, 'Hana', 'f', 8, 3, ['bob-bangs', 'black'], '#d98a6a'),
  owen: kid(209, 'Owen', 'm', 9, 1, ['short', 'red'], '#3d6aa1'),
  nia: kid(210, 'Nia', 'f', 8, 8, ['ponytail-high', 'black'], '#e08a35'),
  leo: kid(211, 'Leo', 'm', 8, 5, ['buzz', 'black'], '#5f7f4a'),
  grace: kid(212, 'Grace', 'f', 9, 2, ['long-wavy', 'light-brown'], '#c97a9a'),
  diego: kid(213, 'Diego', 'm', 9, 4, ['child-short', 'dark-brown'], '#7a3a3a'),
  ruby: kid(214, 'Ruby', 'f', 8, 6, ['bun', 'dark-brown'], '#9a86c0'),
  kai: kid(215, 'Kai', 'm', 8, 3, ['child-mop', 'black'], '#c46a2a', { outfit: { preset: 'casual-hoodie', colors: { top: '#c46a2a' } } }),
};

/** Adults. */
export const ADULTS = {
  jordan: { seed: 301, name: 'Jordan', sex: 'm', age: 30, skin: 5, eyes: 'brown', hair: { style: 'short-curls', color: 'dark-brown' }, facialHair: 'beard', build: 'average', outfit: { preset: 'casual-tee-jeans', colors: { top: '#6a7a5a' } }, expression: 'smile' },
  haddad: { seed: 302, name: 'Lorraine Haddad', sex: 'f', age: 61, skin: 3, eyes: 'hazel', hair: { style: 'bob', color: 'gray' }, glasses: true, build: 'average', outfit: { preset: 'teacher', colors: { top: '#e9e2d4' }, extras: ['cardigan'] }, expression: 'smile' },
  rae: { seed: 303, name: 'Rae', sex: 'f', age: 28, skin: 6, eyes: 'dark-brown', hair: { style: 'top-knot', color: 'black' }, build: 'slim', outfit: { preset: 'casual-tee-jeans', colors: { top: '#2b2f36' } }, expression: 'smile' },
  marco: { seed: 304, name: 'Marco', sex: 'm', age: 31, skin: 4, eyes: 'brown', hair: { style: 'side-part', color: 'black' }, facialHair: 'stubble', build: 'average', outfit: { preset: 'casual-shirt-chinos', colors: { top: '#7a3f34' } } },
  // family night
  dana: { seed: 11, name: 'Dana Reed', sex: 'f', age: 37, skin: 3, hair: { style: 'ponytail', color: 'auburn' }, outfit: { preset: 'casual-shirt-chinos', colors: { top: '#5f7f9c' } }, expression: 'smile' },
  grandpa: { seed: 401, name: 'Mr. Ortiz', sex: 'm', age: 67, skin: 4, hair: { style: 'side-part', color: 'gray' }, facialHair: 'mustache', build: 'average', outfit: { preset: 'sweater-slacks', colors: { top: '#6b5a44' } }, expression: 'concern' },
  lilyDad: { seed: 402, name: 'Mr. Becker', sex: 'm', age: 41, skin: 1, hair: { style: 'crew', color: 'light-brown' }, glasses: true, outfit: { preset: 'casual-shirt-chinos', colors: { top: '#4a6f9c' } }, detail: 'extra' },
  theoMom: { seed: 403, name: "Theo's mom", sex: 'f', age: 38, skin: 2, hair: { style: 'shoulder', color: 'blonde' }, outfit: { preset: 'casual-hoodie', colors: { top: '#8a5a6a' } }, detail: 'extra' },
  amaraDad: { seed: 404, name: "Amara's dad", sex: 'm', age: 42, skin: 7, hair: { style: 'buzz', color: 'black' }, facialHair: 'beard', outfit: { preset: 'business-casual', colors: { top: '#d8d4ca' } }, detail: 'extra' },
  jamalMom: { seed: 405, name: "Jamal's mom", sex: 'f', age: 36, skin: 6, hair: { style: 'long-curls', color: 'black' }, outfit: { preset: 'casual-dress', colors: { top: '#3d6a5a' } }, detail: 'extra' },
  sofiaMom: { seed: 406, name: "Sofia's mom", sex: 'f', age: 40, skin: 4, hair: { style: 'bun', color: 'dark-brown' }, outfit: { preset: 'sweater-slacks', colors: { top: '#a0523a' } }, detail: 'extra' },
  // late gig crowd
  fan1: { seed: 501, sex: 'f', age: 26, skin: 2, hair: { style: 'long-straight', color: 'brown' }, outfit: { preset: 'casual-tee-jeans', colors: { top: '#3a4a6a' } }, detail: 'extra' },
  fan2: { seed: 502, sex: 'm', age: 33, skin: 7, hair: { style: 'afro-short', color: 'black' }, outfit: { preset: 'casual-hoodie', colors: { top: '#5a5a5a' } }, detail: 'extra' },
  fan3: { seed: 503, sex: 'f', age: 45, skin: 5, hair: { style: 'bob', color: 'black' }, outfit: { preset: 'sweater-slacks', colors: { top: '#7a6a3a' } }, detail: 'extra' },
  fan4: { seed: 504, sex: 'm', age: 24, skin: 3, hair: { style: 'crew', color: 'black' }, outfit: { preset: 'casual-tee-jeans', colors: { top: '#8a3a3a' } }, detail: 'extra' },
};

/** Build everyone into the registry (awaits ctx.tick between people so loading stays responsive). */
export async function buildPeople(ctx, R, { from = 0.35, to = 0.9 } = {}) {
  const all = [...Object.entries(KIDS), ...Object.entries(ADULTS)];
  let i = 0;
  for (const [key, spec] of all) {
    const e = R.add(key, spec);
    e.expr0 = spec.expression || 'neutral';
    i++;
    if (ctx.progress) ctx.progress(from + (to - from) * i / all.length);
    if (ctx.tick) await ctx.tick();
  }
}
