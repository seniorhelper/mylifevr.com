// Captain James Okafor, 45, airline captain: a flying day with a layover, and the next morning's gusty landing at home.
// Facts come from research/D-careers.md section 4 (BLS Occupational Outlook Handbook, Airline and Commercial Pilots).
// Educational only: this is not flight training.
import * as THREE from '../../three.js';
import { buildAll } from './scenes.js';
import { callout } from './tasks.js';
import { dockTape } from './displays.js';
import { V, PI, clamp, lerp, smooth, basic, dyn } from './common.js';

const SRC = 'U.S. Bureau of Labor Statistics, Occupational Outlook Handbook: Airline and Commercial Pilots (bls.gov/ooh/transportation-and-material-moving/airline-and-commercial-pilots.htm)';
const SAFE = 'Simplified for learning. Real work requires certified training and supervision. Use the aircraft’s AFM/POH checklist.';
const DEG = PI / 180, FT = 0.3048, GS = Math.tan(3 * DEG);

export default {
  async build(ctx) {
    const W = await buildAll(ctx);
    const { scenes, refs, R, cast, ck, out } = W;
    const st = () => ctx.state;
    const flag = k => !!(st() && st().flags[k]);
    const meter = k => (st() && st().meters ? st().meters[k] : 5);
    const ramp = refs.ramp;

    // ------------------------------------------------------------ flight deck extras
    // A head-up flight path marker for the gusty approach (steady, never blinking).
    const hudM = basic(0x9fe8b0, { transparent: true, opacity: 0.9, depthWrite: false });
    const fpm = dyn('fpm');
    fpm.add(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 28), hudM));
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.008, 0.004), hudM); w.position.x = s * 0.087; fpm.add(w); }
    { const f = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.04, 0.004), hudM); f.position.y = 0.045; fpm.add(f); }
    fpm.position.set(-0.9, 1.0, -3.0); fpm.visible = false; ck.group.add(fpm);
    const FPM0 = fpm.position.clone();

    // flight-deck look per beat: levers and outside pose (run from beat onEnter hooks)
    const gust = { on: false, amp: 0 };
    const deck = {
      gate(dz = 0) { ck.setThrust(0); ck.setFlap(0); ck.setGear(1); ck.setBeacon(false); out.setGate(dz); fpm.visible = false; },
      roll() { ck.setThrust(0.05); ck.setFlap(0.3); ck.setGear(1); ck.setBeacon(true); out.setSway(0); out.pose(280, 0, 0, 0, 0, 0); },
      approach(E = 5800) { ck.setThrust(0.35); ck.setFlap(1); ck.setGear(1); ck.setBeacon(true); out.setSway(0); out.pose(E, out.glide(E), 0, 0, 2 * DEG, 0); },
      gust(E = 5800) { ck.setThrust(0.4); ck.setFlap(1); ck.setGear(1); ck.setBeacon(true); out.pose(E, out.glide(E), 6, 5 * DEG, 2 * DEG, 0); },
    };
    // gentle crosswind rocking on the gusty day: about 0.2 Hz, at most 1.4 degrees of roll
    { const base = scenes.ckGust.update;
      scenes.ckGust.update = (dt, t) => { base(dt, t); if (gust.on) out.setSway(Math.sin(t * 1.26) * gust.amp + Math.sin(t * 0.7 + 1) * gust.amp * 0.4); }; }
    // the cruise set turns slowly during the weather deviation
    const cruiseSet = out.sets.cruise;

    const spdTape = dockTape('spd', { min: 0, max: 200, minor: 5, major: 20, marks: [{ v: 80, text: '80' }, { v: 135, text: 'V1' }, { v: 145, text: 'VR' }] });
    const raTape = dockTape('ra', { min: 0, max: 700, minor: 10, major: 100, marks: [{ v: 500, text: '500' }, { v: 200, text: 'MIN' }, { v: 30, text: 'FLARE' }] });

    // takeoff roll: airspeed 30 -> 170 kt over 36 s; rotate after VR and lift off
    const takeoffTask = c => callout(c, {
      title: 'Takeoff callouts', traits: { focused: 0.6, calm: 0.3 },
      intro: `Grace is flying this leg; you watch the airspeed and make the calls. Press Call as the speed tape reaches 80 knots, V1 (the go/no-go decision speed), then VR (rotate). ${SAFE}`,
      dur: 36, curve: k => 30 + 140 * k, tape: spdTape, span: 60, tol: 3, okTol: 6,
      marks: [
        { v: 80, call: 'Eighty knots', why: 'A check that both airspeed indicators agree.' },
        { v: 135, call: 'V1', why: 'Past V1 the takeoff continues.' },
        { v: 145, call: 'Rotate', why: 'The pilot flying raises the nose.' },
      ],
      prompt: 'Watch the tape; press Call on the mark.', action: 'Call',
      onValue(v, k) {
        ck.setTape('speed', v, 60);
        const dist = 18.5 * (30 * k + 70 * k * k);
        const pitch = k > 0.82 ? Math.min(8, (k - 0.82) / 0.1 * 8) * DEG : 0;
        const h = k > 0.9 ? Math.pow((k - 0.9) / 0.1, 2) * 15 : 0;
        out.pose(280 - dist, h, 0, 0, pitch, 0);
      },
      onMark(i) { if (i === 2) { const g = R.people.grace; if (g) g.p.setExpression('focus'); } },
    });
    // flare: radio altitude 620 -> 0 ft over 34 s
    const flareTask = (id, gusty) => c => callout(c, {
      title: gusty ? 'Crosswind flare' : 'The flare', traits: { focused: 0.5, calm: 0.4 },
      intro: gusty
        ? `You are flying. Call 500, Minimums and Flare from the radio altimeter. In the flare the crab comes out so the wheels touch down straight. ${SAFE}`
        : `You are flying the landing. Call 500, Minimums and Flare as the radio altimeter counts down. At Flare the nose comes up a little and the descent slows. ${SAFE}`,
      dur: 34, curve: k => 620 * (1 - k), tape: raTape, span: 260, tol: 12, okTol: 28,
      marks: [
        { v: 500, call: 'Five hundred', why: 'A last check that the approach is stable.' },
        { v: 200, call: 'Minimums', why: 'Runway in sight, so the landing continues.' },
        { v: 30, call: 'Flare', why: 'Raise the nose gently; power to idle.' },
      ],
      prompt: 'Press Call at each altitude.', action: 'Call',
      onValue(ft, k) {
        ck.setTape('ra', ft, 250);
        const h = ft * FT, E = h / GS;
        const pitch = (2 + (ft < 30 ? (30 - ft) / 30 * 3 : 0)) * DEG;
        if (gusty) out.pose(E, h, 6 * Math.min(1, ft / 200), 5 * DEG * Math.min(1, ft / 60), pitch, 0);
        else out.pose(E, h, 0, 0, pitch, 0);
        if (ft < 30) ck.setThrust(0.35 * ft / 30);
        if (gusty) gust.amp = 0.007 + 0.007 * Math.min(1, ft / 300);
        if (k >= 1) { ck.setTape('ra', null); gust.on = false; out.setSway(0); }
      },
    });
    const approachPath = [[-1.0, 1.12, -3.2], [-0.88, 1.06, -3.2], [-0.77, 1.0, -3.2], [-0.69, 0.95, -3.2], [-0.64, 0.91, -3.2]];
    const detourPath = [[-0.8, 1.08, -3.4], [-1.1, 1.07, -3.4], [-1.38, 1.03, -3.4], [-1.43, 0.97, -3.4], [-1.2, 0.93, -3.4], [-0.85, 0.92, -3.4]];

    // ------------------------------------------------------------ the beats
    const say = (who, text, actor, anim) => ({ who, text, actor, anim });
    const me = text => ({ who: 'me', text });
    const nar = text => ({ who: 'narrator', text });
    const stageNow = (beat, scene) => W.stage(beat, scene);
    const beats = {
      // ================= DAY 1: a three-leg day, then a layover =================
      wake: {
        scene: 'homeD', station: 'kitchen', day: 1, time: '5:40 AM', place: 'Home',
        set: { unstable: false, ateBreakfast: false, helpedTheo: false, earlyBird: false, wentAround: false, cityDinner: false, gym: false, calledHome: false, lateDinner: false, slept: false },
        say: [
          nar('Your report time at the airport is 7:00. The roller bag has been by the door since last night.'),
          say('Nora', 'Coffee’s on. Where does the schedule send you tonight?', 'nora'),
          me('A layover downtown in a city I’ve seen mostly from a hotel window. Back tomorrow afternoon.'),
          say('Theo', 'Dad, my physics quiz is on the four forces of flight. Can you check my notes?', 'theo'),
          say('Ada', 'He’s been on page one for twenty minutes.', 'ada'),
        ],
        choice: { prompt: 'You have about twenty minutes before you drive to the airport.', options: [
          { label: 'Sit down for breakfast with everyone', hint: 'Family', effects: { bonds: 1, joy: 1 }, set: { ateBreakfast: true }, next: 'breakfast' },
          { label: 'Help Theo with the four forces', hint: 'Family', effects: { bonds: 1, skill: 1 }, set: { helpedTheo: true }, next: 'theo' },
          { label: 'Leave early to beat traffic and read the weather', hint: 'Work', effects: { skill: 1, energy: -1 }, set: { earlyBird: true }, next: 'early' },
        ] },
      },
      breakfast: {
        scene: 'homeD', station: 'kitchen',
        say: [
          nar('Eggs, toast, and everyone at the same table for once.'),
          say('Ada', 'Bring me something from the hotel. The little soaps count.', 'ada'),
          say('Nora', 'Text when you land. Both times.', 'nora'),
          me('Both times. I promise.'),
        ],
        next: 'brief',
      },
      theo: {
        scene: 'homeD', station: 'kitchen',
        onEnter() { stageNow('theo', 'homeD'); },
        say: [
          me('Lift up, weight down, thrust forward, drag back. Takeoff is just making lift beat weight.'),
          say('Theo', 'So the wing makes lift because of the shape and the angle?', 'theo'),
          me('Shape, angle and speed. That’s why we need a long runway to get fast enough.'),
          say('Theo', 'Okay. I get it now. Thanks, Dad.', 'theo'),
        ],
        next: 'brief',
      },
      early: {
        scene: 'homeD', station: 'door',
        onEnter() { stageNow('early', 'homeD'); },
        say: [
          me('I want to get in early and look at the weather on the route. See you tomorrow.'),
          say('Nora', 'Fly safe. Text me from the hotel.', 'nora'),
          nar('Theo waves his notebook from the table. You’re on the road by 5:50.'),
        ],
        next: 'brief',
      },
      brief: {
        scene: 'ramp', station: 'brief', time: '7:10 AM', place: 'The airport ramp',
        onEnter() {
          beats.brief.say[0].text = flag('earlyBird')
            ? 'Morning, Captain. Somebody beat me to the weather briefing again.'
            : 'Morning, Captain. Weather’s printed, the plane’s at the gate, and the cabin crew is boarding supplies.';
        },
        say: [
          say('Grace', '...', 'grace'),
          me('Morning, Grace. Thunderstorms building along the route this morning?'),
          say('Grace', 'Scattered cells near our cruise level, clear at the destination. I’ll fly the first leg, you take the landing.', 'grace'),
          me('Deal. I’ll do the walkaround while you set up the flight deck.'),
        ],
        fact: { id: 'hours', title: 'Time in the air', text: 'Airline pilots fly about 75 hours a month and work about 150 more hours on other duties.', source: SRC },
        next: 'walkNose',
      },
      walkNose: {
        scene: 'ramp', station: 'nose',
        say: [nar('The walkaround: a slow lap of the airplane, looking for anything out of place before it flies.')],
        task: c => c.tasks.find({
          title: 'Walkaround: the nose', traits: { careful: 0.6 },
          intro: `Find three things to check at the front of the airplane: the nose gear tires, a pitot probe (it measures airspeed), and a static port (it senses outside air pressure). ${SAFE}`,
          targets: [
            { object: ramp.chk.noseTires, label: 'Nose gear tires', why: 'Look for cuts, bulges and good tread. The tires take a hard hit every landing.' },
            { object: ramp.chk.pitot, label: 'Pitot probe', why: 'The probe must be clear and undamaged: a blocked pitot gives a wrong airspeed.' },
            { object: ramp.chk.staticPort, label: 'Static port', why: 'The small flush port must be clean and uncovered, or the altimeter and airspeed read wrong.' },
          ],
          decoys: [
            { object: ramp.decoys.tug, label: 'Pushback tug', why: 'The tug belongs to the ground crew. It hooks up just before departure.' },
            { object: ramp.decoys.chocks, label: 'Wheel chocks', why: 'Chocks are in, as they should be. The ground crew pulls them before pushback.' },
          ],
          time: 35, prompt: 'Select the three things to check at the nose.',
        }),
        next: 'walkWing',
      },
      walkWing: {
        scene: 'ramp', station: 'wing',
        onEnter() { stageNow('walkWing', 'ramp'); },
        say: [say('Grace', 'Left side looks busy today. Take your time.', 'grace')],
        task: c => c.tasks.find({
          title: 'Walkaround: engine and wing', traits: { careful: 0.7 },
          intro: `Check the engine inlet, the ground under the engine for leaks, the wing and its control surfaces, and the main gear tires. One thing on this side is not quite right: find it too. ${SAFE}`,
          targets: [
            { object: ramp.chk.inlet, label: 'Engine inlet', why: 'The inlet and the fan blades must be clear: no dents, no birds, no loose objects.' },
            { object: ramp.chk.leak, label: 'Ground under the engine', why: 'Dry pavement. Drips of fuel, oil or hydraulic fluid would need a mechanic.' },
            { object: ramp.chk.latch, label: 'Open cowl latch', why: 'A latch on the engine cowling is hanging open. Small, but it gets written up and fixed before flight.' },
            { object: ramp.chk.slats, label: 'Wing control surfaces', why: 'Look along the wing for damage, and check that the moving surfaces sit where they should.' },
            { object: ramp.chk.mainTires, label: 'Main gear tires', why: 'Tread, cuts and the wheel area: the main tires carry most of the airplane’s weight.' },
          ],
          decoys: [
            { object: ramp.decoys.cart, label: 'Baggage cart', why: 'The bags are loading on schedule. The cart is the ramp crew’s.' },
          ],
          time: 45, prompt: 'Walk the left side: select what you check, and the problem.',
        }),
        next: 'mx',
      },
      mx: {
        scene: 'ramp', station: 'mx',
        onEnter() {
          stageNow('mx', 'ramp');
          const l = ramp.latch, z0 = -0.9, z1 = 0.55;
          R.tween(2.2, k => { if (k > 0.45) l.rotation.z = lerp(z0, z1, smooth((k - 0.45) / 0.55)); }, () => ramp.setLatch(true));
        },
        say: [
          me('Marco, the outboard latch on the left engine cowl is open.'),
          say('Marco', 'Good eye, Captain. Somebody checked the oil and didn’t close it all the way. One minute.', 'marco'),
          say('Marco', 'Latched and secure. I’ll sign it off in the logbook so it’s on record.', 'marco'),
          say('Grace', 'That’s why we walk it. Flight deck’s ready for you.', 'grace'),
        ],
        next: 'flows',
      },
      flows: {
        scene: 'ckGate', station: 'seat', time: '7:45 AM', place: 'The flight deck',
        onEnter() { deck.gate(0); },
        say: [
          say('Grace', 'Passengers are boarding. Let’s set up and run the checklist.', 'grace'),
        ],
        task: c => c.tasks.sequence({
          title: 'Before-start flow', traits: { careful: 0.6, organized: 0.5 },
          intro: `Set up the flight deck in order: electrical power, fuel, the route in the flight computer, altimeters, flight instruments, then the beacon light just before engine start. This is a simplified flow, not a complete checklist. ${SAFE}`,
          steps: [
            { object: ck.targets.power, label: 'Electrical power (overhead)', why: 'Power comes first: nothing else works without it.' },
            { object: ck.targets.fuel, label: 'Fuel quantity check', why: 'Check the fuel on board before anything that depends on it.' },
            { object: ck.targets.cdu, label: 'Route in the flight computer', why: 'With power and fuel confirmed, load the route.' },
            { object: ck.targets.baro, label: 'Altimeter setting', why: 'Set the local pressure so the altimeter reads the field elevation.' },
            { object: ck.targets.pfd, label: 'Flight instruments check', why: 'Cross-check both pilots’ instruments once they are set.' },
            { object: ck.targets.beacon, label: 'Beacon light on', why: 'The beacon goes on last, right before engine start, to warn the ground crew.' },
          ],
          showNext: true,
          onStep(i) { if (i === 5) ck.setBeacon(true); ctx.audio.ui('tick'); },
        }),
        fact: { id: 'atp', title: 'The certificate ladder', text: 'FAA pilot certificates build in steps: student pilot, private pilot, instrument rating, commercial pilot, multi-engine rating, then Airline Transport Pilot (ATP). Every pilot crewing a scheduled airliner must hold an ATP.', source: SRC },
        next: 'pushback',
      },
      pushback: {
        scene: 'ckGate', station: 'seat', time: '8:05 AM',
        onEnter() {
          ck.setBeacon(true);
          ctx.audio.sfx('radio', { gain: 0.35 });
          R.tween(16, k => out.setGate(-26 * smooth(k)));
        },
        say: [
          say('Ground crew', 'Flight deck, ground. Tow bar connected, brakes released. Pushing back.', null),
          me('Brakes released. Cleared to start engines two and one.'),
          nar('The terminal slides away as the tug pushes you back. Both engines start with a rising hum.'),
          say('Grace', 'Before-takeoff checklist complete. Takeoff briefing: standard, runway two-seven, we stop for anything before V1.', 'grace'),
        ],
        next: 'takeoff',
      },
      takeoff: {
        scene: 'ckRoll', station: 'seat', time: '8:20 AM', place: 'Runway 27',
        onEnter() { deck.roll(); ctx.audio.sfx('engine', { gain: 0.5 }); },
        onLeave() { ck.setTape('speed', null); },
        say: [
          say('Tower', 'Cleared for takeoff, runway two-seven.', null),
          say('Grace', 'Setting takeoff thrust. Your calls, Captain.', 'grace'),
        ],
        task: takeoffTask,
        next: 'cruise',
      },
      cruise: {
        scene: 'ckCruise', station: 'chat', time: '9:30 AM', place: 'At cruise',
        onEnter() { cruiseSet.rotation.y = 0; out.storm.visible = false; out.setDeckSpeed(0.004); },
        say: [
          nar('Level at cruise. The autopilot flies; you both watch it, and the weather ahead.'),
          say('Denise', 'Coffee, black, and tea for Grace. The cabin’s quiet back there.', 'denise'),
          say('Grace', 'Thanks, Denise. My recurrent check is next month. I’m studying on every break.', 'grace'),
        ],
        fact: { id: 'checks', title: 'Checks for life', text: 'New hires take several weeks of ground school and flight training. Pilots then pass medical and flight checks, generally every 1 or 2 years.', source: SRC },
        choice: { prompt: 'A quiet stretch of the flight. What do you do?', options: [
          { label: 'Tell Denise the story of your first solo', hint: 'Crew', effects: { joy: 1, bonds: 1 }, set: { toldStory: true }, next: 'story' },
          { label: 'Quiz Grace for her check', hint: 'Mentor', effects: { skill: 1, bonds: 1 }, set: { quizzed: true }, next: 'quiz' },
          { label: 'Enjoy a quiet minute and the view', hint: 'Rest', effects: { energy: 1 }, set: { quiet: true }, next: 'quiet' },
        ] },
      },
      story: {
        scene: 'ckCruise', station: 'chat',
        say: [
          me('A small two-seater, a grass strip, and my instructor walking away and saying, "Three landings. Don’t make me watch."'),
          say('Denise', 'And?', 'denise'),
          me('Two good ones and one I still think about. I was nineteen and grinning the whole drive home.'),
          say('Grace', 'Mine was in the rain. I thought it would ruin it. It made it better.', 'grace'),
        ],
        fact: { id: 'path', title: 'How pilots get here', text: 'Airline pilots usually need a bachelor’s degree in any field, plus experience flying as a commercial or military pilot.', source: SRC },
        next: 'storm',
      },
      quiz: {
        scene: 'ckCruise', station: 'chat',
        say: [
          me('Okay, Grace. Engine failure right after V1. Talk me through your first priorities.'),
          say('Grace', 'Keep flying the airplane, keep it straight, climb away, then the checklist. Aviate, navigate, communicate.', 'grace'),
          me('Good. Now say it slower. On the check, calm counts as much as right.'),
          say('Denise', 'She’ll pass. She makes the coffee too strong, but she’ll pass.', 'denise'),
        ],
        next: 'storm',
      },
      quiet: {
        scene: 'ckCruise', station: 'seat',
        say: [
          nar('You sip the coffee and watch the cloud deck slide by below. The engines are a steady hush.'),
          say('Denise', 'Enjoy it while it lasts. You look like someone with weather on their mind.', 'denise'),
          me('That obvious? There’s weather building up ahead.'),
        ],
        next: 'storm',
      },
      storm: {
        scene: 'ckCruise', station: 'seat', time: '10:05 AM',
        onEnter() {
          out.storm.visible = true; ck.setPhase('storm');
          const d = R.people.denise; if (d) R.hide('denise');
        },
        say: [
          say('Grace', 'There it is. Weather radar shows a cell about forty miles ahead, just right of our track. The top is well above us.', 'grace'),
          me('I see it out the window too. That’s a big one.'),
          say('Grace', 'Your call, Captain.', 'grace'),
        ],
        choice: { prompt: 'A thunderstorm cell sits ahead on the display. What do you do?', options: [
          { label: 'Ask ATC to deviate left, upwind of it', hint: 'Go around it', effects: { skill: 1 }, set: { deviated: true }, next: 'detour' },
          { label: 'Ask to climb over it', hint: 'Go over it', effects: {}, set: { askedClimb: true }, next: 'climbAsk' },
          { label: 'Ask ATC for ride reports first', hint: 'Get information', effects: { skill: 1 }, set: { askedRide: true }, next: 'rideReport' },
        ] },
      },
      climbAsk: {
        scene: 'ckCruise', station: 'seat',
        say: [
          me('Center, request a climb to stay above the weather ahead.'),
          say('Center', 'Higher is available, but tops on that cell are reported well above it. Deviation left is approved.', null),
          say('Grace', 'We wouldn’t clear the top. Going around it keeps us well away.', 'grace'),
          me('Agreed. Left it is.'),
        ],
        next: 'detour',
      },
      rideReport: {
        scene: 'ckCruise', station: 'seat',
        say: [
          me('Center, any ride reports near that cell?'),
          say('Center', 'An airplane ahead of you reported a smooth ride about twenty miles left of the cell, and a bumpy one close to it. Deviation left is approved.', null),
          me('We’ll take the smooth side. Thanks.'),
        ],
        next: 'detour',
      },
      detour: {
        scene: 'ckCruise', station: 'seat',
        say: [say('Grace', 'Heading bug left. Follow the bead to steer us wide around the cell, then back on course.', 'grace')],
        task: c => c.tasks.trace({
          title: 'Around the storm', traits: { calm: 0.5, careful: 0.4 },
          intro: `Keep your pointer on the bead and follow the line: out to the left of the storm cell, around it, and back toward your course. Smooth and steady keeps the cabin comfortable. ${SAFE}`,
          path: detourPath, tolerance: 0.1, speed: 0.12,
          onProgress(u) { cruiseSet.rotation.y = -Math.sin(u * PI) * 0.3; },
        }),
        onLeave() { R.tween(3, k => { cruiseSet.rotation.y *= 1 - k; }); },
        next: 'approach',
      },
      approach: {
        scene: 'ckApproach', station: 'seat', time: '11:40 AM', place: 'On approach',
        onEnter() { ck.setPhase('approach'); deck.approach(5800); },
        say: [
          say('Approach', 'Cleared for the approach, runway two-seven.', null),
          say('Grace', 'Your airplane, Captain. Gear down, flaps set. Glide path is coming in.', 'grace'),
          me('My airplane.'),
        ],
        task: c => c.tasks.trace({
          title: 'Down the glide path', traits: { calm: 0.5, focused: 0.5 },
          intro: `Follow the bead down the line to fly the glide path toward the runway. Small, smooth corrections are the whole skill. ${SAFE}`,
          path: approachPath, tolerance: 0.11, speed: 0.04,
          onProgress(u) { const E = lerp(5800, 3700, u); out.pose(E, out.glide(E), 0, 0, 2 * DEG, 0); },
        }),
        fact: { id: 'instrument', title: 'The instrument rating', text: 'An instrument rating needs at least 40 hours of instrument flight and 50 hours of cross-country time as pilot in command, among other requirements.', source: SRC },
        next: 'flare',
      },
      flare: {
        scene: 'ckApproach', station: 'seat',
        onEnter() { deck.approach(620 * FT / GS); },
        say: [say('Grace', 'Runway in sight. I’ve got the calls if you need them.', 'grace')],
        task: flareTask('flare', false),
        onLeave() { ck.setTape('ra', null); },
        next: 'parked',
      },
      parked: {
        scene: 'ckGate', station: 'chat', time: '12:10 PM',
        onEnter() { deck.gate(0); },
        say: [
          say('Grace', 'Nice landing. Two more legs and we’re done for today.', 'grace'),
          me('Two more legs, then the hotel.'),
          nar('The afternoon is two short round trips: walkarounds, checklists, coffee, and a lot of sky. The storms stay well away.'),
        ],
        next: 'hotel',
      },
      hotel: {
        scene: 'hotel', station: 'room', time: '6:40 PM', place: 'Layover hotel',
        say: [
          nar('Your bag is on the stand and your cap is on the dresser. The city is lighting up outside the window.'),
          me('Seven hours in uniform. The evening’s mine.'),
          { who: 'Grace (text)', text: 'Denise and I are walking downtown for dinner. Join us?' },
        ],
        fact: { id: 'away', title: 'Nights away', text: 'Airline pilots work variable schedules with overnight layovers, often several nights a week away from home. Long routes can bring fatigue and jet lag.', source: SRC },
        choice: { prompt: 'How do you spend the evening?', options: [
          { label: 'Walk downtown for dinner with the crew', hint: 'Crew', effects: { joy: 2, bonds: 1, energy: -1 }, set: { cityDinner: true }, next: 'city' },
          { label: 'Run on the treadmill in the hotel gym', hint: 'Mini game', effects: { energy: 1, joy: 1 }, set: { gym: true }, next: 'gym' },
          { label: 'Video call home', hint: 'Family', effects: { bonds: 2 }, set: { calledHome: true }, next: 'call' },
        ] },
      },
      city: {
        scene: 'city', station: 'table', time: '7:30 PM', place: 'Downtown',
        say: [
          say('Denise', 'Twenty-six years of layovers and I still do this: find the street with the lights.', 'deniseOff'),
          say('Grace', 'This is my first time here. It’s nicer than the airport.', 'graceOff'),
          me('Most cities are. You just have to walk five blocks from the hotel.'),
          say('Denise', 'To good landings and short security lines.', 'deniseOff'),
        ],
        next: 'night',
      },
      gym: {
        scene: 'gym', station: 'run', time: '7:15 PM', place: 'Hotel gym',
        say: [nar('A treadmill, a window over the city, and nothing to check but your own pace.')],
        task: c => c.tasks.timing({
          title: 'Treadmill rhythm', traits: { disciplined: 0.5 },
          intro: 'Find your running rhythm. Press each time the marker reaches the bright zone, one press per stride.',
          beats: 8, period: 1.3, window: 0.42, action: 'Stride', prompt: 'Press on each stride, in the bright zone.',
        }),
        next: 'night',
      },
      call: {
        scene: 'homeN', station: 'call', time: '7:00 PM', place: 'Video call home',
        onEnter() {
          const b = beats.call;
          b.say[0].text = flag('helpedTheo') ? 'Dad! I got the four forces question right. All of it.' : flag('earlyBird') ? 'You left before I was even up. Where are you?' : 'Hi, Dad! Is the hotel nice?';
          b.say[2].text = flag('ateBreakfast') ? 'Did you find me a little soap?' : 'You owe us a breakfast, you know.';
        },
        say: [
          say('Theo', '...', 'theo'),
          say('Nora', 'He’s been waiting by the laptop for an hour. How was the flying?', 'nora'),
          say('Ada', '...', 'ada'),
          me('Smooth, mostly. We went around a storm. Home tomorrow by four.'),
        ],
        next: 'night',
      },
      night: {
        scene: 'hotelN', station: 'bed', time: '9:40 PM',
        onEnter() {
          beats.night.say[0].text = flag('cityDinner') ? 'Back in the room, full and happy. Your feet know you walked a lot of blocks.'
            : flag('gym') ? 'Showered and stretched after the run. Your legs feel loose.'
              : 'The call ended with three “love you”s talking over each other. The room is very quiet now.';
        },
        say: [
          nar('...'),
          { who: 'Denise (text)', text: 'Late dinner at the bistro downstairs? Grace is in.' },
          nar('Tomorrow’s report time is 6:15 AM, and the forecast at home says gusty winds.'),
        ],
        choice: { prompt: 'It’s late. What now?', options: [
          { label: 'Go down for a late dinner with the crew', hint: 'Crew', effects: { energy: -2, bonds: 1, joy: 1 }, set: { lateDinner: true }, next: 'bistro' },
          { label: 'Lights out and a full night’s sleep', hint: 'Rest', effects: { energy: 2 }, set: { slept: true }, next: 'sleep' },
        ] },
      },
      bistro: {
        scene: 'bistro', station: 'table', time: '10:15 PM', place: 'Hotel bistro',
        say: [
          say('Denise', 'Just dessert, I promise. Then bed.', 'deniseOff'),
          say('Grace', 'Captain, can I ask about the checkride? What surprised you most on yours?', 'graceOff'),
          me('How much of it was talking out loud. Say what you see, say what you’re doing.'),
          nar('Dessert turns into stories. It’s past midnight when you get back upstairs.'),
        ],
        next: 'brief2',
      },
      sleep: {
        scene: 'hotelN', station: 'bed',
        say: [
          me('Thanks, Denise. I’ll see you both at six.'),
          nar('Blackout curtains, phone on the nightstand, alarm set. You’re asleep before ten.'),
        ],
        next: 'brief2',
      },

      // ================= DAY 2: the gusty landing at home =================
      brief2: {
        scene: 'ckGate', station: 'chat', day: 2, time: '6:50 AM', place: 'The flight deck',
        onEnter() {
          deck.gate(0);
          const b = beats.brief2, e = meter('energy');
          b.say[0].text = flag('lateDinner')
            ? (e <= 4 ? 'Morning. You look like I feel. Strong coffee for both of us.' : 'Morning. That dessert was worth it, but I’m glad it’s one leg today.')
            : 'Morning, Captain. You look rested. One leg home, and it’s yours.';
          b.say[2].text = e <= 4 ? 'You feel the short night behind your eyes. Gusty winds at home will ask for your full attention.' : 'You feel clear and steady. Good, because the wind at home is up.';
        },
        say: [
          say('Grace', '...', 'grace'),
          say('Grace', 'Home forecast: wind from three-two-zero at twenty-four, gusting thirty-five. A strong crosswind for runway two-seven.', 'grace'),
          nar('...'),
          me('If the approach isn’t stable, we go around. Briefed now, so nobody has to think about it later.'),
        ],
        fact: { id: 'pay', title: 'What it pays', text: 'The median pay for airline pilots, copilots and flight engineers was $232,140 a year in May 2025. For commercial pilots it was $123,220.', source: SRC },
        next: 'gust',
      },
      gust: {
        scene: 'ckGust', station: 'seat', time: '8:35 AM', place: 'Approach to home',
        onEnter() { ck.setPhase('gust'); deck.gust(5800); gust.on = true; gust.amp = 0.01 + (10 - meter('energy')) * 0.0012; },
        say: [
          say('Tower', 'Wind three-two-zero at two-four, gusts three-five. Cleared to land runway two-seven.', null),
          say('Grace', 'Crabbing into the wind. Speed is jumping around. Keep the marker on the runway.', 'grace'),
        ],
        task: c => {
          const e = meter('energy'), sk = meter('skill');
          fpm.position.copy(FPM0); fpm.visible = true;
          return c.tasks.hold({
            title: 'Gusty crosswind approach', traits: { calm: 0.6, focused: 0.5 },
            intro: `The gusts push the flight path marker around. Keep your pointer on it until each ring fills. When you are tired, the gusts are harder to follow. ${SAFE}`,
            targets: [{ object: fpm, radius: 0.13, seconds: 3 }, { object: fpm, radius: 0.13, seconds: 3 }, { object: fpm, radius: 0.13, seconds: 3 }],
            wander: clamp(0.07 + (10 - e) * 0.014 - sk * 0.004, 0.05, 0.18),
            onProgress(f) { const E = lerp(5800, 3500, f); out.pose(E, out.glide(E), 6, 5 * DEG, 2 * DEG, 0); },
          });
        },
        onLeave() {
          fpm.visible = false;
          const s = st(); if (s) s.flags.unstable = (s.scores.gust ?? 1) < 0.7 || s.meters.energy < 5;
        },
        next: 'gustCheck',
      },
      gustCheck: {
        scene: 'ckGust', station: 'seat',
        onEnter() {
          const b = beats.gustCheck;
          b.say[0].text = flag('unstable')
            ? 'Speed plus fifteen, then minus ten. We’re left of centerline and sinking. That’s outside our stable criteria.'
            : 'Gusty, but we’re on speed, on the glide path and on centerline. We’re stable.';
          b.say[1].text = flag('unstable') ? 'A thousand feet above the ground. The runway is still a long way off, and the gusts keep coming.' : 'A thousand feet above the ground, and the airplane is doing what you ask.';
        },
        say: [say('Grace', '...', 'grace'), nar('...')],
        choice: { prompt: 'Go around, or continue the approach?', options: [
          { label: 'Go around', hint: 'Climb away and try again', effects: { skill: 1 }, set: { wentAround: true }, next: 'goAround' },
          { label: 'Continue the approach', hint: 'Land this time', effects: {}, set: { continued: true }, next: s => (s.flags.unstable ? 'pressOn' : 'flare2') },
        ] },
      },
      goAround: {
        scene: 'ckGust', station: 'panel',
        say: [me('Going around.'), say('Grace', 'Going around. With you.', 'grace')],
        task: c => c.tasks.sequence({
          title: 'Go-around', traits: { decisive: 0.6, calm: 0.5 },
          intro: `A go-around is a normal, planned maneuver. Power first, then pitch, then reduce the flaps, then raise the gear once you are climbing. This is a simplified sequence, not a complete procedure. ${SAFE}`,
          steps: [
            { object: ck.targets.thrust, label: 'Thrust levers: go-around thrust', why: 'Power first. The engines need a few seconds to spool up.' },
            { object: ck.targets.pfd, label: 'Pitch up to climb', why: 'With power coming, raise the nose to the go-around attitude on the display.' },
            { object: ck.targets.flap, label: 'Flaps: one step up', why: 'After power and pitch, reduce the flaps to the go-around setting.' },
            { object: ck.targets.gear, label: 'Gear up, once climbing', why: 'The gear comes up only after the altimeter shows a positive climb.' },
          ],
          showNext: true,
          onStep(i) {
            if (i === 0) { ck.setThrust(1); gust.amp *= 0.5; }
            if (i === 1) { const E0 = 3500; R.tween(4, k => out.pose(E0 - k * 400, out.glide(E0) + k * 60, 6, 5 * DEG, (2 + 9 * smooth(k)) * DEG, 0)); }
            if (i === 2) ck.setFlap(0.6);
            if (i === 3) ck.setGear(0);
          },
        }),
        next: 'secondTry',
      },
      secondTry: {
        scene: 'ckGust', station: 'seat', time: '8:55 AM',
        onEnter() { R.finishTweens(); deck.gust(4200); ck.setFlap(1); gust.on = true; gust.amp = 0.008; },
        say: [
          say('Tower', 'Go-around noted. Turn left, climb, and expect another approach.', null),
          nar('Fifteen minutes later you’re lined up again. The gusts have eased a little, and you’re ready for them this time.'),
          say('Grace', 'Stable at a thousand. On speed, on path. Nice.', 'grace'),
        ],
        next: 'flare2',
      },
      flare2: {
        scene: 'ckGust', station: 'seat',
        onEnter() { deck.gust(620 * FT / GS); gust.on = true; },
        say: [say('Grace', 'Runway in sight. Kick out the crab in the flare.', 'grace')],
        task: flareTask('flare2', true),
        onLeave() { ck.setTape('ra', null); gust.on = false; out.setSway(0); },
        next: 'landed',
      },
      pressOn: {
        scene: 'ckGust', station: 'seat',
        onEnter() { gust.on = true; },
        onLeave() { gust.on = false; out.setSway(0); out.pose(0, 0, 3, 0, 2 * DEG, 0); },
        say: [
          nar('You press on. A gust drops the left wing at a hundred feet; you catch it late. The touchdown is hard and off to the side of the centerline.'),
          say('Grace', 'We’re down. Everybody’s fine. But that was outside our stable criteria, Captain.', 'grace'),
          me('You’re right. That should have been a go-around. We’ll write it up and talk it through.'),
        ],
        set: { hardLanding: true },
        next: 'landed',
      },
      landed: {
        scene: 'ckGate', station: 'chat', time: '9:30 AM',
        onEnter() {
          deck.gate(0);
          const b = beats.landed;
          b.say[0].text = flag('hardLanding') ? 'Maintenance will inspect for a hard landing. It’s routine, and it’s the right call.'
            : flag('wentAround') ? 'That go-around was textbook. Second approach, stable all the way down. That’s how it’s supposed to work.'
              : 'Stable in that wind, and a smooth crosswind landing. I’ll be stealing your technique.';
          b.say[1].text = flag('wentAround') ? 'Going around is never a failure. It’s a decision, and it was the right one.'
            : flag('hardLanding') ? 'The lesson sticks: when it’s not stable, go around. Every time.' : 'Good flying is mostly good decisions made early.';
        },
        say: [say('Grace', '...', 'grace'), me('...')],
        fact: { id: 'jobs', title: 'Jobs and outlook', text: 'There were about 154,900 airline and commercial pilot jobs in 2025, 104,600 of them airline pilots, copilots and flight engineers. Employment is projected to grow 7 percent from 2025 to 2035, much faster than average.', source: SRC },
        next: 'homecoming',
      },
      homecoming: {
        scene: 'homeD', station: 'living', time: '3:50 PM', place: 'Home',
        onEnter() {
          const b = beats.homecoming;
          b.say[0].text = flag('calledHome') ? 'Right on time, just like you said on the call!' : flag('helpedTheo') ? 'Dad! I aced the quiz. The four forces question was worth ten points.' : 'You’re home! How was the city?';
          b.say[1].text = flag('wentAround') ? 'Grace texted me that you went around this morning in that wind. She said it was the best decision of the day.'
            : flag('hardLanding') ? 'You look like you have a story about this morning.' : 'You made it through that wind. I watched the trees all morning.';
          b.say[2].text = flag('ateBreakfast') ? 'Did you bring the little soaps?' : 'Welcome home, Dad. Can we get pizza tonight?';
        },
        say: [say('Theo', '...', 'theo'), say('Nora', '...', 'nora'), say('Ada', '...', 'ada')],
        fact: { id: 'retire', title: 'A career with an end date', text: 'Airline pilots must retire at 65.', source: SRC },
        next: 'ending',
      },
      ending: {
        scene: 'homeD', station: 'living',
        onEnter() {
          const b = beats.ending, s = st(); if (!s) return;
          const f = s.flags, m = s.meters;
          const fam = f.calledHome ? 'You were far away and still part of dinner at home.' : f.cityDinner ? 'A strange city felt friendly for an evening, because you shared it with your crew.'
            : 'An hour on the treadmill above a city you hardly saw, and you came home stronger for it.';
          const fly = f.wentAround ? 'And you made the bravest call a pilot makes: going around and trying again.'
            : f.hardLanding ? 'And you learned the hard way what every pilot learns: an unstable approach is a go-around.'
              : 'And you flew a gusty crosswind landing smoothly, because you were ready for it.';
          b.say[0].text = fam; b.say[1].text = `${fly} ${m.energy <= 3 ? 'Tonight, sleep comes first.' : 'Three days off, then the next trip.'}`;
        },
        say: [nar('...'), nar('...'), nar('This was a simplified story for learning, not flight training.')],
        end: true,
      },
    };

    const report = {
      title: 'Two days as an airline captain',
      closing: s => {
        const f = s.flags;
        const a = f.wentAround ? 'You went around when it counted' : f.hardLanding ? 'You learned why pilots go around' : 'You landed in a gusty crosswind';
        const b = f.calledHome || f.ateBreakfast || f.helpedTheo ? 'and stayed close to your family from a thousand miles away.' : f.cityDinner || f.lateDinner ? 'and found good company on the road.' : 'and kept your own steady rhythm on the road.';
        return `${a}, ${b}`;
      },
    };
    void V;
    return { scenes, start: 'wake', beats, cast, report };
  },
};
