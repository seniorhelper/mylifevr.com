// Dr. Priya Nair, 41, general surgeon: a day in OR 4, an evening at home, and an urgent case overnight.
// Facts come from research/D-careers.md section 2 (BLS; WHO hand hygiene guidelines; WHO Surgical Safety Checklist).
// Everything clinical is simplified and abstract: the patient is fully draped and the work is shown only as soft shapes on a screen.
import * as THREE from '../../three.js';
import { buildAll } from './scenes.js';

const SRC = {
  bls: 'U.S. Bureau of Labor Statistics, Occupational Outlook Handbook: Physicians and Surgeons (bls.gov/ooh/healthcare/physicians-and-surgeons.htm)',
  who: 'WHO Guidelines on Hand Hygiene in Health Care (ncbi.nlm.nih.gov/books/NBK144036)',
  check: 'WHO Surgical Safety Checklist (en.wikipedia.org/wiki/WHO_Surgical_Safety_Checklist, citing WHO and the 2009 NEJM study)',
};
const SAFE = 'Simplified for learning. Real work requires certified training and supervision.';

export default {
  async build(ctx) {
    const W = await buildAll(ctx);
    const { scenes, refs, R, cast } = W;
    const st = () => ctx.state;
    const flag = k => !!(st() && st().flags[k]);
    const meter = k => (st() && st().meters ? st().meters[k] : 5);
    const OR = refs.or, CO = refs.corridor, HOME = refs.home;

    // invisible pick proxies (no draw call; the pointer picks their bounding sphere)
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const proxy = (group, x, y, z, r, name) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), proxyMat); m.name = name; m.position.set(x, y, z); m.userData.dynamic = true; group.add(m); return m; };

    // ---------------------------------------------------------------- scrub sink
    const SC = CO.scrub;
    const px = { fore: proxy(CO.group, -0.26, 1.28, 0, 0.12, 'forearms'), hands: proxy(CO.group, -0.37, 1.48, 0, 0.1, 'hands'), watch: proxy(CO.group, -0.34, 1.355, 0.11, 0.07, 'watch') };
    let waterT = 0;
    const baseCo = scenes.corridor.update;
    scenes.corridor.update = (dt, t) => { baseCo(dt, t); if (waterT > 0) { waterT -= dt; if (waterT <= 0) SC.water.visible = false; } };
    const resetScrub = () => { SC.arms.watch.visible = true; SC.water.visible = false; SC.timerFaces[0].visible = true; SC.timerFaces[1].visible = false; };

    // ---------------------------------------------------------------- OR: time-out proxies, the lap screen, the closure pad
    const TO = OR.timeout;
    const opx = {
      team: proxy(OR.group, -0.6, 1.02, 0.6, 0.28, 'team'),
      band: proxy(OR.group, 0.68, 0.9, -0.85, 0.12, 'wristband'),
      abx: proxy(OR.group, 0.7, 0.96, -2.05, 0.13, 'antibiotic'),
    };
    const M = OR.mon;
    const _w = new THREE.Vector3();
    const aimAt = p => { _w.copy(p); OR.group.localToWorld(_w); M.frame.worldToLocal(_w); M.aimTool(_w.x, _w.y); };
    const lapReset = kind => { M.setView(kind); M.marker.position.set(0, 0, 0); M.tool.visible = false; OR.pad.visible = false; OR.showStitches(0); };
    const resetTray = () => { for (const k of OR.order) { const o = OR.items[k]; if (o.parent !== OR.group) OR.group.add(o); o.position.copy(OR.itemHome[k]); o.rotation.set(0, Math.PI / 2, 0); } };

    // ---------------------------------------------------------------- tasks
    const scrubTask = c => c.tasks.sequence({
      title: 'Scrub in', traits: { careful: 0.6 },
      intro: `Prepare your hands with the alcohol-rub method, in order: jewelry off, wash and dry, rub, forearms first, then hands held above the elbows, about three minutes in all. ${SAFE}`,
      steps: [
        { object: px.watch, label: 'Watch and ring off', why: 'Rings, watches and bracelets come off first.' },
        { object: SC.faucet, label: 'Wash with soap and water', why: 'Wash hands with plain soap and water when you enter the OR area.' },
        { object: SC.towel, label: 'Dry completely', why: 'Dry your hands completely before the rub.' },
        { object: SC.dispenser, label: 'About 15 ml of rub', why: 'Next, take about 15 ml of surgical hand rub from the dispenser.' },
        { object: px.fore, label: 'Forearms first', why: 'Rub the forearms first, for about a minute.' },
        { object: px.hands, label: 'Hands above elbows', why: 'Then rub the hands, keeping them above your elbows.' },
        { object: SC.timer, label: 'About 3 minutes in all', why: 'Keep going for the full time on the timer.' },
      ],
      onStep: i => {
        if (i === 0) { SC.arms.watch.visible = false; ctx.audio && ctx.audio.sfx('clink', { gain: 0.3 }); }
        if (i === 1) { SC.water.visible = true; waterT = 2.5; }
        if (i === 6) { SC.timerFaces[0].visible = false; SC.timerFaces[1].visible = true; }
      },
      showNext: false, prompt: 'Select each step in order.',
    });
    const timeoutTask = c => c.tasks.sequence({
      title: 'The Time Out', traits: { careful: 0.7, people: 0.3 },
      intro: `Before the first cut, everyone stops. Run the Time Out in order: the team says names and roles, then confirm the right patient, the right procedure, the right side, allergies, and the antibiotic. ${SAFE}`,
      steps: [
        { object: opx.team, label: 'Team: names and roles', why: 'The Time Out starts with everyone saying their name and role.' },
        { object: opx.band, label: 'Right patient: wristband', why: 'Confirm the right patient first: name and date of birth on the wristband.' },
        { object: TO.consent, label: 'Right procedure: consent form', why: 'Then the right procedure, matched to the signed consent form.' },
        { object: TO.imaging, label: 'Right side: imaging', why: 'Then the right site and side, with the imaging displayed.' },
        { object: TO.chart, label: 'Allergies: anesthesia record', why: 'Allergies were checked at Sign In; look at the record again before you start.' },
        { object: opx.abx, label: 'Antibiotic in the last 60 minutes', why: 'Last, confirm the antibiotic was given within 60 minutes before the incision.' },
      ],
      onStep: i => { const who = ['owenM', 'owenM', 'kevin', 'owenM', 'adler', 'adler'][i]; const e = R.people[who]; if (e) { e.p.play('nod'); } },
      prompt: 'Select each check in order.',
    });
    const trayTask = c => c.tasks.place({
      title: 'Set the Mayo tray', traits: { careful: 0.5 },
      intro: `Rosa has opened the instruments on the back table. Move each one to the spot on the Mayo tray that matches what it does. ${SAFE}`,
      items: [
        { object: OR.items.scalpel, label: 'Scalpel', slot: 'scalpel', why: 'A scalpel is a blade on a handle.' },
        { object: OR.items.forceps, label: 'Forceps', slot: 'forceps', why: 'Forceps grasp and hold; they can be toothed or smooth.' },
        { object: OR.items.scissors, label: 'Metzenbaum scissors', slot: 'scissors', why: 'Metzenbaum scissors are fine scissors for tissue.' },
        { object: OR.items.needle, label: 'Needle driver', slot: 'needle', why: 'A needle driver holds the suture needle.' },
        { object: OR.items.hemostat, label: 'Hemostat', slot: 'hemostat', why: 'A hemostat is a clamp.' },
      ],
      slots: [
        { id: 'scalpel', pos: OR.slots[0].pos, label: 'Blade on a handle', radius: 0.05 },
        { id: 'forceps', pos: OR.slots[1].pos, label: 'Grasps tissue', radius: 0.05 },
        { id: 'scissors', pos: OR.slots[2].pos, label: 'Fine scissors for tissue', radius: 0.05 },
        { id: 'needle', pos: OR.slots[3].pos, label: 'Holds the suture needle', radius: 0.05 },
        { id: 'hemostat', pos: OR.slots[4].pos, label: 'A clamp', radius: 0.05 },
      ],
      snap: (it, sl, obj) => { const o = it.object; if (o.parent !== OR.group) OR.group.add(o); obj.getWorldPosition(_w); OR.group.worldToLocal(_w); o.position.copy(_w); o.rotation.set(0, 0, 0); },
      prompt: 'Select an instrument, then the matching spot on the tray.',
    });
    const cameraTask = (c, kind, wander, seconds, title, intro) => c.tasks.hold({
      title, traits: { steady: 0.7 }, intro: `${intro} ${SAFE}`,
      target: { object: M.marker, radius: 0.075, seconds }, wander,
      prompt: 'Keep your pointer on the target on the screen until the ring fills.',
    });
    const toolTask = (c, kind, tol, title, intro) => c.tasks.trace({
      title, traits: { steady: 0.6, careful: 0.4 }, intro: `${intro} ${SAFE}`,
      path: OR.toolPath(kind), tolerance: tol,
      onProgress: (u, p) => aimAt(p),
      prompt: 'Keep your pointer on the bead and follow the dotted line, slowly.',
    });
    const closeTask = (c, tol, intro) => c.tasks.trace({
      title: 'Close', traits: { careful: 0.6, steady: 0.4 }, intro: `${intro} ${SAFE}`,
      path: OR.closurePath(), tolerance: tol, speed: 0.04,
      onProgress: u => OR.showStitches(u * 9.01),
      prompt: 'Follow the stitch line with the bead.',
    });
    const nightWander = () => { const e = meter('energy'); let w = e >= 6 ? 0.012 : e >= 3 ? 0.025 : 0.04; if (flag('ownCamera')) w *= 0.5; return w; };
    const nightTol = () => { const e = meter('energy'); let t = e >= 6 ? 0.04 : e >= 3 ? 0.032 : 0.025; if (flag('readCase') || flag('quizOwen')) t += 0.01; return t; };

    // ---------------------------------------------------------------- lines
    const say = (who, text, actor, anim) => ({ who, text, actor, anim });
    const me = text => ({ who: 'me', text });
    const nar = text => ({ who: 'narrator', text });

    const beats = {
      // ======================= DAY 1 =======================
      wake: {
        scene: 'home', station: 'kitchen', day: 1, time: '5:50 AM', place: 'Home',
        say: [
          nar('It’s still dark over the river. Your first case is at 7:30: Margaret Ellis, 67, a keyhole operation to take out her gallbladder.'),
          say('Arun', 'You’re up before the alarm again. Tea’s on. You have about half an hour.', 'arun'),
        ],
        choice: { prompt: 'How do you spend the half hour?', options: [
          { label: 'A short run on the river path', hint: 'Clear your head', effects: { joy: 1, energy: 1 }, set: { ranMorning: true }, next: 'morningRun' },
          { label: 'Sit down to breakfast with Arun', hint: 'Together', effects: { bonds: 1, joy: 1 }, set: { breakfastArun: true }, next: 'breakfast' },
          { label: 'Review Margaret’s case notes', hint: 'Prepare', effects: { skill: 1, energy: -1 }, set: { reviewedNotes: true }, next: 'caseNotes' },
        ] },
      },
      morningRun: {
        scene: 'park', station: 'start', time: '6:05 AM', place: 'Riverwalk',
        say: [
          nar('Two easy miles along the water. The city is just waking up and the sky goes pink behind the towers.'),
          me('Shoulders down. Breathe. This is the quietest the day will be.'),
          nar('By the time you are back at the door, the plan for the morning is already lined up in your head.'),
        ],
        next: 'arrive',
      },
      breakfast: {
        scene: 'home', station: 'kitchen',
        say: [
          say('Arun', 'Toast, eggs, and you sitting down for once. I’ll take it.', 'arun'),
          me('Gallbladder this morning, then clinic notes. I should be home by six, if nothing comes in.'),
          say('Arun', '"If nothing comes in." I’ll cook something that keeps.', 'arun'),
        ],
        next: 'arrive',
      },
      caseNotes: {
        scene: 'home', station: 'desk',
        say: [
          nar('Your laptop glows on the desk. Margaret Ellis, 67. Gallstones that keep causing pain. Healthy otherwise. One allergy on her chart, to a common antibiotic.'),
          me('So the antibiotic she gets today will be a different one. And her imaging is clear about where everything is.'),
          say('Arun', '(from the kitchen) Your tea is getting cold, Doctor.', 'arun'),
        ],
        next: 'arrive',
      },
      arrive: {
        scene: 'corridor', station: 'hall', time: '7:00 AM', place: 'Lakeside General Hospital',
        onEnter() {
          const b = beats.arrive;
          b.say[0].text = flag('ranMorning') ? 'Morning, Dr. Nair. You look awake. Did you run already?' : flag('reviewedNotes') ? 'Morning, Dr. Nair. Let me guess, you read Mrs. Ellis’s chart twice.' : 'Morning, Dr. Nair. Mrs. Ellis is in pre-op and Dr. Adler has seen her.';
        },
        say: [
          say('Rosa', '...', 'rosa'),
          say('Rosa', 'I’m your scrub nurse today, and Owen is your resident. OR 4 is set up. I’ll open the instruments while you scrub.', 'rosa'),
          me('Thanks, Rosa. See you inside.'),
        ],
        fact: { id: 'path', title: 'A long road here', text: 'Surgeons finish a bachelor’s degree, four years of medical school (M.D. or D.O.), and a residency of 3 to 9 years, sometimes followed by a 1 to 3 year fellowship. They also need a state license. That adds up to roughly 13 to 16 or more years after high school.', source: SRC.bls },
        next: 'scrub',
      },
      scrub: {
        scene: 'corridor', station: 'sink',
        onEnter() { resetScrub(); },
        say: [nar('The scrub sink. Mask and cap on. The timer above the sink counts the minutes.')],
        task: scrubTask,
        fact: { id: 'scrub', title: 'Not too hot', text: 'World Health Organization guidelines warn against very hot water for scrubbing, because it strips the skin’s protective oils. Artificial nails are not allowed for the surgical team. With an alcohol rub, the whole hand preparation takes about 3 to 5 minutes.', source: SRC.who },
        next: 'timeout',
      },
      timeout: {
        scene: 'or', station: 'timeout', time: '7:35 AM', place: 'OR 4',
        onEnter() { lapReset('gb'); resetTray(); },
        say: [
          nar('Gowned and gloved, you step up to the table. Mrs. Ellis is asleep and fully covered by blue drapes. Dr. Adler did the Sign In with her before she went to sleep.'),
          say('Dr. Adler', 'She’s comfortable and stable. Whenever you’re ready, Dr. Nair.', 'adler'),
          me('Time Out, everyone. Hands off, eyes up.'),
        ],
        task: timeoutTask,
        fact: { id: 'checklist', title: 'A one-page checklist', text: 'The WHO Surgical Safety Checklist was introduced in 2008. In a 2009 study at 8 hospitals, complications fell from 11.0 to 7.0 percent and deaths from 1.5 to 0.8 percent after teams started using it.', source: SRC.check },
        next: 'tray',
      },
      tray: {
        scene: 'or', station: 'tray',
        say: [say('Rosa', 'Your instruments, Doctor. Want to lay out the Mayo tray yourself today? Owen could use the refresher.', 'rosaM')],
        task: trayTask,
        next: 'lapCamera',
      },
      lapCamera: {
        scene: 'or', station: 'table', time: '7:50 AM',
        onEnter() { lapReset('gb'); },
        say: [
          nar('The operation happens through a few small ports. A thin camera shows the inside on the big screen, as soft shapes and colors.'),
          say('Owen', 'Camera’s in. It drifts a little when I breathe.', 'owenM'),
          me('Then let’s steady it together. Find the pale green shape and keep it in the middle.'),
        ],
        task: c => cameraTask(c, 'gb', 0.022, flag('reviewedNotes') ? 3 : 4, 'Steady the camera', 'Keep the view centered on the target while the camera drifts.'),
        next: 'lapTool',
      },
      lapTool: {
        scene: 'or', station: 'table',
        say: [me('Good. Now slowly, along the line. No rushing.')],
        task: c => toolTask(c, 'gb', 0.045, 'Guide the tool', 'Guide the tool tip along the dotted line under the target, at a calm, steady pace.'),
        onLeave() { M.tool.visible = false; },
        next: 'close',
      },
      close: {
        scene: 'or', station: 'close', time: '8:40 AM',
        onEnter() { M.tool.visible = false; OR.pad.visible = true; OR.showStitches(0); },
        say: [
          say('Owen', 'Everything’s out and the ports are coming out. Closing now?', 'owenM'),
          me('Yes. Small, even stitches. Let’s use the closure view.'),
        ],
        task: c => closeTask(c, 0.03, 'Follow the stitch line on the closure pad to close the small cut.'),
        next: 'signout',
      },
      signout: {
        scene: 'or', station: 'table', time: '8:55 AM',
        onEnter() { OR.pad.visible = false; },
        say: [
          say('Kevin', 'Sign Out. Procedure: laparoscopic gallbladder removal. Instrument, sponge and needle counts are correct. Specimen labeled.', 'kevin'),
          say('Dr. Adler', 'She’s waking up nicely. Nothing special for recovery.', 'adler'),
          me('Thank you, everyone. That was smooth.'),
        ],
        fact: { id: 'signout', title: 'Three pauses', text: 'The checklist has three parts: Sign In before anesthesia, Time Out before the first cut, and Sign Out before the patient leaves the room. At Sign Out the team confirms the procedure, counts instruments, sponges and needles, labels any specimen, and notes concerns for recovery.', source: SRC.check },
        next: 'family',
      },
      family: {
        scene: 'waiting', station: 'family', time: '9:20 AM', place: 'Family waiting area',
        say: [
          nar('Frank Ellis and his daughter Julie stand up when you come in. They have been here since six.'),
          say('Frank', 'Doctor? How is she?', 'frank'),
        ],
        choice: { prompt: 'How do you explain it?', options: [
          { label: 'Sit down with them and use plain words', hint: 'Warm and clear', effects: { bonds: 2 }, set: { plainTalk: true }, traits: { kind: 0.6 }, next: 'familyWarm' },
          { label: 'Give the full technical summary', hint: 'Precise', effects: { bonds: 0 }, set: { techTalk: true }, next: 'familyTech' },
          { label: 'Keep it brief, the next case is waiting', hint: 'Quick', effects: { bonds: -1, energy: 1 }, set: { briefTalk: true }, next: 'familyBrief' },
        ] },
      },
      familyWarm: {
        scene: 'waiting', station: 'family',
        say: [
          me('Please, sit. It went well. We took her gallbladder out through four small cuts, and she is waking up now.'),
          me('She’ll be sore and sleepy today. If she walks a little tonight, she may go home tomorrow.'),
          say('Julie', 'Oh, thank goodness. Can we see her?', 'julie'),
          me('In about an hour, in recovery. A nurse will come and get you. What questions do you have?'),
          say('Frank', 'None. You made it easy to understand. Thank you.', 'frank'),
        ],
        next: 'social',
      },
      familyTech: {
        scene: 'waiting', station: 'family',
        say: [
          me('The laparoscopic cholecystectomy was uncomplicated: four ports, no conversion to an open procedure, no intraoperative complications, and anesthesia emergence was uneventful.'),
          say('Julie', 'Sorry, is that ... good?', 'julie'),
          me('Yes, very good. Everything went as planned. She’s waking up now.'),
          say('Frank', 'Okay. Okay. Thank you.', 'frank'),
        ],
        next: 'social',
      },
      familyBrief: {
        scene: 'waiting', station: 'family',
        say: [
          me('It went fine. She’s in recovery. A nurse will update you.'),
          say('Frank', 'Fine? Is she ... can we...', 'frank'),
          nar('You are already halfway to the door. Julie puts a hand on her father’s arm.'),
        ],
        next: 'social',
      },
      social: {
        scene: 'corridor', station: 'hall', time: '4:30 PM',
        say: [
          nar('Two more cases and an afternoon of clinic later, Owen and Rosa catch you in the corridor.'),
          say('Owen', 'Dr. Nair, I’m on call tonight. Any advice?', 'owen'),
          say('Rosa', 'And you said you’d leave on time today. I heard you.', 'rosa'),
        ],
        choice: { prompt: 'What do you do?', options: [
          { label: 'Quiz Owen on appendicitis for ten minutes', hint: 'Teach', effects: { skill: 1, energy: -1 }, set: { quizOwen: true }, next: 'socialQuiz' },
          { label: 'Promise Owen he drives the camera on the next case', hint: 'Trust', effects: { bonds: 1 }, set: { ownCamera: true }, next: 'socialCamera' },
          { label: 'Head home on time', hint: 'Rest', effects: { energy: 1, joy: 1 }, set: { homeOnTime: true }, next: 'socialHome' },
        ] },
      },
      socialQuiz: {
        scene: 'corridor', station: 'hall',
        onEnter() { beats.evening.time = '6:30 PM'; },
        say: [
          me('Pain that starts near the belly button and moves to the lower right. What else do you look for?'),
          say('Owen', 'Fever, loss of appetite, tenderness right there. And imaging to be sure.', 'owen'),
          me('Good. And when you call me at 3 a.m., give me the story in that order.'),
        ],
        next: 'evening',
      },
      socialCamera: {
        scene: 'corridor', station: 'hall',
        onEnter() { beats.evening.time = '6:30 PM'; },
        say: [
          me('Next case we do together, you drive the camera. You were steady this morning.'),
          say('Owen', 'Really? Thank you. I won’t let it drift.', 'owen'),
          say('Rosa', 'He’ll be practicing on the coffee cups all night.', 'rosa'),
        ],
        next: 'evening',
      },
      socialHome: {
        scene: 'corridor', station: 'hall',
        onEnter() { beats.evening.time = '5:40 PM'; },
        say: [
          me('My advice: eat something now and sleep when you can. Page me if you need me.'),
          say('Rosa', 'Look at that. Out the door at five.', 'rosa'),
        ],
        next: 'evening',
      },
      evening: {
        scene: 'home', station: 'door', time: '6:30 PM', place: 'Home',
        onEnter() {
          const b = beats.evening;
          b.say[0].text = flag('homeOnTime') ? 'You’re early! I didn’t even start cooking.' : flag('breakfastArun') ? 'Six-thirty. Not bad. I kept my promise: there is a dal that keeps.' : 'There you are. Long day?';
        },
        say: [
          say('Arun', '...', 'arun'),
          me('Three cases and a full clinic. Good day, though. Everyone is doing well.'),
          say('Arun', 'Then the evening is yours. What do you feel like?', 'arun'),
        ],
        effects: { energy: -2 },
        choice: { prompt: 'Your evening:', options: [
          { label: 'Go for an evening run by the river', hint: 'Move', effects: { joy: 2, energy: -1 }, set: { eveningRun: true }, next: 'evenRun' },
          { label: 'Cook dinner with Arun', hint: 'Together', effects: { bonds: 2, joy: 1 }, set: { cooked: true }, next: 'cook' },
          { label: 'Call your mother', hint: 'Family', effects: { bonds: 1, joy: 1 }, set: { calledMom: true }, next: 'callMom' },
        ] },
      },
      evenRun: {
        scene: 'parkEve', station: 'overlook', time: '7:00 PM', place: 'Riverwalk',
        say: [nar('The city lights come on across the water. Find your rhythm: one easy breath for every few strides.')],
        task: c => c.tasks.timing({
          title: 'Find your pace', traits: { steady: 0.4 },
          intro: 'Tap as the marker reaches the bright zone to keep an even pace. Smooth beats fast.',
          beats: 6, period: 1.7, window: 0.5, action: 'Stride',
          prompt: 'Tap when the marker is in the bright zone.',
        }),
        next: 'night',
      },
      cook: {
        scene: 'home', station: 'kitchen', time: '7:00 PM',
        onEnter() {
          const s = st(); if (!s) return;
          beats.cook.say[3].text = s.flags.plainTalk ? 'Rosa says Owen practices on coffee cups. And Mrs. Ellis’s daughter hugged me in the hallway.'
            : 'Rosa says Owen practices on coffee cups. And I owe the Ellis family a better talk tomorrow.';
        },
        say: [
          say('Arun', 'You chop, I stir. And no talking about gallbladders at the table.', 'arun'),
          me('Deal. Onions, garlic, ginger. You know, my hands are very steady.'),
          say('Arun', 'That’s why you get the onions. Tell me something that happened today that wasn’t surgery.', 'arun'),
          me('Rosa says Owen practices on coffee cups. And Mrs. Ellis’s daughter hugged me in the hallway.'),
        ],
        next: 'night',
      },
      callMom: {
        scene: 'home', station: 'sofa', time: '7:15 PM',
        say: [
          say('Amma (on the phone)', 'Priya! You called on a weekday. Is everything all right?', null),
          me('Everything is fine, Amma. I just wanted to hear your voice.'),
          say('Amma (on the phone)', 'Are you eating? You sound tired. Tell Arun to make you eat.', null),
          me('He’s cooking right now. I’ll come for lunch on Sunday, I promise.'),
        ],
        next: 'night',
      },
      night: {
        scene: 'home', station: 'desk', time: '9:45 PM',
        onEnter() {
          const b = beats.night;
          b.say[0].text = flag('quizOwen') ? 'Owen is on call tonight. After that quiz, you know exactly what he will be looking at.' : 'You are on backup call tonight. If Owen needs a surgeon, your phone rings.';
        },
        say: [
          nar('...'),
          say('Arun', 'Bed? Or one more article?', 'arun'),
        ],
        choice: { prompt: 'It’s late.', options: [
          { label: 'Stay up and read about an unusual case', hint: 'Learn', effects: { skill: 1, energy: -2 }, set: { readCase: true }, next: 'nightRead' },
          { label: 'Go to sleep', hint: 'Rest', effects: { energy: 3 }, set: { slept: true }, next: 'nightSleep' },
        ] },
      },
      nightRead: {
        scene: 'home', station: 'desk', time: '11:50 PM',
        say: [nar('A case report about an appendix in an unusual position. You finish it, then one more. It’s almost midnight when you turn off the lamp.')],
        next: 'page',
      },
      nightSleep: {
        scene: 'home', station: 'bed', time: '10:00 PM',
        say: [nar('Phone on the nightstand, volume up. You are asleep before Arun turns off the light.')],
        next: 'page',
      },
      // ======================= NIGHT / DAY 2 =======================
      page: {
        scene: 'home', station: 'bed', day: 2, time: '2:40 AM', place: 'Home',
        onEnter() {
          const b = beats.page, e = meter('energy');
          b.say[0].text = e >= 6 ? 'Your phone buzzes on the nightstand. You are awake at the first ring.' : e >= 3 ? 'Your phone buzzes on the nightstand. It takes a second ring to pull you up out of sleep.' : 'Your phone buzzes. You were asleep for barely two hours, and your head feels full of sand.';
          b.say[1].text = flag('quizOwen') ? 'Dr. Nair, it’s Owen. Danny Reyes, 19. Pain started near his belly button and moved to the lower right, fever, no appetite. The scan shows appendicitis.' : 'Dr. Nair, it’s Owen. Sorry to wake you. Nineteen-year-old with appendicitis on the scan. His name is Danny Reyes. He’s hurting.';
          b.say[3].text = flag('cooked') ? 'Go. There is leftover dal for when you get back.' : flag('calledMom') ? 'Go. I’ll text your mother that you’re fine if she calls early.' : 'Go. Drive carefully.';
        },
        say: [
          nar('...'),
          say('Owen (on the phone)', '...', null),
          me('I’m on my way. Book the OR and let anesthesia know. Twenty minutes.'),
          say('Arun', '...', 'arunP'),
        ],
        effects: { energy: -1 },
        fact: { id: 'oncall', title: 'On call', text: 'Surgeons often work long, irregular hours, including overnight shifts and time on call.', source: SRC.bls },
        next: 'nightArrive',
      },
      nightArrive: {
        scene: 'corridor', station: 'hall', time: '3:15 AM', place: 'Lakeside General Hospital',
        onEnter() {
          const b = beats.nightArrive;
          b.say[0].text = flag('ownCamera') ? 'He’s asleep and Dr. Haddad is ready. And ... you said I could drive the camera?' : flag('homeOnTime') ? 'Thanks for coming in. I ate and I slept two hours, like you said.' : 'Thanks for coming in. He’s asleep and Dr. Haddad is ready.';
          b.say[1].text = flag('ownCamera') ? 'I did. Keep it steady and I’ll do the rest.' : 'Good. Let’s go.';
        },
        say: [
          say('Owen', '...', 'owen'),
          me('...'),
          nar('You scrub the same way you did this morning: jewelry off, wash, dry, rub, forearms first, hands up. Then the full Time Out with the night team. Nobody skips it at 3 a.m. either.'),
        ],
        next: 'appCamera',
      },
      appCamera: {
        scene: 'or', station: 'table', time: '3:40 AM', place: 'OR 4',
        onEnter() {
          lapReset('app');
          const b = beats.appCamera, e = meter('energy');
          b.say[1].text = e >= 6 ? 'You feel clear and steady. Good.' : e >= 3 ? 'A little tired, but steady enough. Slow is smooth.' : 'Your eyes are heavy. You take a slow breath and tell yourself: slow is smooth.';
        },
        say: [
          say('Dr. Haddad', 'He’s asleep and stable. Antibiotic went in twenty minutes ago.', 'haddad'),
          me('...'),
        ],
        task: c => cameraTask(c, 'app', nightWander(), flag('ownCamera') ? 2.5 : 3.5, 'Find the appendix', 'Center the view on the small finger-shaped target and hold it there.'),
        next: 'appTool',
      },
      appTool: {
        scene: 'or', station: 'table',
        say: [say('Theo', 'Instrument ready when you are.', 'theo')],
        task: c => toolTask(c, 'app', nightTol(), 'Guide the tool', 'Guide the tool tip along the dotted line, slow and even.'),
        onLeave() { M.tool.visible = false; },
        next: 'appClose',
      },
      appClose: {
        scene: 'or', station: 'close', time: '4:25 AM',
        onEnter() { M.tool.visible = false; OR.pad.visible = true; OR.showStitches(0); },
        say: [say('Owen', 'Appendix is out. Ports are out. Closing?', 'owenM')],
        task: c => closeTask(c, meter('energy') >= 3 ? 0.03 : 0.024, 'Close the small cut with even stitches.'),
        next: 'appDone',
      },
      appDone: {
        scene: 'or', station: 'table', time: '4:40 AM',
        onEnter() { OR.pad.visible = false; },
        say: [
          say('Theo', 'Sign Out. Laparoscopic appendectomy. Counts are correct. Specimen labeled.', 'theo'),
          say('Dr. Haddad', 'He’s waking up. No concerns for recovery.', 'haddad'),
          me('Thank you all. Owen, nice work tonight.'),
        ],
        next: 'mother',
      },
      mother: {
        scene: 'waiting', station: 'family', time: '5:00 AM', place: 'Family waiting area',
        onEnter() {
          const b = beats.mother;
          b.choice.options[0].label = flag('plainTalk') ? 'Sit with her and explain, the way you did for the Ellis family' : 'Sit with her and explain in plain words';
          b.choice.options[1].label = flag('briefTalk') ? 'Keep it short again; you are exhausted' : 'Give her the short version and go write notes';
        },
        say: [
          nar('Marisol Reyes, Danny’s mother, is alone in the waiting room, in a hoodie pulled on in a hurry. She is on her feet before you reach her.'),
          say('Marisol', 'Is he okay? Please tell me he’s okay.', 'marisol'),
        ],
        choice: { prompt: 'How do you talk with her?', options: [
          { label: '...', hint: 'Warm and clear', effects: { bonds: 2 }, set: { motherWarm: true }, next: 'motherWarm' },
          { label: '...', hint: 'Quick', effects: { bonds: -1, energy: 1 }, set: { motherQuick: true }, next: 'motherQuick' },
        ] },
      },
      motherWarm: {
        scene: 'waiting', station: 'family',
        say: [
          me('He’s okay. The operation went well. We took out his appendix through three small cuts, and he is waking up now.'),
          me('He’ll be sore for a few days. Owen will go over everything about going home with you this morning.'),
          say('Marisol', 'Thank you. Thank you for coming in the middle of the night.', 'marisol'),
          me('That’s the job. A nurse will bring you to him soon.'),
        ],
        next: 'rounds',
      },
      motherQuick: {
        scene: 'waiting', station: 'family',
        say: [
          me('He’s fine. Surgery went well. He’ll be in recovery for a while.'),
          say('Marisol', 'Oh. Okay. Thank you, Doctor.', 'marisol'),
          nar('She looks like she has a dozen more questions. You will ask Owen to check in with her later.'),
        ],
        next: 'rounds',
      },
      rounds: {
        scene: 'ward', station: 'door', time: '7:30 AM', place: 'Ward 5, room 12',
        onEnter() {
          const b = beats.rounds;
          b.say[0].text = flag('plainTalk') ? 'Dr. Nair! Frank told me you sat right down with them and explained everything. He actually understood it.'
            : flag('briefTalk') ? 'Good morning, Doctor. Frank said it was all very quick yesterday. Could you tell me how it went?' : 'Good morning, Doctor. Frank said you used a lot of big words yesterday.';
          b.say[1].text = flag('briefTalk') ? 'Of course. I’m sorry I rushed yesterday. It went well: four small cuts, the gallbladder is out, and nothing unexpected.' : 'You’re doing great. You walked the hall last night, and that’s exactly what we want.';
          b.say[2].text = flag('ownCamera') ? 'She’s ready to go home today. And Dr. Nair let me drive the camera on last night’s case.' : 'She is ready to go home today if her lunch stays down. I’ll write the discharge orders.';
        },
        say: [
          say('Margaret', '...', 'margaret'),
          me('...'),
          say('Owen', '...', 'owen'),
          say('Frank', 'Thank you, Doctor. Truly.', 'frank'),
        ],
        fact: { id: 'pay', title: 'The numbers', text: 'The median pay for all physicians and surgeons was $275,930 a year in May 2025, and $414,010 for the group BLS calls “surgeons, all other.” There were about 862,800 physician and surgeon jobs in 2025, projected to grow 4 percent by 2035, with about 22,100 openings a year.', source: SRC.bls },
        next: 'ending',
      },
      ending: {
        scene: 'ward', station: 'door',
        onEnter() {
          const b = beats.ending, s = st(); if (!s) return;
          const f = s.flags, m = s.meters;
          const fam = f.plainTalk && f.motherWarm ? 'Two families heard good news from you in words they could hold on to.'
            : f.plainTalk || f.motherWarm ? 'One family left with every question answered. Next time, you’ll make the time for both.'
              : 'The operations went well. The talking part is a skill too, and it deserves the same care.';
          const home = f.cooked ? 'Tonight there is dal in the fridge and Arun on the couch.' : f.calledMom ? 'Sunday lunch with Amma is on the calendar.' : f.eveningRun ? 'Your running shoes are by the door for tomorrow.' : 'Home is waiting.';
          const rest = m.energy <= 3 ? 'First, though, sleep. You have earned it.' : 'You are tired, but it’s the good kind.';
          b.say[0].text = fam; b.say[1].text = `${home} ${rest}`;
        },
        say: [nar('...'), nar('...')],
        end: true,
      },
    };

    // stage people for every beat (each beat sets its own scene)
    for (const [id, b] of Object.entries(beats)) {
      const orig = b.onEnter;
      b.onEnter = () => { W.stage(id, b.scene); if (orig) orig(); };
    }
    for (const [name, sc] of Object.entries(scenes)) {
      const prev = sc.onEnter;
      sc.onEnter = () => { const id = st() && st().beat; if (id && beats[id] && beats[id].scene === name) W.stage(id, name); if (prev) prev(); };
    }

    const report = {
      title: 'A day and a night on call',
      closing: s => {
        const f = s.flags, m = s.meters;
        const a = m.bonds >= 8 ? 'Patients and families trusted you' : m.bonds >= 6 ? 'You looked after people well' : 'Your hands did good work';
        const b = f.slept ? 'and you slept before the page came' : 'and you ran the night case on very little sleep';
        return `${a}, ${b}. Two people are recovering because a team stopped, checked, and took care.`;
      },
    };
    return { scenes, start: 'wake', beats, cast, report };
  },
};
