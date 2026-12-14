// Electrician life: the hands-on tasks. Each one works with select only (point or gaze, then select), explains a
// wrong move in one sentence, scores honestly, and has an autoplay for QA. Tired players get the engine's wobblier
// pointer (api.steady) on hold / trace / timing, and a little extra wander on the Day 2 box.
import * as THREE from '../../three.js';
import { X as GX } from './scene-garage.js';

const CAVEAT = 'Simplified for learning. Real work requires certified training and supervision.';
const intro = t => `${t}\n\n${CAVEAT}`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function makeTasks(refs, getState) {
  const T = {};
  const mt = (k, d = 5) => { const s = getState(); const m = s && s.meters; return m && Number.isFinite(m[k]) ? m[k] : d; };
  const fl = k => { const s = getState(); return !!(s && s.flags && s.flags[k]); };

  // ---------------------------------------------------------------- 1. pack the job bag at the van (find)
  T.van = c => {
    const S = refs.street, it = S.items;
    return c.tasks.find({
      title: 'Pack the job bag',
      intro: 'Gene Porter\'s garage outlets are dead. Pick the four things this service call needs off the van shelves. Leave what belongs to other jobs.',
      targets: [
        { object: it.tester, label: 'Voltage tester', why: 'To prove a circuit is dead before anyone touches it.' },
        { object: it.meter, label: 'Multimeter', why: 'For tracking down where the circuit is broken.' },
        { object: it.lockout, label: 'Lockout kit', why: 'Your own lock and tag keep the breaker off while you work.' },
        { object: it.recept, label: 'Spare receptacle', why: 'In case the old outlet is the problem.' },
      ],
      decoys: [
        { object: it.bender, label: 'Conduit bender', why: 'A bender shapes metal conduit. This is a repair in a finished garage, with no conduit to bend.' },
        { object: it.spool, label: 'Spool of cable', why: 'A full spool is for new runs. This call is a repair, not a new circuit.' },
      ],
      count: 4, time: 40,
      prompt: 'Select what goes in the job bag.',
      traits: { focus: 1 },
    });
  };

  // ---------------------------------------------------------------- 2. lock out and test for dead (sequence)
  T.loto = c => {
    const G = refs.garage, t = G.tasks;
    return c.tasks.sequence({
      title: 'Lock out, then test for dead',
      intro: intro('Before anyone touches the dead outlet, make the circuit safe, in order: find the circuit on the directory, switch off its breaker, lock and tag it, check your tester on an outlet you know is live, test the outlet you will work on, then check the tester again.'),
      steps: [
        { object: G.dirPick, label: 'Panel directory', why: 'First, identify the circuit. The directory says which breaker feeds the garage wall.' },
        { object: G.breakerPick, label: 'GARAGE WALL breaker', why: 'Switch off the right breaker before anything else.' },
        { object: G.pouch, label: 'Lock and tag', why: 'Lock and tag the breaker so nobody can switch it back on while you work.' },
        { object: G.livePickA, label: 'Freezer outlet (known live)', why: 'Check the tester on an outlet you know is live first. A tester that stays dark might just be broken.' },
        { object: G.g1Pick, label: 'Dead garage outlet', why: 'Now test the outlet you will work on. No light means no voltage there.' },
        { object: G.livePickB, label: 'Freezer outlet, check again', why: 'Check the tester on the live outlet one more time. That proves it still worked when it read dead.' },
      ],
      onStep(i) {
        if (i === 1) t.setBreaker(false);
        if (i === 2) t.setLock(true);
        if (i === 3) t.testAt(GX.live, true);
        if (i === 4) t.testAt(GX.g1, false);
        if (i === 5) t.testAt(GX.live, true);
      },
      prompt: 'Make the circuit safe, step by step. Select each step in order.',
      traits: { focus: 1, calm: 1 },
    });
  };

  // ---------------------------------------------------------------- 3. find the fault with the meter (find)
  T.trouble = c => {
    const G = refs.garage;
    return c.tasks.find({
      title: 'Find the loose connection',
      intro: 'The circuit is locked out and tested dead. Both garage outlets are pulled from their boxes. Your meter says the white neutral path is open somewhere here. Look closely and select what is wrong.',
      targets: [
        { object: G.g1.loosePick, label: 'Loose neutral', why: 'The neutral slipped out of its push-in hole. With the return path open, this outlet and the next one go dead.' },
        { object: G.g1.heatPick, label: 'Heat-darkened outlet', why: 'Brown marks mean heat from a poor connection. This outlet gets replaced.' },
      ],
      decoys: [
        { object: G.g2.goodPick, label: 'Second outlet', why: 'This one is fine. It is farther down the circuit, so it lost power because of the break before it.' },
        { object: G.g1.boxPick, label: 'Box splices', why: 'The connections in the back of this box are tight and clean.' },
        { object: G.g2.boxPick, label: 'Box splices', why: 'Tight and clean. Nothing wrong back there.' },
      ],
      count: 2, time: 35,
      prompt: 'Find what is wrong at the outlet.',
      traits: { focus: 1, hands: 0.5 },
    });
  };

  // ---------------------------------------------------------------- 4. wire the new receptacle (place, order enforced)
  T.wire = c => {
    const G = refs.garage, W = G.wiring;
    const order = ['ground', 'neutral', 'hot'];
    const firstWhy = {
      neutral: 'Ground goes on first. It is the safety path, so it is connected first and removed last.',
      hot: 'Hot goes on last, after the ground and the neutral.',
    };
    const task = c.tasks.place({
      title: 'Wire the new receptacle',
      intro: intro('Connect the three wires to the new outlet: bare copper ground to the green screw, white neutral to a silver screw, black hot to a brass screw. Ground goes first and hot goes last. Select a wire, then its screw.'),
      items: [
        { key: 'ground', object: W.ends.ground, label: 'Bare copper ground', slot: 'green', why: 'The bare copper ground goes to the green screw.' },
        { key: 'neutral', object: W.ends.neutral, label: 'White neutral', slot: 'silver', why: 'White is the neutral. It goes on a silver screw.' },
        { key: 'hot', object: W.ends.hot, label: 'Black hot', slot: 'brass', why: 'Black is the hot. It goes on a brass screw.' },
      ],
      slots: [
        { id: 'brass', object: W.slots.brass, label: 'Brass screw', radius: 0.022 },
        { id: 'silver', object: W.slots.silver, label: 'Silver screw', radius: 0.022 },
        { id: 'green', object: W.slots.green, label: 'Green screw', radius: 0.018 },
      ],
      snap(item) { W.connect(item.key); },
      prompt: 'Select a wire to pick it up.',
      traits: { hands: 1, focus: 1 },
    });
    const s0 = task.start;
    task.start = function (api, done) {
      s0.call(this, api, done);
      const orig = this.pickItem;
      if (!orig) return;
      this.pickItem = i => {
        if (this.finished || this.done[i] || this.held === i) return orig(i);
        const k = order.indexOf(this.items[i].key);
        const missing = order.slice(0, k).find(key => !this.done[this.items.findIndex(x => x.key === key)]);
        if (missing) { this.wrong++; api.audio.softError(); api.ui.toast(firstWhy[this.items[i].key], 4.5); return; }
        orig(i);
      };
    };
    return task;
  };

  // ---------------------------------------------------------------- 5. pull and staple the counter run (trace)
  T.pull = c => {
    const F = refs.frame;
    return c.tasks.trace({
      title: 'Pull the kitchen counter run',
      intro: intro('Run the yellow 12 AWG cable from the panel up across the wall, down into the first box, and on to the second. Keep your pointer on the bead. Staples go in as the cable passes each one.'),
      path: F.tracePath, tolerance: 0.07, speed: 0.32,
      onProgress(u) { F.setRun(u); },
      prompt: 'Keep your pointer on the bead and follow the cable path.',
      traits: { hands: 1, focus: 0.5 },
    });
  };

  // ---------------------------------------------------------------- 6. breakers to the panel schedule (place)
  T.panel = c => {
    const F = refs.frame;
    const items = F.brks.map((b, i) => {
      const a = [20, 15, 20, 15][i];
      return {
        object: b, label: `${a} A breaker`, slot: String(a),
        why: a === 20 ? 'The schedule puts 15 A on 14 AWG. A breaker protects the wire it feeds, so it can\'t be bigger than the wire is rated for.' : 'The schedule calls for 20 A on this 12 AWG run.',
      };
    });
    const nums = F.openSlots.map(si => si + 1);
    return c.tasks.place({
      title: 'Breakers by the schedule',
      intro: intro('The panel schedule on the stud lists each home run with its wire size and breaker. Pick up a breaker from the cleat and seat it in the slot the schedule gives it.'),
      items,
      slots: F.runs.map((r, k) => ({ id: String(r.amp), si: F.openSlots[k], object: F.slotPicks[k], label: `Slot ${nums[k]}: ${r.label}`, radius: 0.04 })),
      snap(item, slot) { F.installAt(item.object, slot.si); },
      prompt: 'Select a breaker to pick it up.',
      traits: { focus: 1, hands: 0.5 },
    });
  };

  // ---------------------------------------------------------------- 7. pickup basketball (timing)
  T.hoops = c => {
    const C = refs.court, ball = C.ball, hand = C.hand, rim = C.rim;
    let arc = -1, q = 0;
    const p = new THREE.Vector3();
    return c.tasks.timing({
      title: 'Free throws to pick teams',
      intro: 'Kev says shoot five free throws to pick teams. Press when the marker reaches the bright zone.',
      beats: 5, period: 1.7, window: 0.42, action: 'Shoot',
      cue(phase, i, dt) {
        if (arc >= 0) {
          arc += dt / 0.9;
          const u = Math.min(1, arc);
          const end = q === 1 ? rim : p.set(rim.x + 0.2, rim.y + 0.05, rim.z + 0.15);
          ball.position.set(hand.x + (end.x - hand.x) * u, hand.y + (end.y - hand.y) * u + Math.sin(u * Math.PI) * 1.4, hand.z + (end.z - hand.z) * u);
          ball.rotation.x -= dt * 6;
          if (arc >= 1.25) { arc = -1; ball.position.copy(hand); }
          return;
        }
        ball.position.set(hand.x, hand.y - 0.12 + 0.12 * phase, hand.z);
      },
      onHit(i, quality) { arc = 0; q = quality; },
      prompt: 'Press when the marker reaches the bright zone.',
      traits: { calm: 0.5 },
    });
  };

  // ---------------------------------------------------------------- 8. night class: order the residential job (sequence)
  T.nightClass = c => {
    const Cl = refs.classroom;
    const why = [
      'The site walk with the builder comes first, so everyone agrees where things go.',
      'Mark the box locations before you drill, so the holes line up with the boxes.',
      'Drill the studs and pull cable once the boxes are marked.',
      'Make up the boxes after the cable is in them.',
      'The rough inspection happens while the wiring is still open to see.',
      'Trim-out, the devices and fixtures, comes after the rough inspection.',
    ];
    return c.tasks.sequence({
      title: 'Put the job in order',
      intro: 'Ms. Okafor\'s warm-up: the cards on the board are the stages of a new-house wiring job, out of order. Select them from first to last.',
      steps: Cl.cards.map((g, i) => ({ object: g, label: Cl.cardText[i], why: why[i] })),
      shuffle: true,
      onStep(i) { if (Cl.cards[i].userData.badge) Cl.cards[i].userData.badge.visible = true; },
      prompt: 'Select the stages from first to last.',
      traits: { focus: 1 },
    });
  };

  // ---------------------------------------------------------------- 9. Day 2 pre-inspection walk (find)
  T.prewalk = c => {
    const F = refs.frame, p = F.picks;
    return c.tasks.find({
      title: 'Walk the wall before Ruth does',
      intro: 'The inspector checks the wiring while the walls are still open. Walk the dining room wall and select anything she would flag. Some things here are done right.',
      targets: [
        { object: p.crooked, label: 'Crooked box', why: 'This box sits crooked and sticks out past the stud. Drywall will not sit flat over it.' },
        { object: p.loop, label: 'Loose cable', why: 'This cable loops free instead of being stapled to the stud on its way to the box.' },
        { object: p.grounds, label: 'Grounds not made up', why: 'The bare grounds are loose in the box, not joined together yet.' },
      ],
      decoys: [
        { object: p.goodBox, label: 'Stapled box', why: 'Flush box, cable stapled along the stud. That one passes.' },
        { object: p.plate, label: 'Nail plate', why: 'A steel plate guards a cable that runs close to the stud edge, so a drywall screw can\'t reach it. That is right.' },
      ],
      count: 3, time: fl('codeBook') ? 25 : 40,
      prompt: 'Select what needs fixing before the inspection.',
      traits: { focus: 1 },
    });
  };

  // ---------------------------------------------------------------- 10. set the crooked box flush (hold, wobble from energy)
  T.fixbox = c => {
    const F = refs.frame, g = F.crookedG;
    const x0 = g.position.x, xf = F.PF - 0.0127;
    const tired = mt('energy') < 4, late = fl('lateNight');
    return c.tasks.hold({
      title: 'Set the box flush',
      intro: intro('Ray holds the box while you set it straight and flush with the stud edge. Keep your pointer on the box until the ring fills. Steady hands.'),
      target: { object: F.holdTarget, radius: 0.07, seconds: 3.2 },
      wander: 0.01 + (tired ? 0.028 : 0) + (late ? 0.01 : 0),
      onProgress(f) { const u = clamp(f, 0, 1); g.position.x = x0 + (xf - x0) * u; g.rotation.x = 0.16 * (1 - u); },
      prompt: 'Keep your pointer on the box until the ring fills.',
      traits: { hands: 1, calm: 1 },
    });
  };

  return T;
}
