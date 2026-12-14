// Commander Sofia Alvarez, 44, commander of a (fictional) international space station: two days aboard.
// Facts come from research/D-careers.md section 9 (NASA, ESA, Wikipedia EMU, Fortune).
import * as THREE from '../../three.js';
import { buildAll } from './scenes.js';
import { V, clamp } from './common.js';

const PI = Math.PI;
const SRC = {
  esa: 'European Space Agency, Daily life (esa.int/Science_Exploration/Human_and_Robotic_Exploration/Astronauts/Daily_life)',
  esaUse: 'European Space Agency (ESA), as summarized in the MyLifeVR research notes',
  exercise: 'NASA, Astronaut exercise (nasa.gov/missions/station/iss-research/astronaut-exercise)',
  facts: 'NASA, Space station facts and figures (nasa.gov/international-space-station/space-station-facts-and-figures)',
  sunrise: 'ESA (15 dawns a day) and NASA space station facts (16 orbits a day)',
  emu: 'Wikipedia, Extravehicular Mobility Unit (en.wikipedia.org/wiki/Extravehicular_Mobility_Unit)',
  select: 'Fortune, Sept 24, 2025 (applicants and class size); NASA Astronaut Selection (training length)',
};
const SAFE = 'Simplified for learning. Real work requires certified training and supervision.';

export default {
  async build(ctx) {
    const W = await buildAll(ctx);
    const { scenes, refs, R, cast, stage } = W;
    const st = () => ctx.state;
    const flag = k => !!(st() && st().flags[k]);
    const meter = k => (st() && st().meters ? st().meters[k] : 5);
    const score = k => (st() && st().scores ? st().scores[k] || 0 : 0);
    const say = (who, text, actor) => ({ who, text, actor });
    const me = text => ({ who: 'me', text });
    const nar = text => ({ who: 'narrator', text });
    const radio = (who, text) => ({ who: `${who} (radio)`, text });

    const L = refs.lab, C = refs.cupola, CN = refs.cupolaN, A = refs.airlock, E = refs.eva;

    // ------------------------------------------------------------ cupola: steering the arm by a guide bead that sits in front of the end effector
    const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
    const parkApproach = V(0.3, -1, -0.2).normalize();
    const dPark = C.eye.distanceTo(C.parkTip), dPre = C.eye.distanceTo(C.preGrapple), dG = C.eye.distanceTo(C.G);
    const captureTask = c => {
      R.finishTweens();
      C.armTo(C.parkTip, parkApproach);
      const tip = C.arm.userData.tipWorld(new THREE.Vector3());
      const p0 = C.toNear(tip), p2 = C.toNear(C.preGrapple), p1 = p0.clone().lerp(p2, 0.5).add(V(0, 0.06, 0));
      const path = [p0, p0.clone().lerp(p1, 0.5).add(V(0, 0.02, 0)), p1, p1.clone().lerp(p2, 0.5).add(V(0.01, 0.01, 0)), p2];
      return c.tasks.trace({
        title: 'Fly the arm', traits: { focus: 0.5, calm: 0.4, hands: 0.2 },
        intro: `Guide the end of the robotic arm toward the ship's grapple pin. Keep your pointer on the glowing bead; the arm follows it. ${SAFE}`,
        path, tolerance: 0.05, speed: 0.05,
        prompt: 'Keep your pointer on the bead. The arm follows it to the ship.',
        onProgress(u, p) {
          const d = dPark + (dPre - dPark) * u;
          _a.subVectors(p, C.eye).normalize().multiplyScalar(d).add(C.eye);
          _b.copy(parkApproach).lerp(C.approachDir, Math.min(1, u * 1.4)).normalize();
          C.armTo(_a, _b);
        },
      });
    };
    const grip = new THREE.Object3D(); grip.position.copy(C.toNear(C.G)); grip.userData.dynamic = true; C.group.add(grip);
    const gripBase = grip.position.clone();
    const grappleTask = c => {
      R.finishTweens();
      C.armTo(C.preGrapple);
      grip.position.copy(gripBase);
      const tired = 10 - meter('energy');
      return c.tasks.hold({
        title: 'Capture', traits: { calm: 0.6, focus: 0.4 },
        intro: `Hold the arm right over the pin while the end effector slides on and its wires close. ${tired >= 5 ? 'Your hands feel heavy today, so take it slowly. ' : ''}${SAFE}`,
        prompt: 'Keep your pointer on the pin until the ring fills.',
        targets: [{ object: grip, radius: 0.045, seconds: clamp(4.2 - meter('skill') * 0.15, 2.8, 4.2), label: 'Grapple pin' }],
        wander: 0.008 + tired * 0.0028,
        onProgress(f) {
          _a.copy(C.preGrapple).lerp(C.G, f);
          _c.subVectors(grip.position, gripBase).multiplyScalar(dG / C.NEAR * (1 - f * 0.7));
          _a.add(_c); C.armTo(_a);
        },
      });
    };

    // ------------------------------------------------------------ evening photos
    const storm = C.features.storm;
    const stormW = storm.getWorldPosition(new THREE.Vector3()), stormNear = C.toNear(stormW);
    const finderRight = new THREE.Vector3().subVectors(stormNear, C.eye).cross(V(0, 1, 0)).normalize();
    const finderPos = (phase, i) => { C.finder.position.copy(stormNear).addScaledVector(finderRight, (1 - phase) * 0.15 * (i % 2 ? 1 : -1)); };

    // ------------------------------------------------------------ spacewalk worksite helpers
    const U = E.ext.userData, unit = E.unit;
    const boltMark = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 6), new THREE.MeshPhongMaterial({ color: 0xb9bec3, shininess: 70 }));
    boltMark.position.copy(E.bolt).sub(E.slot).add(V(0, 0.02, 0)); unit.add(boltMark);
    const boltNew = boltMark.clone(); boltNew.position.copy(boltMark.position); E.newUnit.add(boltNew);
    const seat = new THREE.Object3D(); seat.userData.dynamic = true; E.group.add(seat);
    const seatBase = E.slot.clone().add(V(0, 0.55, 0));
    const stow = E.slot.clone().add(V(-1.1, 0.25, 1.1));
    const tween = (dur, fn, done) => R.tween(dur, fn, done);
    const lerpTo = (obj, to, dur) => { const from = obj.position.clone(), dst = to.clone(); tween(dur, k => obj.position.lerpVectors(from, dst, k * k * (3 - 2 * k))); };

    // ------------------------------------------------------------ beats
    const beats = {
      // ================================================================ DAY 1
      wake: {
        scene: 'node', station: 'bunk', day: 1, time: '6:30 AM', place: 'Crew quarters',
        say: [
          nar('Your sleeping bag is strapped to the wall, so you wake up standing. Or floating. Up and down are just habits here.'),
          say('Ben', 'Morning, Commander. Big day: the cargo ship shows up after lunch, and Kofi is already humming at the arm controls.', 'ben'),
          me('Morning, Ben. Give me a minute to find my socks.'),
        ],
        choice: {
          prompt: 'You have half an hour before the planning call. What first?',
          options: [
            { label: 'Call home', hint: 'It is evening for your family', effects: { bonds: 1, joy: 1 }, set: { calledHome: true }, traits: { people: 0.5 }, next: 'callMorning' },
            { label: 'Breakfast with the crew', hint: 'Coffee through a straw', effects: { bonds: 1, energy: 1 }, set: { breakfast: true }, traits: { people: 0.4 }, next: 'breakfast' },
            { label: 'Review the day’s procedures', hint: 'Get ahead on the checklists', effects: { skill: 1 }, set: { reviewed: true }, traits: { focus: 0.5 }, next: 'review' },
          ],
        },
      },
      callMorning: {
        scene: 'node', station: 'call',
        say: [
          nar('The comm screen links you to home. It is evening there, and the whole family squeezes into the frame.'),
          say('Mateo', 'There she is! Gabe, sit down, you’re blocking your sister.', 'mateo'),
          say('Gabe', 'Mom! Did you see any aliens yet?', 'gabe'),
          me('Only your dad’s cooking, through a camera. Is that pasta?'),
          say('Lucía', 'Is the cargo ship coming today? You said you’d catch it with the giant arm.', 'lucia'),
          me('After lunch. Kofi and I will grab it slowly and carefully. No dramatic catches.'),
          say('Mateo', 'Go do your day. Be careful tomorrow. We love you.', 'mateo'),
        ],
        next: 'dpc',
      },
      breakfast: {
        scene: 'node', station: 'galley',
        say: [
          nar('Breakfast is tortillas, scrambled eggs from a pouch, and coffee through a straw. Crumbs are the enemy: they float into everything.'),
          say('Priya', 'Commander, the lettuce in the plant chamber is doing great. The new seed pillows go in this morning.', 'priya'),
          say('Kofi', 'And after lunch I get to fly the arm on the approach while you do the capture. I’m happy with that split.', 'kofi'),
          me('Same plan as training. Slow is smooth.'),
          say('Ben', 'Pass the hot sauce? Everything tastes a little flat up here.', 'ben'),
        ],
        next: 'dpc',
      },
      review: {
        scene: 'lab', station: 'plan',
        say: [
          nar('You float to the lab laptop and step through today’s procedures: exercise, the plant experiment, and the cargo ship capture.'),
          me('Approach, hold point, capture. Tomorrow, the spacewalk. One checklist at a time.'),
        ],
        fact: { id: 'selection', title: 'Hard to get here', text: 'In NASA’s 2024 selection cycle, more than 8,000 people applied, and 10 candidates were chosen in 2025. Then comes about 2 years of candidate training before anyone can fly.', source: SRC.select },
        next: 'dpc',
      },
      dpc: {
        scene: 'lab', station: 'plan', time: '7:30 AM', place: 'The lab',
        onEnter() { const b = beats.dpc; b.say[2].text = flag('reviewed') ? 'Plant work this morning. Commander, you already read ahead, so the capture brief is quick.' : 'Plant work this morning, then I’m on the camera for the arrival.'; },
        say: [
          nar('Every morning starts with the daily planning conference. The crew gathers around a laptop and talks the day through with the flight control team on the ground.'),
          say('Kofi', 'Ground says the cargo ship is on schedule. Capture after lunch, if all goes well.', 'kofi'),
          say('Priya', '...', 'priya'),
          say('Ben', 'And you’re on the treadmill first, Commander. I’ll take the resistance machine.', 'ben'),
        ],
        fact: { id: 'schedule', title: 'A fixed day', text: 'Space station crews follow a fixed 24-hour schedule, with three meals a day and some free time before bed.', source: SRC.esa },
        next: 'exercise',
      },
      exercise: {
        scene: 'lab', station: 'treadmill', time: '8:30 AM',
        say: [
          nar('Running in space means strapping in. A harness pulls you down onto the belt, or you would drift off with your first step.'),
          say('Ben', 'My turn on the resistance machine. Squats up here still count, Commander.', 'ben'),
        ],
        task: c => {
          let off = 0;
          return c.tasks.timing({
            title: 'Treadmill run', traits: { hands: 0.3, calm: 0.3 },
            intro: 'Find your rhythm on the treadmill. Press when the marker reaches the bright zone, one step at a time.',
            beats: 6, period: 1.5, window: 0.45, action: 'Step',
            prompt: 'Press when the marker reaches the bright zone.',
            cue(phase, i, dt) { off = (off + dt * 1.1) % 0.24; L.marks.position.z = 1.55 + off; },
          });
        },
        fact: { id: 'exercise', title: 'About two hours a day', text: 'On the International Space Station, astronauts exercise about 2 hours a day, using a resistance machine, a treadmill and an exercise bike.', source: SRC.exercise },
        next: 'plants',
      },
      plants: {
        scene: 'lab', station: 'plants', time: '10:00 AM',
        say: [
          say('Priya', 'This chamber grows lettuce for our experiment. The seeds come in little pillows, and each pillow goes in the slot with its number.', 'priya'),
          say('Priya', 'Then a little water through the port on the side. Water doesn’t pour up here, so we push it in gently with the syringe.', 'priya'),
        ],
        task: c => c.tasks.place({
          title: 'Plant the seed pillows', traits: { hands: 0.5, focus: 0.3 },
          intro: 'Put each numbered seed pillow in its matching slot at the front of the chamber, then bring the syringe to the water port.',
          prompt: 'Pick up a pillow, then select its slot.',
          items: [
            { object: L.newPillows[0], label: 'Seed pillow 1', slot: 's1', why: 'Pillow 1 goes in slot 1. Check the number tags.' },
            { object: L.newPillows[1], label: 'Seed pillow 2', slot: 's2', why: 'Pillow 2 goes in slot 2. Check the number tags.' },
            { object: L.newPillows[2], label: 'Seed pillow 3', slot: 's3', why: 'Pillow 3 goes in slot 3. Check the number tags.' },
            { object: L.syringe, label: 'Water syringe', slot: 'port', why: 'The syringe goes to the blue water port on the side of the chamber.' },
          ],
          slots: [
            { id: 's1', pos: L.frontSlots[0].toArray(), label: 'Slot 1' },
            { id: 's2', pos: L.frontSlots[1].toArray(), label: 'Slot 2' },
            { id: 's3', pos: L.frontSlots[2].toArray(), label: 'Slot 3' },
            { id: 'port', pos: L.port.toArray(), label: 'Water port' },
          ],
          snap(it, sl, obj) {
            obj.getWorldPosition(_a); const o = it.object; if (o.parent) o.parent.worldToLocal(_a);
            o.position.copy(_a);
            if (sl.id === 'port') { o.rotation.set(0, 0, PI / 2); o.position.x += 0.09; } else o.rotation.set(0, 0, 0);
          },
        }),
        fact: { id: 'oxygen', title: 'What one person needs', text: 'Each crew member uses about 0.9 kg (2 lb) of oxygen and drinks about 2.7 kg (6 lb) of water a day.', source: SRC.esaUse },
        next: 'arrival',
      },
      arrival: {
        scene: 'cupola', station: 'arm', time: '1:00 PM', place: 'The cupola',
        onEnter() { C.S.setArrive(0); tween(24, k => C.S.setArrive(k)); },
        say: [
          nar('From the cupola, Earth fills the windows. Below you, a small bright shape grows into a cargo ship, closing in very slowly.'),
          say('Kofi', 'It will stop and hold right there, close to the station, and wait for us. Then we reach out and grab it.', 'kofi'),
          me('Copy. The arm is ready.'),
        ],
        fact: { id: 'orbit', title: 'Around the world in 90 minutes', text: 'The International Space Station circles Earth about every 90 minutes, 16 times a day, at about 5 miles per second. The cargo ship has to match that speed exactly.', source: SRC.facts },
        next: 'capture',
      },
      capture: {
        scene: 'cupola', station: 'arm',
        say: [say('Kofi', 'Your turn, Commander. Guide the end of the arm along the line to the pin on the ship.', 'kofi')],
        task: captureTask,
        next: 'grapple',
      },
      grapple: {
        scene: 'cupola', station: 'arm',
        say: [say('Kofi', 'Good. Now hold it right on the pin while the snares close. Steady...', 'kofi')],
        task: grappleTask,
        set: { smoothCapture: false },
        onLeave() { const s = st(); if (s) s.flags.smoothCapture = score('grapple') >= 0.75; },
        next: 'social',
      },
      social: {
        scene: 'node', station: 'galley', time: '4:00 PM', place: 'The galley',
        onEnter() { beats.social.say[1].text = flag('smoothCapture') ? 'Nice capture, Commander. Smooth as anything.' : 'We got it. A little wobbly at the end, but we got it. That’s what counts.'; },
        say: [
          nar('Capture complete. A few hours later the ship is bolted to the station and its hatch is open. It smells like a new car and, somehow, oranges.'),
          say('Kofi', '...', 'kofi'),
          say('Priya', 'Fresh fruit! There are six oranges in this bag. Six!', 'priya'),
        ],
        choice: {
          prompt: 'There’s an hour before dinner.',
          options: [
            { label: 'Share the oranges with everyone', hint: 'A small party', effects: { bonds: 2, joy: 1 }, set: { sharedFruit: true }, traits: { people: 0.6 }, next: 'fruit' },
            { label: 'Help Priya with her plant photos', hint: 'Science needs a lamp holder', effects: { bonds: 1, skill: 0.5 }, set: { helpedPriya: true }, traits: { focus: 0.4, people: 0.2 }, next: 'helpPriya' },
            { label: 'Rehearse the spacewalk with Ben', hint: 'Walk through it once more', effects: { skill: 1 }, set: { rehearsed: true }, traits: { focus: 0.5, calm: 0.3 }, next: 'rehearse' },
          ],
        },
      },
      fruit: {
        scene: 'node', station: 'galley',
        say: [
          nar('You peel an orange slowly. Drops of juice drift away like tiny planets, and Ben chases them down with a straw.'),
          say('Ben', 'Best thing I’ve eaten in three months. Don’t tell the food team.', 'ben'),
          say('Kofi', 'Where I grew up, you share fruit with the people you trust. Thank you, Commander.', 'kofi'),
        ],
        next: 'evening',
      },
      helpPriya: {
        scene: 'lab', station: 'plants',
        say: [
          say('Priya', 'Can you hold the lamp while I take the pictures? The team on the ground measures every leaf.', 'priya'),
          nar('For half an hour you float upside down over the chamber, holding the lamp steady while Priya photographs each plant from three sides.'),
          say('Priya', 'That’s the whole set. You just made science happen, Commander.', 'priya'),
        ],
        next: 'evening',
      },
      rehearse: {
        scene: 'airlock', station: 'suits',
        say: [
          say('Ben', 'Okay. Out the hatch, I lead, you follow. Tethers first, always.', 'ben'),
          me('At the worksite: tether to the handrail, take the tool, release the connectors, back out the bolt, lift the old unit. Then Kofi brings the new one on the arm.'),
          say('Ben', 'Then we drive the bolt and come home. You’ve got it. Tomorrow will feel familiar.', 'ben'),
        ],
        next: 'evening',
      },
      evening: {
        scene: 'node', station: 'galley', time: '7:00 PM',
        onEnter() {
          beats.evening.say[1].text = flag('sharedFruit') ? 'Movie night in the node, if anyone’s in. I saved the last orange slice for the occasion.'
            : flag('rehearsed') ? 'Enough checklists for one day, Commander. Movie night, if you’re in.' : 'Movie night in the node, if anyone’s in. It’s an old space movie with very wrong physics.';
        },
        say: [
          nar('Dinner is done and the day’s work is logged. The evening is yours.'),
          say('Ben', '...', 'ben'),
        ],
        choice: {
          prompt: 'How do you spend the evening?',
          options: [
            { label: 'Photograph Earth from the cupola', hint: 'Look for storms, rivers and islands', effects: { joy: 1 }, set: { photographed: true }, traits: { focus: 0.4 }, next: 'photo1' },
            { label: 'Movie night with the crew', hint: 'Popcorn does not float well', effects: { bonds: 2, energy: -1 }, set: { movie: true }, traits: { people: 0.5 }, next: 'movie' },
            { label: 'Write a letter home', hint: 'They’ll read it at breakfast', effects: { bonds: 1, joy: 1 }, set: { wroteHome: true }, traits: { calm: 0.3, people: 0.2 }, next: 'letter' },
          ],
        },
      },
      photo1: {
        scene: 'cupola', station: 'photo', time: '7:30 PM',
        say: [nar('Scientists on the ground love photos of Earth: storms, rivers, coastlines. You grab the camera and float into the cupola.')],
        task: c => c.tasks.find({
          title: 'Earth photos', traits: { focus: 0.5 },
          intro: 'Find three features worth a photo: look for shapes that clouds alone don’t make.',
          prompt: 'Select the features you want to photograph.',
          count: 3, time: 30,
          targets: [
            { object: C.features.storm, label: 'Storm spiral', why: 'A storm spiral. Weather scientists love these.' },
            { object: C.features.delta, label: 'River delta', why: 'A river delta, branching into the sea.' },
            { object: C.features.islands, label: 'Island chain', why: 'A chain of small islands.' },
            { object: C.features.reef, label: 'Atoll lagoon', why: 'A ring of reef around a lagoon.' },
          ],
          decoys: [
            { object: C.features.clouds, label: 'Clouds', why: 'Just a bank of clouds. Pretty, but there’s nothing under it to see.' },
            { object: C.features.clouds2, label: 'Clouds', why: 'Just a bank of clouds. Pretty, but there’s nothing under it to see.' },
          ],
        }),
        next: 'photo2',
      },
      photo2: {
        scene: 'cupola', station: 'photo',
        onEnter() { finderPos(1, 0); C.finder.lookAt(C.eye); },
        say: [nar('The storm spiral is the best one. Hold the camera steady and take the shot when the storm is centered in the frame.')],
        task: c => c.tasks.timing({
          title: 'Steady shot', traits: { calm: 0.4, focus: 0.3 },
          intro: 'The frame drifts a little as you float. Press when the marker reaches the bright zone: that is when the storm is centered.',
          beats: 4, period: 2.2, window: 0.5, action: 'Shoot',
          cue(phase, i) { finderPos(phase, i); },
          onHit() { ctx.audio.sfx('beep', { gain: 0.25 }); },
        }),
        next: 'night',
      },
      movie: {
        scene: 'nodeN', station: 'galley', time: '7:30 PM',
        say: [
          nar('The crew floats around a laptop strapped to the table. On screen, a spaceship roars past, and everyone laughs: there’s no sound in a vacuum.'),
          say('Kofi', 'Wrong, wrong, all wrong. I love it.', 'kofi'),
          say('Priya', 'Shh, this is the best part.', 'priya'),
          say('Ben', 'Commander, you’re drifting in front of the screen again.', 'ben'),
        ],
        next: 'night',
      },
      letter: {
        scene: 'nodeN', station: 'bunk', time: '7:30 PM',
        say: [
          nar('You tuck into your sleep station and write to the family on the laptop: about the oranges, the cargo ship, and clouds that look like spilled milk.'),
          me('Lucía, today I caught a spaceship. Gabe, no aliens yet. Mateo, save me some of that pasta.'),
          nar('You send it. It will be waiting when they wake up.'),
        ],
        next: 'night',
      },
      night: {
        scene: 'nodeN', station: 'bunk', time: '10:30 PM', place: 'Crew quarters',
        say: [
          nar('The station lights dim for the night. Tomorrow is the spacewalk.'),
          say('Ben', 'Get some sleep, Commander. See you at the airlock.', 'ben'),
        ],
        choice: {
          prompt: 'Bedtime?',
          options: [
            { label: 'Watch one more sunrise from the cupola', hint: 'Beautiful, but you’ll be tired', effects: { energy: -2, joy: 2 }, set: { stayedUp: true }, traits: { calm: 0.2 }, next: 'sunrise' },
            { label: 'Zip into your sleeping bag', hint: 'Rested for the spacewalk', effects: { energy: 2 }, set: { slept: true }, next: 'sleep' },
          ],
        },
      },
      sunrise: {
        scene: 'cupolaN', station: 'window', time: '11:00 PM', place: 'The cupola',
        onEnter() { CN.S.setSunrise(0); tween(30, k => CN.S.setSunrise(k)); },
        say: [
          nar('The cupola is dark and quiet. Below, the night side of Earth slides past. Then a thin line of orange spreads slowly along the edge of the planet.'),
          me('Another one. That never gets old.'),
        ],
        fact: { id: 'sunrises', title: 'Sunrise, again', text: 'Space station crews see about 15 or 16 sunrises a day: ESA counts 15 dawns, and NASA says the station makes 16 orbits a day.', source: SRC.sunrise },
        next: 'day2',
      },
      sleep: {
        scene: 'nodeN', station: 'bunk',
        say: [nar('You zip the bag up to your chin, tuck your arms in so they don’t float up, and switch off the light. The fans hum. You’re asleep in minutes.')],
        next: 'day2',
      },

      // ================================================================ DAY 2
      day2: {
        scene: 'node', station: 'call', day: 2, time: '6:00 AM', place: 'Crew quarters',
        onEnter() {
          const b = beats.day2;
          b.say[1].text = flag('wroteHome') ? 'We read your letter at breakfast! Gabe wants to know if the orange planets tasted good. Good luck on your spacewalk, Mom!' : 'Good luck on your spacewalk, Mom! Wave at us when you go over.';
          b.say[2].text = flag('calledHome') ? 'I told my whole class you called from space. They think I’m lying.' : 'Bring me a space rock! A small one is fine.';
          b.say[4].text = flag('stayedUp') ? 'You yawn halfway through. That extra sunrise is going to cost you today.' : 'You feel rested and clear. Good. Today needs it.';
        },
        say: [
          nar('A recorded video message from home is waiting on the screen.'),
          say('Lucía', '...', 'lucia'),
          say('Gabe', '...', 'gabe'),
          say('Mateo', 'Be careful out there. Tethers on, every time. We’re proud of you.', 'mateo'),
          nar('...'),
        ],
        next: 'suitup',
      },
      suitup: {
        scene: 'airlock', station: 'suits', time: '7:30 AM', place: 'The airlock',
        say: [
          nar('Getting ready takes hours. You and Ben have already breathed pure oxygen to clear nitrogen from your blood. Now Priya helps you into the suit, piece by piece.'),
          say('Priya', 'Same order as always, Commander. Cooling garment first, helmet last.', 'priya'),
        ],
        fact: { id: 'suit', title: '4.3 psi', text: 'A NASA spacesuit runs at only 4.3 psi, much lower pressure than the station’s air, so astronauts breathe pure oxygen beforehand to avoid the bends.', source: SRC.emu },
        task: c => c.tasks.sequence({
          title: 'Suit up', traits: { hands: 0.4, focus: 0.4 },
          intro: `Put the suit on in order: cooling garment, lower torso, upper torso with its cooling umbilical, comm cap, then gloves and helmet. ${SAFE}`,
          steps: [
            { object: A.P.lcvg, label: 'Cooling garment', why: 'The cooling garment goes on first, next to your skin. Its water tubes keep you from overheating.' },
            { object: A.P.lta, label: 'Lower torso (pants and boots)', why: 'The pants and boots go on before the hard upper torso.' },
            { object: A.P.hut, label: 'Upper torso and cooling umbilical', why: 'The hard upper torso comes next. You connect the cooling umbilical, then lock the body seal.' },
            { object: A.P.cap, label: 'Comm cap', why: 'The comm cap goes on before the helmet, so you can hear and talk.' },
            { object: A.P.helmet, label: 'Gloves and helmet', why: 'Gloves and helmet lock on last. Then the suit pressurizes.' },
          ],
          showNext: flag('rehearsed'),
          onStep(i) { const k = ['lcvg', 'lta', 'hut', 'cap', 'helmet'][i]; A.P[k].visible = false; ctx.audio.sfx('clink', { gain: 0.35 }); },
        }),
        next: 'checks',
      },
      checks: {
        scene: 'airlock', station: 'hatch', time: '9:00 AM',
        say: [say('Ben', 'Suit check is good. Tethers, then we depress the airlock. Nice and slow.', 'benE')],
        task: c => c.tasks.sequence({
          title: 'Airlock checks', traits: { focus: 0.5, calm: 0.3 },
          intro: `Clip your safety tether, pump the air out of the airlock, then open the outer hatch. ${SAFE}`,
          steps: [
            { object: A.tether, label: 'Safety tether', why: 'The safety tether clips on first. You never go out unclipped.' },
            { object: A.panel, label: 'Depress the airlock', why: 'Once the tethers are on, the air is pumped out slowly.' },
            { object: A.outer.group, label: 'Outer hatch', why: 'The outer hatch opens last, once the airlock is empty of air.' },
          ],
          onStep(i) {
            if (i === 1) ctx.audio.sfx('beep', { gain: 0.3 });
            if (i === 2) tween(5, k => A.outer.setOpen(k * k * (3 - 2 * k)));
          },
        }),
        next: 'exit',
      },
      exit: {
        scene: 'eva', station: 'hatch', time: '9:30 AM', place: 'Outside the station',
        onEnter() { beats.exit.say[2].text = flag('rehearsed') ? 'Copy. Just like we walked it through yesterday.' : 'Copy. Heading for the worksite.'; },
        say: [
          nar('You float out of the hatch, and there is nothing between you and the Earth but your visor. It’s huge, blue and very quiet.'),
          say('Ben', 'Breathe, Commander. Look at the station, not the planet. Hand over hand, tether clipped.', 'benE'),
          me('...'),
        ],
        next: 'remove',
      },
      remove: {
        scene: 'eva', station: 'worksite', time: '10:30 AM',
        say: [
          say('Ben', 'There’s the failed pump unit. Let’s take it out.', 'benE'),
          radio('Kofi', 'The arm has the new unit ready whenever you are.'),
        ],
        task: c => c.tasks.sequence({
          title: 'Remove the failed unit', traits: { hands: 0.6, focus: 0.3 },
          intro: `Tether to the handrail, take the tool, release the fluid connectors, back out the bolt, then lift the unit out. ${SAFE}`,
          showNext: flag('rehearsed'),
          steps: [
            { object: E.hook, label: 'Local tether to the handrail', why: 'Clip your local tether to the handrail first, so both hands are free to work.' },
            { object: E.tool, label: 'Pistol-grip tool', why: 'Take the tool next. The connectors and the bolt need your tethered hands and the tool.' },
            { object: E.conn, label: 'Release the fluid connectors', why: 'Release the fluid connectors before the bolt, so nothing pulls on them.' },
            { object: boltMark, label: 'Back out the bolt', why: 'Back the bolt out once the connectors are free.' },
            { object: unit, label: 'Lift the old unit out', why: 'The unit only comes out after the bolt is backed out.' },
          ],
          onStep(i) {
            if (i === 0) lerpTo(E.hook, E.railPt, 1.5);
            if (i === 1) lerpTo(E.tool, E.bolt.clone().add(V(0.25, 0.25, 0.2)), 2);
            if (i === 2) tween(1.2, k => { E.conn.rotation.x = k * PI / 2; E.conn.position.y = 0.25 + k * 0.04; });
            if (i === 3) { lerpTo(E.tool, E.bolt.clone().add(V(0, 0.2, 0)), 1); tween(2.5, k => { boltMark.position.y = E.bolt.y - E.slot.y + 0.02 + k * 0.05; }); ctx.audio.sfx('clink', { gain: 0.3 }); }
            if (i === 4) { lerpTo(E.tool, E.toolHome, 1.5); tween(4, k => U.setUnit(k * k * (3 - 2 * k))); }
          },
        }),
        next: 'swap',
      },
      swap: {
        scene: 'eva', station: 'worksite',
        onEnter() {
          R.finishTweens();
          lerpTo(unit, stow, 6);
          E.placeNew(E.newFrom); E.armToUnit();
          const from = E.newFrom.clone();
          tween(9, k => { const s = k * k * (3 - 2 * k); _b.lerpVectors(from, E.newAbove, s); E.placeNew(_b); E.armToUnit(); });
        },
        say: [
          say('Ben', 'I’ve got the old one. Here comes the new unit on the arm.', 'benE'),
          radio('Kofi', 'Moving slowly. It’s all yours, Commander.'),
        ],
        task: c => {
          R.finishTweens();
          E.placeNew(E.newAbove); E.armToUnit();
          seat.position.copy(seatBase);
          const tired = 10 - meter('energy');
          return c.tasks.hold({
            title: 'Seat the new unit', traits: { calm: 0.5, hands: 0.4 },
            intro: `${tired >= 5 ? 'Your arms are tired, and the gloves fight every move. ' : ''}Guide the new unit down into its slot, then hold the tool on the bolt while it drives home. ${SAFE}`,
            prompt: 'Keep your pointer on the target until the ring fills.',
            targets: [
              { object: seat, radius: 0.08, seconds: clamp(4 - meter('skill') * 0.12, 2.8, 4), label: 'Unit guide' },
              { object: boltNew, radius: 0.06, seconds: clamp(3.4 - meter('skill') * 0.1, 2.4, 3.4), label: 'Bolt' },
            ],
            wander: (0.012 + tired * 0.006) * (flag('rehearsed') ? 0.8 : 1),
            onProgress(f, k) {
              if (k === 0) {
                const s = clamp(f * 2, 0, 1);
                _b.lerpVectors(E.newAbove, E.slot, s);
                _c.subVectors(seat.position, seatBase).multiplyScalar(1 - s); _b.add(_c);
                E.placeNew(_b); E.armToUnit();
              } else {
                E.placeNew(E.slot); E.armToUnit();
                E.tool.position.copy(E.bolt).add(V(0, 0.2, 0));
                boltNew.rotation.y = f * 12;
              }
            },
          });
        },
        set: { swapGood: false },
        onLeave() { const s = st(); if (s) s.flags.swapGood = score('swap') >= 0.7; E.placeNew(E.slot); },
        next: 'earth',
      },
      earth: {
        scene: 'eva', station: 'view', time: '1:00 PM',
        onEnter() {
          const b = beats.earth;
          b.say[0].text = flag('photographed') ? 'The job is done. Below you, a storm spiral turns over the ocean, like the one you photographed last night.' : 'The job is done. Below you, white clouds swirl over a deep blue ocean.';
          b.say[1].text = flag('swapGood') ? 'Clean work, Commander. The ground team is cheering. Take a minute. You earned it.' : 'It fought us, but it’s in and the pump is running. Take a minute before we head in.';
          b.say[2].text = flag('stayedUp') ? 'I watched a sunrise through the cupola last night. Out here, it’s something else entirely.' : 'I’ve seen it from the cupola a hundred times. Out here, it’s something else entirely.';
        },
        say: [nar('...'), say('Ben', '...', 'benE'), me('...')],
        fact: { id: 'habitation', title: 'Always someone home', text: 'People have lived on the International Space Station continuously since November 2000.', source: SRC.facts },
        next: 'ingress',
      },
      ingress: {
        scene: 'airlock', station: 'hatch', time: '3:00 PM', place: 'The airlock',
        say: [
          nar('Back inside, the outer hatch closes and air slowly flows back into the airlock. Priya’s voice comes over the radio: welcome home.'),
          say('Ben', 'How do your hands feel?', 'benE'),
          me('Like I’ve been squeezing tennis balls all day. Worth it.'),
        ],
        next: 'ending',
      },
      ending: {
        scene: 'node', station: 'galley', time: '7:00 PM', place: 'The galley',
        onEnter() {
          const b = beats.ending, s = st(); if (!s) return;
          const f = s.flags, m = s.meters;
          b.say[0].text = m.bonds >= 8 ? 'Dinner turns into a small party. Kofi tells the capture story three times, and it gets better every time.' : 'Dinner is quiet and happy. Everyone is tired in the good way.';
          b.say[1].text = f.sharedFruit ? 'There are no oranges left, but somebody found a bag of dried mangoes. Nobody asks where it came from.'
            : f.helpedPriya ? 'The ground team sent back a note on Priya’s plant photos: the best set yet.'
              : f.rehearsed ? 'Ben raises his drink pouch: to checklists, and to walking it through the day before.' : 'Ben raises his drink pouch: to the pump unit, and to coming home.';
          b.say[2].text = m.energy <= 3 ? 'You’re exhausted. Tonight, the sleeping bag wins early.' : 'Later you’ll call home and tell them all about it.';
        },
        say: [nar('...'), nar('...'), nar('...')],
        end: true,
      },
    };

    // Re-stage people when a beat stays in the same scene (a scene change stages them during the fade).
    for (const [id, b] of Object.entries(beats)) {
      const own = b.onEnter;
      b.onEnter = () => {
        const s = st(), path = s && s.path, prev = path && path.length > 1 ? beats[path[path.length - 2]] : null;
        if (prev && prev.scene === b.scene) { R.finishTweens(); stage(id, b.scene); }
        if (own) own();
      };
    }

    const report = {
      title: 'Two days aboard the station',
      closing: s => {
        const f = s.flags, m = s.meters;
        const a = f.swapGood ? 'You led a clean spacewalk' : 'You finished a tough spacewalk';
        const b = f.smoothCapture ? ', caught a cargo ship smoothly' : ', caught a cargo ship';
        const c = m.bonds >= 7 ? ', and your crew feels like family.' : f.wroteHome || f.calledHome ? ', and you stayed close to your family from orbit.' : '.';
        return a + b + c;
      },
    };
    void scenes;
    return { scenes, start: 'wake', beats, cast, report };
  },
};
