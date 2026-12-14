// Marcus Reed, 38, firefighter on Engine 7: one 24-hour shift and the day after it.
// Facts come from research/D-careers.md section 1 (BLS, USFA, Erie County FF1 skills packet, OSHA).
import * as THREE from '../../three.js';
import * as P from '../../kit/props.js';
import * as F from '../../kit/furniture.js';
import { buildAll } from './scenes.js';
import { shotTask, aimLine, nozzle, V, clamp } from './common.js';

const PI = Math.PI;
const SRC = {
  bls: 'U.S. Bureau of Labor Statistics, Occupational Outlook Handbook: Firefighters (bls.gov/ooh/protective-service/firefighters.htm)',
  usfa: 'U.S. Fire Administration, Fire Department Run Profile, 2020 data (usfa.fema.gov)',
  erie: 'Erie County (NY) Firefighter I skills packet (www3.erie.gov/fire)',
  osha: 'OSHA eTool: Portable Fire Extinguishers, Use (osha.gov)',
};
const SAFE = 'Simplified for learning. Real work requires certified training and supervision.';

export default {
  async build(ctx) {
    const W = await buildAll(ctx);
    const { scenes, refs, R, cast } = W;
    const st = () => ctx.state;
    const flag = k => !!(st() && st().flags[k]);
    const meter = k => (st() && st().meters ? st().meters[k] : 5);

    // ------------------------------------------------------------ hose nozzle + water (inside and at the car fire)
    const sprays = {};
    const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(0, 0, 0);
    for (const name of ['inside', 'carfire']) {
      const b = refs[name]; if (!b) continue;
      const nz = nozzle(); const sp = b.stations[name === 'inside' ? 'nozzle' : 'car'].pos;
      nz.position.set(sp[0] - 0.1, 0.06, sp[2] + 0.15); nz.rotation.set(0, 0.6, PI / 2); b.group.add(nz);
      const ctl = sprays[name] = { nz, on: false, b };
      const base = scenes[name].update;
      scenes[name].update = (dt, t) => {
        base(dt, t);
        if (!ctl.on) return;
        const p = ctx.app.input.pointer;
        if (p.active) _d.copy(p.dir); else _d.set(0, -0.1, -1).normalize();
        nz.localToWorld(_o.set(0, 0, -0.24));
        b.spray.group.position.copy(_o);
        _m.lookAt(_z, _d, _up); b.spray.group.quaternion.setFromRotationMatrix(_m);
      };
    }
    const sprayOn = (name, on) => { const c = sprays[name]; if (!c) return; c.on = on; c.b.spray.setIntensity(on ? 1 : 0); if (on) ctx.audio.sfx('water-spray', { gain: 0.5 }); };

    // ------------------------------------------------------------ pool shots (Tess's leftover game)
    const D = refs.dayroom;
    const poolAim = aimLine(); D.group.add(poolAim);
    const cueHold = new THREE.Group(); cueHold.userData.dynamic = true; cueHold.visible = false; D.group.add(cueHold);
    const cueStick = F.cue(); cueStick.rotation.set(0.06, -PI / 2, 0); cueStick.position.set(0, 0.03, -0.78); cueHold.add(cueStick);
    const poolPlan = [
      { ball: 1, pocket: 0, off: 0.42, back: 0.48 },
      { ball: 2, pocket: 1, off: 0.5, back: 0.42 },
      { ball: 3, pocket: 2, off: 0.38, back: 0.5 },
    ];
    const pocketsW = D.T.pockets.map(p => V(D.poolPos.x + p[0], D.T.feltY + D.T.ballR, D.poolPos.z + p[2]));
    // choose three pockets on the far (foot) half, away from you
    const farPockets = pocketsW.map((p, i) => [p, i]).filter(([p]) => p.x >= D.poolPos.x - 0.01).sort((a, b) => a[0].z - b[0].z || a[0].x - b[0].x).map(([, i]) => i);
    const shotGeo = i => {
      const pl = poolPlan[i], pk = pocketsW[farPockets[pl.pocket % farPockets.length]];
      const c = V(D.poolPos.x - 0.25, pk.y, D.poolPos.z + (i - 1) * 0.12);
      const u = V(c.x - pk.x, 0, c.z - pk.z).normalize();
      const target = pk.clone().addScaledVector(u, pl.off), cue = target.clone().addScaledVector(u, pl.back);
      return { pk, target, cue, dir: u.clone().negate() };
    };
    const poolTask = c => shotTask(c, {
      title: 'Pool with Tess', traits: { patient: 0.4 },
      intro: 'Three shots left in the game. First press stops the swinging aim line on the ball; second press sets the stroke when the marker is in the bright zone. Too hard or off line and the ball rattles out.',
      shots: 3, amp: 0.2, aimTol: 0.24, powTol: 0.12, aimLine: poolAim,
      labels: { aim: 'Aim: press when the line runs through the colored ball.', power: 'Stroke: press inside the bright zone. Smooth beats hard.' },
      setup(i) {
        const g = shotGeo(i), cueBall = D.balls[0], tb = D.balls[poolPlan[i].ball];
        cueBall.visible = tb.visible = true; cueBall.position.copy(g.cue); tb.position.copy(g.target);
        cueStick.position.z = -0.78; cueHold.visible = true; cueHold.position.copy(g.cue); cueHold.position.y = g.cue.y - D.T.ballR; cueHold.rotation.set(0, Math.atan2(-g.dir.x, -g.dir.z) + PI, 0);
        return { origin: V(g.cue.x, g.cue.y - D.T.ballR + 0.004, g.cue.z), dir: V(g.target.x - g.cue.x, 0, g.target.z - g.cue.z).normalize(), len: g.cue.distanceTo(g.target), power: 0.55 };
      },
      onPower(ph) { cueHold.rotation.y = poolAim.rotation.y; cueStick.position.z = -0.78 - ph * 0.18; },
      shoot(i, aimErr, powErr, q, cb, instant) {
        const g = shotGeo(i), cueBall = D.balls[0], tb = D.balls[poolPlan[i].ball];
        const side = V(-g.dir.z, 0, g.dir.x), miss = clamp(aimErr, -3, 3) * 0.06 + (q ? 0 : Math.sign(aimErr || 1) * 0.1);
        const end = q === 1 ? g.pk.clone() : g.pk.clone().addScaledVector(g.dir, -0.09).addScaledVector(side, q ? 0.06 : miss + 0.12);
        const cueEnd = g.target.clone().addScaledVector(g.dir, -0.06 - clamp(powErr, -1, 1) * 0.04);
        const finish = () => { cueBall.position.copy(cueEnd); tb.position.copy(end); if (q === 1) tb.visible = false; };
        if (instant) { finish(); return; }
        if (!instant) { ctx.audio.sfx('clink', { gain: 0.6 }); }
        const c0 = cueBall.position.clone(), t0 = tb.position.clone();
        R.tween(0.35, k => { cueBall.position.lerpVectors(c0, cueEnd, k); cueBall.rotation.x += 0.4; }, () => {
          ctx.audio.sfx('ball-roll', { gain: 0.5 });
          R.tween(0.8, k => { const e = 1 - (1 - k) * (1 - k); tb.position.lerpVectors(t0, end, e); tb.rotation.z -= 0.3; }, () => {
            if (q === 1) { tb.visible = false; }
            if (q === 1 && R.people.tess) R.people.tess.p.play('nod');
            if (cb) setTimeout(cb, 350);
          });
        });
      },
      cleanup() { cueStick.position.z = -0.78; cueHold.visible = false; },
    });

    // ------------------------------------------------------------ putting (green)
    const G = refs.golf;
    const puttAim = aimLine(0xffffff); G.group.add(puttAim);
    const putter = P.golfClub({ kind: 'putter' }); putter.position.set(G.me.x + 0.4, 0.02, G.me.z - 0.2); putter.rotation.y = 0.5; putter.userData.dynamic = true; G.group.add(putter);
    const cupDepth = V(G.cup.x, -0.06, G.cup.z);
    const puttTask = who => c => shotTask(c, {
      title: who === 'zoe' ? 'Putting with Zoe' : 'Putting with Derek', traits: { patient: 0.3 },
      intro: 'Three putts to the flag. First press stops the swinging line on the cup; second press sets how hard you stroke it. Greens are slow and fast in places, so a smooth, medium stroke wins.',
      shots: 3, amp: 0.16, aimTol: 0.22, powTol: 0.11, period: 2.2, aimLine: puttAim,
      labels: { aim: 'Aim: press when the line points at the cup.', power: 'Stroke: press in the bright zone. Too hard runs past, too soft stops short.' },
      setup(i) {
        const b = G.balls[i]; b.visible = true; b.position.copy(G.ballSpot); b.position.y = 0.047;
        if (!c.carry.holding) c.carry.take(putter, { offset: [0.12, -0.1, -0.35], rotation: [0, 0, -PI / 2 + 0.1] });
        return { origin: V(G.ballSpot.x, 0.03, G.ballSpot.z), dir: G.dir.clone(), len: G.ballSpot.distanceTo(V(G.cup.x, 0, G.cup.z)), power: 0.6 };
      },
      shoot(i, aimErr, powErr, q, cb, instant) {
        const b = G.balls[i], start = G.ballSpot.clone(); start.y = 0.047;
        const side = V(-G.dir.z, 0, G.dir.x), dist = start.distanceTo(V(G.cup.x, 0.047, G.cup.z));
        const len = q === 1 ? dist : dist * (1 + clamp(powErr, -1, 1) * 0.25) + (q ? 0.18 * Math.sign(powErr || 1) : 0);
        const end = start.clone().addScaledVector(G.dir, len).addScaledVector(side, q === 1 ? 0 : clamp(aimErr, -3, 3) * 0.12 + (q ? 0.05 : 0));
        end.y = 0.047;
        const fin = () => { if (q === 1) { b.position.copy(cupDepth); b.visible = false; } else b.position.copy(end); };
        if (instant) { fin(); return; }
        ctx.audio.sfx('ball-roll', { gain: 0.5 });
        R.tween(1.6, k => { const e = 1 - (1 - k) * (1 - k); b.position.lerpVectors(start, end, e); b.rotation.x += 0.25; }, () => {
          fin();
          const pal = R.people[who];
          if (q === 1 && pal) { pal.p.play('cheer'); ctx.audio.sfx('clink', { gain: 0.4 }); }
          if (cb) setTimeout(cb, 400);
        });
      },
    });

    // ------------------------------------------------------------ the beats
    const say = (who, text, actor, anim) => ({ who, text, actor, anim });
    const me = text => ({ who: 'me', text });
    const nar = text => ({ who: 'narrator', text });
    const beats = {
      // ================= DAY 1: the shift =================
      wake: {
        scene: 'homeN', station: 'kitchen', day: 1, time: '6:10 AM', place: 'Home',
        say: [
          nar('It’s still dark. Your shift at Station 7 starts at seven and runs a full 24 hours.'),
          say('Dana', 'Coffee is on. Zoe insisted on getting up to see you off.', 'dana'),
          say('Zoe', 'Dad, can we play golf when you get home tomorrow? The putting green. Please?', 'zoeP'),
        ],
        choice: { prompt: 'You have about twenty minutes. What do you do?', options: [
          { label: 'Sit down for breakfast with Zoe', hint: 'Family', effects: { bonds: 1, joy: 1 }, next: 'breakfast' },
          { label: 'Pack Dana a lunch and leave her a note', hint: 'Family', effects: { bonds: 1 }, next: 'note' },
          { label: 'Head in early to check your gear', hint: 'Work', effects: { skill: 1, energy: -1 }, next: 'early' },
        ] },
      },
      breakfast: {
        scene: 'homeN', station: 'kitchen',
        say: [
          me('Cereal with my favorite golfer? Sure.'),
          say('Zoe', 'So tomorrow? You promise?', 'zoeP'),
          me('I promise. I’m off for two days after this. Practice your putting face.'),
          say('Dana', 'You know she will hold you to that.', 'dana'),
        ],
        set: { promiseGolf: true },
        next: 'arrive',
      },
      note: {
        scene: 'homeN', station: 'kitchen',
        say: [
          nar('You make Dana a sandwich, add an apple, and stick a note on the bag: "See you Thursday. Love you."'),
          say('Dana', 'You didn’t have to do that. ... Thank you.', 'dana'),
          say('Zoe', 'Can I have a note too?', 'zoeP'),
          me('Check your backpack after school.'),
        ],
        set: { noteLeft: true },
        next: 'arrive',
      },
      early: {
        scene: 'homeN', station: 'door',
        say: [
          me('I want to get in early and go over my gear. See you tomorrow.'),
          say('Dana', 'Be safe. Text when you can.', 'dana'),
          nar('Zoe waves a spoon at you from the kitchen. You’re out the door by 6:20.'),
        ],
        set: { earlyBird: true },
        next: 'arrive',
      },
      arrive: {
        scene: 'bay', station: 'brief', time: '7:00 AM', place: 'Station 7',
        onEnter() {
          const b = beats.arrive;
          b.say[0].text = flag('earlyBird') ? 'Reed! Forty minutes early again. Your gear is fine, you know.' : 'Morning, Reed. Right on time.';
        },
        say: [
          say('Captain Ruiz', 'Morning, Reed.', 'ruiz'),
          say('Luis', 'B shift is out. Quiet night, two medical calls. Engine is all yours.', 'luis'),
          say('Captain Ruiz', 'Shift change. Walt drives today, Tess and Reed ride back. Rig check first, then training at ten, then whatever the day brings.', 'ruiz'),
          say('Walt', 'Coffee in the dayroom is fresh. Tess made it, so it’s strong.', 'walt'),
        ],
        fact: { id: 'shift24', title: 'A 24-hour shift', text: 'Many firefighters work 24 hours on duty, then have 48 or 72 hours off. Overtime is common.', source: SRC.bls },
        next: 'rigcheck',
      },
      rigcheck: {
        scene: 'bay', station: 'rig',
        say: [say('Walt', 'Walk the rig with me, Reed. Find the four things we check every shift before anything else.', 'walt')],
        task: c => c.tasks.find({
          title: 'Morning rig check', traits: { careful: 0.5 },
          intro: 'Find the four things that tell you Engine 7 is ready: a tire, the water tank level on the pump panel, the air in the SCBA cylinder, and the forcible-entry tools in their compartment. Some things are just part of the bay.',
          targets: [
            { object: refs.bay.chk.tire, label: 'Front tire', why: 'A cut or soft tire can keep the engine from getting to a call, so tires get a look every shift.' },
            { object: refs.bay.chk.water, label: 'Water tank level', why: 'The tank gauge reads full, so the first hose line has water before anyone hooks to a hydrant.' },
            { object: refs.bay.chk.scba, label: 'SCBA cylinder gauge', why: 'The air cylinder must read full; your air supply is checked at the start of every shift.' },
            { object: refs.bay.chk.tools, label: 'Halligan and axe', why: 'Forcible-entry tools must be in their place so nobody hunts for them on a call.' },
          ],
          decoys: [
            { object: refs.bay.decoys.bucket, label: 'Wash bucket', why: 'The wash bucket is for cleaning the rig later. It is not part of the readiness check.' },
            { object: refs.bay.decoys.mug, label: 'Coffee mug', why: 'That is Walt’s coffee. Not a rig check item, but he will want it back.' },
            { object: refs.bay.decoys.radio, label: 'Spare radio', why: 'A spare portable radio on the cart. Radios get checked at the briefing, not here.' },
          ],
          time: 40,
        }),
        fact: { id: 'betweencalls', title: 'Between calls', text: 'Between calls, firefighters inspect equipment, practice drills, work out, eat and sleep at the station, and give public fire-safety talks such as school visits.', source: SRC.bls },
        next: 'upstairs',
      },
      upstairs: {
        scene: 'dayroom', station: 'door', time: '11:40 AM',
        say: [
          nar('Training is done: an hour of hose drills behind the station. Now the waiting part of the job.'),
          say('Tess', 'Reed! I left you half a game on the table. Stripes are yours.', 'tess'),
          say('Walt', 'Somebody has to make lunch for this crew. I’m looking at you.', 'walt'),
        ],
        choice: { prompt: 'How do you spend the quiet hour?', options: [
          { label: 'Finish the pool game with Tess', hint: 'Fun', effects: { joy: 1, bonds: 1 }, set: { playedPool: true }, next: 'pool' },
          { label: 'Cook lunch for the crew', hint: 'Crew', effects: { bonds: 2 }, set: { cooked: true }, next: 'cook' },
          { label: 'Read on the couch and talk with the captain', hint: 'Rest', effects: { energy: 1, skill: 1 }, set: { talkedCaptain: true }, next: 'captain' },
        ] },
      },
      pool: {
        scene: 'dayroom', station: 'pool',
        say: [say('Tess', 'Three left. You sink them, lunch dishes are mine.', 'tess')],
        task: poolTask,
        onLeave() { const s = st(); if (s) s.flags.poolWin = (s.scores.pool || 0) >= 0.7; },
        set: { poolWin: false },
        next: 'afternoon',
      },
      cook: {
        scene: 'dayroom', station: 'stove',
        say: [say('Walt', 'Burgers for four. Flip them when the edges go brown, not before. Patience.', 'walt')],
        task: c => c.tasks.timing({
          title: 'Burgers for the crew', traits: { patient: 0.5 },
          intro: 'Flip each burger when the marker reaches the bright zone. Flipping too early leaves it pale; too late and it burns on that side.',
          beats: 4, period: 1.9, window: 0.42, action: 'Flip',
          cue(phase, i) {
            const k = refs.dayroom.cook, s = k.spatula, p = k.patties[i % 4];
            if (!s || !p) return;
            s.position.set(p.position.x - 0.1 * (1 - phase), k.panTop + 0.03 + 0.05 * (1 - phase), p.position.z);
          },
          onHit(i, q) {
            const p = refs.dayroom.cook.patties[i % 4]; if (!p) return;
            ctx.audio.sfx('sizzle', { gain: 0.5 });
            const y0 = p.position.y, r0 = p.rotation.x;
            R.tween(0.45, k => { p.position.y = y0 + Math.sin(k * PI) * 0.09; p.rotation.x = r0 + k * PI; }, () => { p.position.y = y0; });
            if (q === 0) ctx.ui.toast('Off the beat: a burger flipped at the wrong time cooks unevenly.', 3);
          },
        }),
        next: 'afternoon',
      },
      captain: {
        scene: 'dayroom', station: 'couch',
        say: [
          say('Captain Ruiz', 'Sit. You have earned a slow hour.', 'ruiz'),
          me('How did you end up doing this, Captain?'),
          say('Captain Ruiz', 'High school, then EMT classes at night. Then a few months at the academy and a long probation where I mostly rolled hose.', 'ruiz'),
          say('Captain Ruiz', 'People think it’s all fires. Most days it’s chest pains, falls, car crashes. The fires are the rare part.', 'ruiz'),
        ],
        fact: { id: 'become', title: 'How you get here', text: 'Firefighters need a high school diploma or equivalent, and EMT certification is often required. Recruits spend a few months at a fire academy, then serve a probationary period.', source: SRC.bls },
        next: 'afternoon',
      },
      afternoon: {
        scene: 'dayroom', station: 'table', time: '3:50 PM',
        onEnter() {
          const b = beats.afternoon;
          b.say[1].text = flag('playedPool') ? (flag('poolWin') ? 'Still can’t believe you ran the table on me.' : 'Rematch after dinner. I was going easy on you.')
            : flag('cooked') ? 'Those burgers were not bad, Reed. Walt had two.' : 'Did the captain tell you the probation story? The one with the hose?';
        },
        say: [
          nar('Two medical calls since lunch: a fall at the senior center and a man with chest pain at the hardware store. Both ended well. Now reports.'),
          say('Tess', '...', 'tess'),
        ],
        fact: { id: 'medical', title: 'Most calls are medical', text: 'About 64 percent of fire department runs were EMS and rescue calls, and about 4 percent were fires (2020 data).', source: SRC.usfa },
        next: 'tones',
      },
      tones: {
        scene: 'dayroom', station: 'table', time: '4:31 PM',
        onEnter() { ctx.audio.sfx('alarm-soft', { gain: 0.6 }); ctx.audio.sfx('radio', { gain: 0.5, delay: 1.2 }); },
        say: [
          nar('The tones drop. The lights in the dayroom come up and a calm voice comes over the speaker.'),
          say('Dispatch', 'Engine 7, Engine 7: residential structure fire, 214 Maple Street. Caller reports everyone is out of the house. Smoke from a front window.', null),
          say('Captain Ruiz', 'That’s us. Let’s go, people. Walk fast, don’t run.', 'ruiz'),
        ],
        next: 'gearup',
      },
      gearup: {
        scene: 'bay', station: 'gear',
        onEnter() { const g = refs.bay.gear; for (const k in g) g[k].visible = true; },
        task: c => c.tasks.sequence({
          title: 'Gear up', traits: { careful: 0.4, quick: 0.4 },
          intro: `Put your gear on in order: boots and pants, hood, coat, air pack (SCBA), helmet, gloves. ${SAFE}`,
          steps: [
            { object: refs.bay.gear.pants, label: 'Boots and pants', why: 'Boots and pants go on first: you step into them and everything else goes over the top.' },
            { object: refs.bay.gear.hood, label: 'Hood', why: 'The hood goes on before the coat, so the coat collar closes over it.' },
            { object: refs.bay.gear.coat, label: 'Coat', why: 'The coat goes on and closes next, so the air pack straps sit on top of it.' },
            { object: refs.bay.gear.scba, label: 'Air pack (SCBA)', why: 'The air pack goes over the coat and before the helmet, so the helmet does not fight the straps.' },
            { object: refs.bay.gear.helmet, label: 'Helmet', why: 'The helmet goes on after the air pack and facepiece, with the hood pulled up first.' },
            { object: refs.bay.gear.gloves, label: 'Gloves', why: 'Gloves go on last, once every strap and buckle is done.' },
          ],
          onStep(i) { const g = refs.bay.gear, order = ['pants', 'hood', 'coat', 'scba', 'helmet', 'gloves']; if (g[order[i]]) g[order[i]].visible = false; ctx.audio.sfx(i === 3 ? 'clink' : 'footsteps', { gain: 0.4 }); },
        }),
        fact: { id: 'donning', title: 'One minute', text: 'In one firefighter skills test, a recruit must put on boots and pants, hood and coat within one minute.', source: SRC.erie },
        next: 'ride',
      },
      ride: {
        scene: 'street', station: 'curb', time: '4:38 PM', place: 'Maple Street',
        onEnter() { ctx.audio.sfx('siren-soft', { gain: 0.35 }); ctx.audio.sfx('engine', { gain: 0.4, delay: 0.4 }); },
        say: [
          nar('Six minutes later Engine 7 stops in front of 214 Maple Street. The sun is going down behind the trees.'),
          nar('Smoke is pushing from the front window. The family is out on the sidewalk next door with their dog.'),
          say('Captain Ruiz', 'Engine 7 on scene. Kitchen fire, one-story house, everybody out. Reed, Tess: take a line through the front door.', 'ruizT'),
          say('Walt', 'You’ll have water in thirty seconds.', 'waltT'),
        ],
        next: 'stretch',
      },
      stretch: {
        scene: 'street', station: 'stretch',
        task: c => c.tasks.trace({
          title: 'Stretch the line', traits: { quick: 0.3, careful: 0.3 },
          intro: `Pull the hose line toward the front door. Keep a smooth, steady pace so the hose lays flat with no kinks; a kink chokes off the water. ${SAFE}`,
          path: refs.street.trace, tolerance: 0.16, speed: 0.9,
          onProgress(u) { refs.street.hose.userData.reveal(0.2 + u * 0.8); },
        }),
        onLeave() { refs.street.hose.userData.reveal(1); },
        say: [say('Tess', 'Line is good. Masks on. I’m right behind you.', 'tessT')],
        next: 'knockdown',
      },
      knockdown: {
        scene: 'inside', station: 'nozzle',
        onEnter() { const b = refs.inside; b.fire.setIntensity(1); b.steam.setIntensity(0); b.smoke.setIntensity(1); },
        say: [
          nar('Inside it’s dark and hot, and the smoke hangs at the ceiling. A pan fire on the stove has spread to the wall behind it.'),
          say('Tess', 'There it is. Hit the base, not the flames.', 'tessT'),
        ],
        task: c => {
          c.carry.take(sprays.inside.nz, { offset: [0.02, -0.06, -0.05], rotation: [0, 0, 0] });
          sprayOn('inside', true);
          return c.tasks.hold({
            title: 'Knock it down', traits: { careful: 0.4, calm: 0.5 },
            intro: `Aim the stream low, at the base of the fire, and hold it there until the ring fills. Water on the flames above does little; water at the base puts it out. ${SAFE}`,
            target: { object: refs.inside.base, radius: 0.2, seconds: 4.5, label: 'Base of the fire' },
            wander: 0.03 + (1 - clamp(meter('energy') / 10, 0, 1)) * 0.05,
            prompt: 'Keep the stream on the base of the fire.',
            onProgress(f) { const b = refs.inside; b.fire.setIntensity(1 - f * 0.97); b.steam.setIntensity(Math.min(1, f * 1.4)); b.smoke.setIntensity(1 - f * 0.5); },
          });
        },
        onLeave() { sprayOn('inside', false); const b = refs.inside; b.fire.setIntensity(0); b.steam.setIntensity(0.5); },
        fact: { id: 'pass', title: 'Aim low', text: 'The OSHA rule for a fire extinguisher is P-A-S-S: Pull the pin, Aim low at the base of the fire, Squeeze, Sweep. And the rule that matters most for everyone else: if in doubt, get out.', source: SRC.osha },
        next: 'search',
      },
      search: {
        scene: 'inside', station: 'search',
        say: [
          say('Tess', 'Fire is out. Bedroom is clear. Now we make sure it didn’t get into the walls.', 'tessT'),
          say('Captain Ruiz', 'Check for extension, Reed. Heat goes up and sideways.', null),
        ],
        task: c => c.tasks.find({
          title: 'Check for extension', traits: { careful: 0.6 },
          intro: `Fire can hide in walls, ceilings and cabinets after the flames are gone. Find the three places it could have spread to from the stove. ${SAFE}`,
          targets: [
            { object: refs.inside.search.ceiling, label: 'Ceiling above the stove', why: 'Heat rises, so fire can get into the ceiling space above a stove. The thermal camera shows it is cooling.' },
            { object: refs.inside.search.wall, label: 'Wall behind the range', why: 'The wall right behind the flames can hide fire inside it, so it gets checked first.' },
            { object: refs.inside.search.cabinet, label: 'Cabinet beside the range', why: 'Cabinets next to the flames can keep smoldering after the fire looks out.' },
          ],
          decoys: [
            { object: refs.inside.decoys.table, label: 'Kitchen table', why: 'Nothing near the table burned, and the heat did not travel that way.' },
            { object: refs.inside.decoys.fridge, label: 'Refrigerator', why: 'The fridge is on the far side of the kitchen, away from the heat.' },
          ],
          time: 35,
        }),
        next: 'allclear',
      },
      allclear: {
        scene: 'street', station: 'family',
        onEnter() { ctx.audio.sfx('bark', { gain: 0.35, delay: 1.0 }); },
        say: [
          say('Joan Larson', 'Is it... is the house okay?', 'joan'),
          me('The fire is out. It stayed in the kitchen. You did everything right getting out fast.'),
          say('Eli', 'Biscuit barked at the smoke alarm the whole time.', 'eli'),
          say('Biscuit', '(happy tail thumping)', 'biscuit'),
          say('Captain Ruiz', 'Good work, both of you. Smoke alarm did its job. Let’s pick up and go home.', 'ruizT'),
        ],
        effects: { joy: 1, skill: 1 },
        next: 'restock',
      },
      restock: {
        scene: 'bayN', station: 'restock', time: '5:50 PM', place: 'Station 7',
        onEnter() { const rs = refs.bayN.rs; rs.roll.visible = rs.bottle.visible = rs.noz.visible = true; },
        say: [say('Walt', 'The call isn’t over until the rig is ready for the next one. Clean hose back in, fresh bottle on your pack.', 'walt')],
        task: c => {
          const rs = refs.bayN.rs;
          return c.tasks.place({
            title: 'Restock the engine', traits: { careful: 0.5 },
            intro: 'Put each thing back where it lives: the clean hose roll on the compartment shelf, the nozzle on its hook, the full air cylinder on your SCBA.',
            items: [
              { object: rs.roll, label: 'Clean hose roll', slot: 'shelf', why: 'Hose rolls go on the compartment shelf so the next crew finds them in the same place.' },
              { object: rs.noz, label: 'Nozzle', slot: 'hook', why: 'The nozzle hangs on its hook in the compartment, ready to grab.' },
              { object: rs.bottle, label: 'Full air cylinder', slot: 'scba', why: 'The used cylinder comes off and a full one goes on your SCBA before the next call.' },
            ],
            slots: [
              { id: 'shelf', pos: rs.slots.shelf, label: 'Compartment shelf', radius: 0.3 },
              { id: 'hook', pos: rs.slots.hook, label: 'Nozzle hook', radius: 0.25 },
              { id: 'scba', pos: rs.slots.scba, label: 'Your SCBA', radius: 0.3 },
            ],
          });
        },
        fact: { id: 'heavy', title: 'Heavy and hot', text: 'Turnout gear is very heavy and hot. A firefighter’s kit includes the turnout coat and pants, hood, helmet, gloves, boots and an SCBA with its facepiece and air cylinder.', source: SRC.bls },
        next: 'dinner',
      },
      dinner: {
        scene: 'dayroomN', station: 'table', time: '6:45 PM',
        onEnter() {
          const b = beats.dinner;
          b.say[1].text = flag('cooked') ? 'Lunch was Reed’s, so dinner is Walt’s famous chili. Fair is fair.' : 'Walt’s chili night. Don’t ask what’s in it.';
        },
        say: [
          nar('Dinner at the big table. The radio is quiet for now.'),
          say('Tess', '...', 'tess'),
          say('Captain Ruiz', 'Good stop today. The Larsons get to sleep in their own house tonight.', 'ruiz'),
          say('Walt', 'Thirty-one years and a kitchen fire with the dog barking at the alarm still makes my day.', 'walt'),
        ],
        choice: { prompt: 'After dinner:', options: [
          { label: 'Do the dishes with Tess', hint: 'Crew', effects: { bonds: 1, joy: 1 }, set: { dishes: true }, next: 'dishes' },
          { label: 'Call home and say goodnight to Zoe', hint: 'Family', effects: { joy: 1, bonds: 1 }, set: { calledHome: true }, next: 'callHome' },
          { label: 'Ask Walt about becoming an engineer', hint: 'Career', effects: { skill: 1 }, set: { mentor: true }, next: 'mentor' },
        ] },
      },
      dishes: {
        scene: 'dayroomN', station: 'stove',
        say: [
          say('Tess', 'You wash, I dry. That’s the rule.', 'tess'),
          me('Since when?'),
          say('Tess', 'Since I was the rookie and you made me wash for a year.', 'tess'),
          nar('You laugh, and wash. It’s the most normal twenty minutes of the day.'),
        ],
        next: 'night',
      },
      callHome: {
        scene: 'dayroomN', station: 'door',
        say: [
          nar('You step into the hallway and call home.'),
          say('Zoe (on the phone)', 'Did you go to a fire? Was it big?', null),
          me('A small one. Everybody is fine, even the dog. How was school?'),
          say('Zoe (on the phone)', 'I got a gold star in spelling. Goodnight, Dad. Don’t forget golf.', null),
        ],
        next: 'night',
      },
      mentor: {
        scene: 'dayroomN', station: 'table',
        say: [
          me('Walt, how did you know you wanted to drive?'),
          say('Walt', 'You learn every street, every hydrant, every tight turn in this district. Then you learn the pump until you can run it in your sleep.', 'walt'),
          say('Walt', 'Tip one: before you sleep, look at the map book for the streets you don’t know. Calls come at 3 AM, and the map in your head is the one that counts.', 'walt'),
        ],
        fact: { id: 'jobs', title: 'The numbers', text: 'There were about 355,300 firefighter jobs in 2025, not counting volunteers. Employment is projected to grow 4 percent from 2025 to 2035, with about 26,800 openings a year.', source: SRC.bls },
        next: 'night',
      },
      night: {
        scene: 'dayroomN', station: 'tv', time: '10:15 PM',
        say: [
          nar('Late evening. The game is on, the coffee is off, and the bunk room is dark down the hall.'),
          say('Tess', 'Overtime. You staying up for the end?', 'tess'),
        ],
        choice: { prompt: 'What now?', options: [
          { label: 'Turn in early', hint: 'Rest', effects: { energy: 3 }, set: { restedWell: true }, next: 'bunkEarly' },
          { label: 'Stay up for the end of the game', hint: 'Fun', effects: { joy: 1, bonds: 1, energy: -2 }, set: { stayedUp: true }, next: 'lateGame' },
          { label: 'Study the district map book', hint: 'Skill', effects: { skill: 1, energy: -1 }, set: { studied: true }, next: 'studyMaps' },
        ] },
      },
      bunkEarly: {
        scene: 'bunks', station: 'bunk', time: '10:25 PM',
        say: [
          nar('Your boots go next to the bed, pants pushed down over them, ready to step into. Old habit.'),
          nar('Walt is already asleep. You’re out in minutes.'),
        ],
        next: 'tones3am',
      },
      lateGame: {
        scene: 'dayroomN', station: 'seat',
        say: [
          say('Tess', 'Come on, come on... YES!', 'tess'),
          me('Okay, that was worth it.'),
          nar('It’s almost midnight when you finally head to the bunk room.'),
        ],
        next: 'tones3am',
      },
      studyMaps: {
        scene: 'dayroomN', station: 'table',
        say: [
          nar('You open the district map book. Hydrants are marked as red dots. You trace the streets north of Birch Avenue that you don’t run often.'),
          say('Captain Ruiz', 'That’s how good engine crews are made. Go to bed before midnight, though.', 'ruiz'),
        ],
        next: 'tones3am',
      },

      // ================= DAY 2: 3 AM, shift change, home =================
      tones3am: {
        scene: 'bunks', station: 'bunk', day: 2, time: '3:12 AM', place: 'Station 7',
        onEnter() {
          ctx.audio.sfx('alarm-soft', { gain: 0.5 });
          const b = beats.tones3am, e = meter('energy');
          b.say[1].text = e >= 7 ? 'You’re on your feet before the second tone. You feel clear.' : e >= 4 ? 'You sit up slowly. Feet into boots. You’ll wake up on the way.' : 'Your eyes feel full of sand. You stand, sway, and pull your boots on anyway.';
        },
        say: [
          say('Dispatch', 'Engine 7: vehicle fire, 900 block of Birch Avenue. Caller says the driver is out.', null),
          nar('...'),
        ],
        fact: { id: 'sleep', title: 'Broken sleep', text: 'Twenty-four-hour shifts mean missed holidays and birthdays, but long blocks of days off. Night calls break up sleep, and the gear is heavy and hot.', source: SRC.bls },
        next: 'carfire',
      },
      carfire: {
        scene: 'carfire', station: 'car', time: '3:21 AM', place: 'Birch Avenue',
        onEnter() {
          const b = beats.carfire;
          b.say[1].text = flag('studied') ? 'You already know the hydrant is on the corner. You call it out before Walt asks.' : flag('mentor') ? 'Walt catches your eye: "Map in your head, Reed." You check the corner and find the hydrant.' : 'Walt points out the hydrant on the corner. Good to know for next time.';
          refs.carfire.fire.setIntensity(1); refs.carfire.steam.setIntensity(0);
        },
        say: [
          say('Captain Ruiz', 'Engine compartment fire. Owner is out and safe on the sidewalk. Reed, knock it down from the side, stay out of the front.', 'ruizT'),
          nar('...'),
        ],
        task: c => {
          const e = meter('energy'), sk = meter('skill');
          c.carry.take(sprays.carfire.nz, { offset: [0.02, -0.06, -0.05], rotation: [0, 0, 0] });
          sprayOn('carfire', true);
          return c.tasks.hold({
            title: 'Car fire', traits: { calm: 0.5 },
            intro: `Keep the stream low on the base of the fire under the hood until the ring fills. When you are tired, your aim wanders more. ${SAFE}`,
            target: { object: refs.carfire.base, radius: 0.22, seconds: clamp(5.5 - sk * 0.2, 3.5, 5.5), label: 'Base of the fire' },
            wander: e >= 7 ? 0.03 : e >= 4 ? 0.07 : 0.12,
            prompt: 'Stream on the base of the fire.',
            onProgress(f) { const b = refs.carfire; b.fire.setIntensity(1 - f * 0.97); b.steam.setIntensity(Math.min(1, f * 1.4)); },
          });
        },
        onLeave() { sprayOn('carfire', false); refs.carfire.fire.setIntensity(0); refs.carfire.steam.setIntensity(0.6); const s = st(); if (s) s.flags.carSmooth = (s.scores.carfire || 0) >= 0.75; },
        set: { carSmooth: false },
        next: 'carout',
      },
      carout: {
        scene: 'carfire', station: 'car',
        onEnter() {
          const b = beats.carout;
          b.say[0].text = flag('carSmooth') ? 'Clean and quick, Reed. At three in the morning, too.' : 'Got there. A little wobbly, but it’s out. That’s what matters.';
          b.say[1].text = flag('playedPool') ? 'Steadier than your pool game.' : flag('dishes') ? 'And you still owe me a dry towel.' : 'Back to bed, team. Two more hours if we’re lucky.';
        },
        say: [
          say('Captain Ruiz', '...', 'ruizT'),
          say('Tess', '...', 'tessT'),
          say('Dale Pruitt', 'Thank you. I smelled something hot and just got out like they tell you to.', 'owner'),
          me('That was exactly right. Cars can be replaced. You can’t.'),
        ],
        next: 'shiftchange',
      },
      shiftchange: {
        scene: 'bay', station: 'brief', time: '7:00 AM',
        say: [
          say('Luis', 'Morning, A shift. Heard you had a kitchen fire and a car fire. Busy one.', 'luis'),
          say('Captain Ruiz', 'Engine is clean and restocked. She’s all yours. Go home, everybody.', 'ruiz'),
          say('Walt', 'See you in three days, Reed. Sleep.', 'walt'),
        ],
        fact: { id: 'pay', title: 'What it pays', text: 'The median pay for firefighters was $59,280 a year ($28.50 an hour) in May 2025. The lowest 10 percent earned under $34,910 and the highest 10 percent over $101,040.', source: SRC.bls },
        next: 'home2',
      },
      home2: {
        scene: 'home', station: 'living', time: '1:30 PM', place: 'Home',
        onEnter() {
          const b = beats.home2;
          b.say[0].text = flag('promiseGolf') ? 'You promised! The putting green. You said.' : flag('calledHome') ? 'You said on the phone you would be home. You’re home! Can we do something?' : 'Dad, you’re awake! Can we do something?';
          b.say[1].text = flag('noteLeft') ? 'Thanks for the note yesterday. Now, what does the hero of Maple Street want to do this afternoon?'
            : flag('earlyBird') ? 'You were gone so early yesterday I didn’t hear the door. What do you want to do with the afternoon?' : 'You slept four hours. What do you want to do with the afternoon?';
          b.choice.options[0].label = flag('promiseGolf') ? 'Keep your promise: putting with Zoe' : 'Take Zoe to the putting green';
        },
        say: [
          say('Zoe', '...', 'zoe'),
          say('Dana', '...', 'dana'),
        ],
        choice: { prompt: 'Your first afternoon off:', options: [
          { label: 'Take Zoe to the putting green', hint: 'Family', effects: { joy: 1, bonds: 2 }, set: { golfZoe: true }, next: 'puttZoe' },
          { label: 'Meet your friend Derek for a putting match', hint: 'Friends', effects: { joy: 2 }, set: { golfDerek: true }, next: 'puttDerek' },
          { label: 'Take a real nap', hint: 'Rest', effects: { energy: 3 }, set: { napped: true }, next: 'nap' },
          { label: 'Fire up the grill for a family barbecue', hint: 'Family', effects: { bonds: 2, joy: 1 }, set: { bbq: true }, next: 'bbq' },
        ] },
      },
      puttZoe: {
        scene: 'golf', station: 'putt', time: '2:30 PM', place: 'Putting green',
        onEnter() { const b = beats.puttZoe; b.say[0].text = flag('promiseGolf') ? 'See? I knew you would remember. Me first after you.' : 'This is the best day off ever. You go first.'; },
        say: [say('Zoe', '...', 'zoe'), me('Watch the line, then roll it smooth. Like this.')],
        task: puttTask('zoe'),
        onLeave() { const s = st(); if (s) s.flags.golfGood = (s.scores.puttZoe || 0) >= 0.6; },
        next: 'ending',
      },
      puttDerek: {
        scene: 'golf', station: 'putt', time: '2:30 PM', place: 'Putting green',
        say: [say('Derek', 'Twenty-four hours awake and you still think you can beat me? Loser buys the coffee.', 'derek'), me('You’re on.')],
        task: puttTask('derek'),
        onLeave() { const s = st(); if (s) s.flags.golfGood = (s.scores.puttDerek || 0) >= 0.6; },
        next: 'ending',
      },
      nap: {
        scene: 'home', station: 'door', time: '2:00 PM',
        say: [
          nar('You lie down on the couch "for a minute." Dana puts a blanket over you.'),
          nar('When you wake up, it’s almost five and something smells like dinner. You feel like a person again.'),
          say('Zoe', 'You snore like the fire truck.', 'zoe'),
        ],
        next: 'ending',
      },
      bbq: {
        scene: 'backyard', station: 'table', time: '5:30 PM', place: 'Backyard',
        say: [
          nar('Burgers again, but this time nobody’s radio is on. String lights, corn, and a long golden evening.'),
          say('Dana', 'It’s nice to have you home on a weeknight.', 'dana'),
          say('Zoe', 'Eli Larson goes to my school. Can I tell him you’re my dad? He told everybody the firefighters saved his kitchen.', 'zoe'),
          me('You can tell him. Tell him his dog was the real hero.'),
        ],
        next: 'ending',
      },
      ending: {
        onEnter() {
          const b = beats.ending, s = st(); if (!s) return;
          const f = s.flags, m = s.meters;
          const fam = f.golfZoe ? (f.promiseGolf ? 'You kept your promise to Zoe, and she will remember that putt for a long time.' : 'An afternoon on the putting green with Zoe turned into the best part of two days.')
            : f.bbq ? 'Burgers in the backyard with Dana and Zoe: the kind of evening this schedule makes possible.'
              : f.napped ? 'You slept the day back into your body. Some days off are for that.'
                : 'A friendly putting match with Derek, and nobody asked you about fires for an hour.';
          const crew = m.bonds >= 8 ? 'At Station 7, the crew feels like family.' : m.bonds >= 6 ? 'Your crew trusts you more after this shift.' : 'You did your job well, and the crew noticed.';
          const rest = m.energy <= 3 ? 'You’re running on empty; tonight, sleep comes first.' : 'Two more days off, then back to the firehouse.';
          b.say[0].text = fam; b.say[1].text = `${crew} ${rest}`;
        },
        say: [nar('...'), nar('...')],
        end: true,
      },
    };

    const report = {
      title: 'A 24-hour shift on Engine 7',
      closing: s => {
        const f = s.flags, m = s.meters;
        const parts = [];
        parts.push(m.bonds >= 7 ? 'You came home with a crew that feels like family' : 'You came home with a job well done');
        parts.push(f.restedWell || f.napped ? 'and enough rest to enjoy it' : 'and tired bones');
        parts.push(f.golfZoe || f.bbq ? ', and you spent your day off with your family.' : f.golfDerek ? ', and a putting match with an old friend.' : '.');
        return parts.join(' ').replace(' ,', ',').replace(' .', '.');
      },
    };
    return { scenes, start: 'wake', beats, cast, report };
  },
};
