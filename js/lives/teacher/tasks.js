// Hands-on moments of the teacher life. Built objects live in the scenes; these functions return Task objects.
import * as THREE from '../../three.js';
import * as P from '../../kit/props.js';
import { PI, V, box, cyl, sph, lam, pho, dyn, compact, at } from './common.js';
import { LESSON_STEPS } from './scene-home.js';

/** Things on the supply cart for the morning setup (dynamic: they get carried). Call once at build. */
export function buildSetupItems(C) {
  const [cx, cy, cz, cr] = C.spots.cart;
  const items = {};
  // tub of fraction tiles: blue bin with colored bars showing over the rim
  const tub = dyn('tub', box(0.34, 0.13, 0.24, pho(0x2f6db0, 30, 0x222222), 0, 0.065, 0));
  [0xc4453b, 0xe08a35, 0xe3c241, 0x5f9a55, 0x4a7fb5].forEach((c, i) => tub.add(box(0.28, 0.02, 0.035, lam(c), 0, 0.135, -0.08 + i * 0.04)));
  items.tub = compact(tub);
  const ballGrp = dyn('greetball', sph(0.085, pho(0x6a4fb0, 20, 0x222222), 0, 0.085, 0, 16, 12));
  items.ball = compact(ballGrp);
  const cb = P.clipboard(); cb.userData.dynamic = true; items.clip = dyn('clipboard', cb);
  const ps = P.paperStack({ seed: 7 }); ps.userData.dynamic = true; items.sheets = dyn('sheets', ps);
  const off = [[-0.22, -0.1], [0.2, -0.1], [-0.2, 0.12], [0.2, 0.12]];
  ['tub', 'ball', 'clip', 'sheets'].forEach((k, i) => {
    const o = items[k], [dx, dz] = off[i];
    at(o, cx + dx * Math.cos(cr) + dz * Math.sin(cr), cy, cz - dx * Math.sin(cr) + dz * Math.cos(cr), cr + (i % 2 ? 0.1 : -0.1));
    C.group.add(o);
  });
  // where they go: invisible pick boxes (the label names the place)
  const pick = (name, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); const g = dyn(name, m); g.position.set(x, y + h / 2, z); C.group.add(g); return g; };
  const slots = {
    rugA: pick('slot-rug-a', 0.6, 0.25, 0.6, -1.15, 0, -2.85), rugB: pick('slot-rug-b', 0.6, 0.25, 0.6, -1.05, 0, -2.05),
    deskA: pick('slot-desk-a', 0.4, 0.12, 0.35, 3.0, 0.74, -2.38), deskB: pick('slot-desk-b', 0.4, 0.12, 0.35, 3.55, 0.74, -2.62),
  };
  const home = {};
  for (const k of Object.keys(items)) home[k] = { p: items[k].position.clone(), r: items[k].rotation.y };
  const reset = () => { for (const k of Object.keys(items)) { items[k].position.copy(home[k].p); items[k].rotation.y = home[k].r; items[k].visible = true; } };
  return { items, slots, reset };
}

export function makeTasks(ctx, B) {
  const T = ctx.tasks, R = B.R, C = B.refs.classroom, CN = B.refs.classroomN;
  const S = B.setup;
  const tired = () => ctx.state && ctx.state.meters.energy <= 3;

  // ---------------------------------------------------------------- morning setup (place)
  const setup = () => {
    S.reset();
    const land = (it, sl, obj) => { const p = obj.position; it.object.position.set(p.x, p.y - obj.children[0].geometry.parameters.height / 2, p.z); it.object.rotation.y = it.object === S.items.clip ? 0.25 : -0.2; };
    return T.place({
      title: 'Set up Room 12', intro: 'Twenty minutes until the bell. The cart has what this morning needs. Pick each thing up, then select where it goes.',
      traits: { hands: 0.3, focus: 0.3 },
      items: [
        { object: S.items.tub, label: 'Fraction tiles', slot: 'rug', why: 'The tiles get used on the rug during math, so they go where the lesson happens.' },
        { object: S.items.ball, label: 'Greeting ball', slot: 'rug', why: 'The ball is for morning meeting on the rug: kids toss it as they greet each other.' },
        { object: S.items.clip, label: 'Attendance clipboard', slot: 'desk', why: 'Attendance stays at your desk so it is in reach first thing.' },
        { object: S.items.sheets, label: 'Practice sheets', slot: 'desk', why: 'The practice sheets wait at your desk until after the lesson.' },
      ],
      slots: [
        { id: 'rug', object: S.slots.rugA, label: 'Rug, by the easel' }, { id: 'rug', object: S.slots.rugB, label: 'Rug, by the circle' },
        { id: 'desk', object: S.slots.deskA, label: 'Your desk' }, { id: 'desk', object: S.slots.deskB, label: 'Your desk' },
      ],
      snap: land,
      prompt: 'Rug things to the rug, desk things to your desk.',
    });
  };

  // ---------------------------------------------------------------- learn names (custom: who is who?)
  const NAMES = [
    { key: 'theo', ask: 'Theo said good morning in a whisper. He has glasses and a green hoodie.', ok: 'Theo. Glasses, green hoodie, and a very quiet good morning.' },
    { key: 'amara', ask: 'Amara greeted the circle in two languages. She has braids and a yellow shirt.', ok: 'Amara. Braids, yellow shirt, two languages.' },
    { key: 'zoe', ask: 'Zoe Reed told everyone her dad is a firefighter. She has red pigtails and a pink shirt.', ok: 'Zoe Reed. Red pigtails, pink shirt, firefighter dad.' },
    { key: 'jamal', ask: 'Jamal greeted Sofia with a fist bump. He wears a red hoodie and has short, curly hair.', ok: 'Jamal. Red hoodie, fist bumps.' },
  ];
  const who = { kai: 'That is Kai. Orange hoodie, no glasses.', ethan: 'That is Ethan, in gray.', lily: 'That is Lily: blond ponytail, purple shirt.', mateo: 'That is Mateo, in the navy shirt.',
    sofia: 'That is Sofia: long dark hair, teal shirt.', owen: 'That is Owen: red hair, but short, and a blue shirt.', grace: 'That is Grace, in pink with long wavy hair.', hana: 'That is Hana, with bangs.',
    nia: 'That is Nia, in orange.', leo: 'That is Leo, in olive green.', diego: 'That is Diego, in maroon.', ruby: 'That is Ruby, with a bun.', theo: 'That is Theo: glasses and a green hoodie.',
    amara: 'That is Amara: braids and yellow.', zoe: 'That is Zoe: red pigtails, pink shirt.', jamal: 'That is Jamal: red hoodie.' };
  const names = () => T.custom({
    title: 'Learn their names', intro: 'Day nine, and you still mix up a few names. Listen to each greeting, then select the kid it describes.',
    traits: { people: 0.4, focus: 0.2 },
    start(api, done) {
      const kids = B.rugOrder.map(k => R.people[k]).filter(e => e && e.scene === 'classroom');
      this.k = 0; this.wrong = 0; this.tags = [];
      const box3 = new THREE.Box3(V(-0.3, 0, -0.3), V(0.3, 0.78, 0.3));
      this.h = kids.map(e => api.interact.add(e.p.group, { label: '', box: box3, highlight: false, onSelect: () => this.pick(e.key) }));
      this.show = () => api.ui.prompt(NAMES[this.k].ask + `  (${this.k} of ${NAMES.length})`);
      this.pick = key => {
        if (this.k >= NAMES.length) return;
        const want = NAMES[this.k];
        if (key === want.key) {
          api.audio.ui('select'); this.tags.push(api.ui.label(R.people[key].p.group, R.people[key].p.name.split(' ')[0]));
          const e = R.people[key]; e.p.setExpression('smile');
          this.k++; api.ui.progress(this.k / NAMES.length);
          if (this.k >= NAMES.length) { done({ score: Math.max(0.2, 1 - this.wrong * 0.18), notes: [this.wrong ? `${this.wrong} mix-up${this.wrong > 1 ? 's' : ''}` : 'Every name right'] }); return; }
          api.ui.toast(want.ok, 3); this.show();
        } else {
          this.wrong++; api.audio.softError();
          api.ui.toast((who[key] || 'Not quite.') + ' Look again.', 4);
        }
      };
      this.show(); api.ui.progress(0);
    },
    autoplay(skill, done) { this.wrong = Math.round((1 - skill) * 3); while (this.k < NAMES.length) this.pick(NAMES[this.k].key); },
    dispose() { for (const t of this.tags || []) t.remove(); },
  });

  // ---------------------------------------------------------------- fraction wall (place)
  const fracWall = (E, { only = null, titleText, intro } = {}) => {
    E.loose[3].forEach((t, k) => { t.position.set(0.24, [1.31, 1.17, 1.03, 0.89][k], 0.02); t.visible = true; });
    E.loose[4].forEach((t, k) => { t.position.set(0.56, [1.31, 1.17, 1.03, 0.89][k], 0.02); t.visible = true; });
    for (const n of [3, 4]) E.slots[n].forEach(s => { s.visible = true; });
    const items = [], slots = [];
    for (const n of only || [3, 4]) {
      E.loose[n].forEach((t, k) => items.push({ object: t, label: n === 3 ? 'One third' : 'One fourth', slot: 'r' + n,
        why: n === 3 ? 'Thirds go in the row where three equal parts make one whole.' : 'Fourths go in the row where four equal parts make one whole.' }));
      E.slots[n].forEach(s => slots.push({ id: 'r' + n, object: s, label: n === 3 ? 'Thirds row' : 'Fourths row' }));
    }
    return T.place({
      title: titleText || 'Build the fraction wall', intro: intro || 'The whole and the halves are up. Now build the thirds row and the fourths row so every row is as long as the whole.',
      traits: { focus: 0.3, hands: 0.2 }, items, slots,
      snap: (it, sl, obj) => { it.object.position.set(obj.position.x, obj.position.y, 0.02); obj.visible = false; },
      prompt: 'Select a tile, then the row where it belongs.',
    });
  };
  const fractions = () => fracWall(C.easel);
  const familyTiles = () => fracWall(CN.easel, { only: [4], titleText: 'Fourths with families', intro: 'Families come up to try it. Build the fourths row, and everyone can see that two fourths cover the same space as one half.' });

  // ---------------------------------------------------------------- who needs you (find)
  const helpers = () => {
    const tgt = k => B.proxy(k);
    return T.find({
      title: 'Who needs you?', intro: 'Independent practice. Walk the room with your eyes first. One kid is stuck, and one is already done. Find both.',
      traits: { people: 0.3, focus: 0.3 },
      targets: [
        { object: tgt('mateo'), label: 'Mateo: stuck', why: 'Mateo has not written anything yet. His pencil is down and he keeps looking at his neighbor.' },
        { object: tgt('lily'), label: 'Lily: done early', why: 'Lily flipped her sheet over and wrote on the back.' },
      ],
      decoys: ['theo', 'amara', 'zoe', 'jamal', 'sofia', 'kai', 'ethan', 'hana'].map(k => ({ object: tgt(k), label: '', why: ({
        theo: 'Theo is working. He is quiet, but his pencil is moving.', amara: 'Amara is working, counting tiles on her fingers.', zoe: 'Zoe is coloring in her fourths. She is on track.',
        jamal: 'Jamal is working. He keeps erasing, but he is getting there.', sofia: 'Sofia is busy shading her thirds.', kai: 'Kai is writing. He is fine for now.',
        ethan: 'Ethan is working through problem two.', hana: 'Hana is checking her answers. She is fine.' })[k] })),
      count: 2, time: 40, prompt: 'Find the kid who is stuck and the kid who is done early.',
    });
  };

  // ---------------------------------------------------------------- band practice (timing)
  const band = () => {
    const G = B.refs.garage; G.heldWrap.visible = true;
    return T.timing({
      title: 'Practice with the band', intro: 'Rae counts it in. Hit each chord change right on the downbeat of "Porch Light".',
      traits: { hands: 0.3 }, beats: 6, period: 1.7, window: 0.42, action: 'Strum',
      cue: ph => { G.heldWrap.rotation.z = Math.sin(ph * PI) * 0.03; },
      onHit: () => { G.kit.crash.userData.amp = 0.12; G.kit.ride.userData.amp = 0.06; },
      prompt: 'Press Strum when the marker reaches the bright zone.',
    });
  };

  // ---------------------------------------------------------------- lesson plan on the couch (sequence)
  const plan = () => {
    const H = B.refs.homeN;
    const why = ['Every lesson opens with a hook that gets kids curious.', 'After the hook, tell them what they will learn.', 'Next comes the new idea and its words.',
      'Show it yourself before they try: I do.', 'Then you try it together: we do.', 'Check that they understand before they work alone.', 'Only then do they practice alone: you do.', 'Closure comes last: wrap it up.'];
    return T.sequence({
      title: 'Plan the family-night lesson', intro: 'Papers are graded. Last thing: lay out tomorrow\'s mini-lesson in the order of Madeline Hunter\'s lesson design. Select the cards from first to last.',
      traits: { focus: 0.4 },
      steps: LESSON_STEPS.map((s, i) => ({ object: H.cards[i], label: s[0], why: why[i] })),
      showNext: false, prompt: 'Select the lesson cards in order, first to last.',
    });
  };

  // ---------------------------------------------------------------- family night: three ways to present
  const kidsLead = () => {
    const readers = ['zoe', 'theo', 'amara', 'jamal'];
    return T.timing({
      title: 'Let the kids lead', intro: 'Four readers, one page each. Cue each reader the moment the one before finishes, so the room stays with them.',
      traits: { people: 0.4 }, beats: 4, period: 2.2, window: 0.5, action: 'Cue',
      onHit: i => { const e = R.people[readers[i]]; if (e) { e.p.play('wave'); e.p.setExpression('smile'); } },
      prompt: 'Press Cue when the marker reaches the bright zone.',
    });
  };
  const youPresent = () => {
    const c = CN.spots.talk;
    return T.sequence({
      title: 'Present the project', intro: 'Your talking points are on the stand. Give them in the order a good lesson runs.',
      traits: { focus: 0.3, people: 0.2 },
      steps: [
        { object: c[0], label: 'Hook: a question for families', why: 'Open with a hook that gets the room curious.' },
        { object: c[1], label: 'Goal: what we learned', why: 'Say what the project was for before you show it.' },
        { object: c[2], label: 'Show: three kids\' pages', why: 'Show the work once everyone knows what to look for.' },
        { object: c[3], label: 'Wrap up: thank you!', why: 'Thank-yous close the talk.' },
      ],
      shuffle: tired(), showNext: !tired(), prompt: 'Select your talking points in order.',
    });
  };

  // ---------------------------------------------------------------- family night: find the families (find)
  const families = () => T.find({
    title: 'Find the families', intro: 'Three people you promised to talk to tonight. Find each one in the room.',
    traits: { people: 0.4 },
    targets: [
      { object: B.proxy('dana'), label: 'Dana Reed, Zoe\'s mom', why: 'Zoe\'s mom has the same red hair as Zoe.' },
      { object: B.proxy('grandpa'), label: 'Mr. Ortiz, Mateo\'s grandpa', why: 'Gray hair, a mustache, and Mateo right beside him.' },
      { object: B.proxy('lilyDad'), label: 'Mr. Becker, Lily\'s dad', why: 'Glasses, a blue shirt, and Lily showing him her page.' },
    ],
    decoys: [
      { object: B.proxy('amaraDad'), why: 'That is Amara\'s dad. He is happy at the snack table.' },
      { object: B.proxy('theoMom'), why: 'That is Theo\'s mom. Theo is giving her the tour.' },
      { object: B.proxy('jamalMom'), why: 'That is Jamal\'s mom. You talked last week.' },
      { object: B.proxy('sofiaMom'), why: 'That is Sofia\'s mom, reading every poster.' },
    ],
    count: 3, time: 45, prompt: 'Zoe\'s mom (red hair), Mateo\'s grandpa (gray mustache), Lily\'s dad (glasses, blue shirt).',
  });

  return { setup, names, fractions, familyTiles, helpers, band, plan, kidsLead, youPresent, families };
}
