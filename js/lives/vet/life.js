// Dr. Hannah Brooks, 33, small-animal veterinarian at Cedar Hollow Animal Clinic (fictional): two days.
// Facts come only from research/D-careers.md section 8 (BLS Occupational Outlook Handbook; Open Education Alberta,
// Veterinary Medical Terminology 5.1). Every animal here is calm and friendly, and every one of them goes home well.
import * as THREE from '../../three.js';
import { buildAll } from './scenes.js';
import { V, PI, clamp, pickBall } from './common.js';
import { TARTAR_T } from './scene-clinic.js';

const SRC = {
  bls: 'U.S. Bureau of Labor Statistics, Occupational Outlook Handbook: Veterinarians (bls.gov/ooh/healthcare/veterinarians.htm)',
  oea: 'Veterinary Medical Terminology, 5.1 The Physical Examination, Open Education Alberta (pressbooks.openeducationalberta.ca)',
};
const SAFE = 'Simplified for learning. Real work requires certified training and supervision.';

export default {
  async build(ctx) {
    const W = await buildAll(ctx);
    const { scenes, refs, R, cast } = W;
    const st = () => ctx.state;
    const flag = k => !!(st() && st().flags && st().flags[k]);
    const meter = k => (st() && st().meters ? st().meters[k] : 5);
    const score = id => (st() && st().scores ? st().scores[id] || 0 : 0);
    const setFlag = (k, v) => { const s = st(); if (s && s.flags) s.flags[k] = v; };
    const _w = new THREE.Vector3();

    // world position of an animal's anchor, in a scene group's space
    const anchorIn = (key, name, sceneName, out) => {
      const e = R.animals[key], g = refs[sceneName].group;
      e.a.group.updateWorldMatrix(true, true);
      e.a.anchorWorld(name, out);
      g.updateWorldMatrix(true, false); g.worldToLocal(out);
      return out;
    };

    // ------------------------------------------------------------ exam room: pick volumes on Pepper, tool feedback
    const E = refs.exam;
    const pep = { mouth: pickBall('pepMouth', 0.055, 0, 1, 0), belly: pickBall('pepBelly', 0.07, 0, 1, 0), coat: pickBall('pepCoat', 0.07, 0, 1, 0) };
    for (const k in pep) E.group.add(pep[k]);
    const placePepperPicks = () => {
      const head = anchorIn('pepper', 'head', 'exam', V(0, 0, 0)), mouth = anchorIn('pepper', 'mouth', 'exam', V(0, 0, 0)), back = anchorIn('pepper', 'back', 'exam', V(0, 0, 0));
      pep.mouth.position.copy(mouth);
      pep.belly.position.copy(back).lerp(head, 0.15); pep.belly.position.y = E.TOP + 0.12; pep.belly.position.z += 0.06;
      pep.coat.position.copy(back).lerp(head, -0.35); pep.coat.position.y += 0.02;
    };
    const lift = obj => { if (!obj || !obj.parent) return; const y0 = obj.position.y; R.tween(0.7, k => { obj.position.y = y0 + Math.sin(k * PI) * 0.06; }, () => { obj.position.y = y0; }); };
    const homeOf = new Map();
    for (const k in E.vac) homeOf.set(E.vac[k], { p: E.vac[k].position.clone(), r: E.vac[k].rotation.clone() });
    const resetVaccines = () => { for (const [o, h] of homeOf) { o.position.copy(h.p); o.rotation.copy(h.r); o.visible = true; } };

    // ------------------------------------------------------------ treatment room: dental view, heart and lung targets
    const T = refs.treat;
    const resetSpots = () => { for (const m of T.dental.userData.spots) m.visible = true; };
    const heartBall = pickBall('mapleHeart', 0.06, 0, 1, 0), lungBall = pickBall('mapleLungs', 0.06, 0, 1, 0);
    T.group.add(heartBall, lungBall);
    const placeMaplePicks = () => {
      const head = anchorIn('maple', 'head', 'treat', V(0, 0, 0)), back = anchorIn('maple', 'back', 'treat', V(0, 0, 0));
      // offset toward the camera side of her chest
      const sp = T.stations.recover.pos, side = V(sp[0] - back.x, 0, sp[2] - back.z).normalize().multiplyScalar(0.12);
      heartBall.position.copy(back).lerp(head, 0.32).add(side); heartBall.position.y -= 0.2;
      lungBall.position.copy(back).lerp(head, 0.05).add(side); lungBall.position.y -= 0.1;
    };

    // ------------------------------------------------------------ shelter: Clover comes to the gate when you stay calm
    const S = refs.shelter;
    let cloverWalking = false;
    const followClover = () => { anchorIn('clover', 'head', 'shelter', _w); S.calm.position.copy(_w); };

    // ------------------------------------------------------------ trail: Juniper hops the stepping stones on your word
    const TR = refs.trail;
    const hopTo = (i, done) => {
      const j = R.animals.juniper; if (!j) return;
      const g = j.a.group, from = g.position.clone(), to = TR.stones[Math.min(i, TR.stones.length - 1)].clone();
      g.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      g.scale.set(1, 1, 1);
      try { j.a.play('trot'); } catch (err) { /* optional */ }
      R.tween(0.55, k => { g.position.lerpVectors(from, to, k); g.position.y += Math.sin(k * PI) * 0.22; }, () => { g.position.copy(to); try { j.a.play('wag'); } catch (err) { /* optional */ } if (done) done(); });
    };

    // ------------------------------------------------------------ the beats
    const say = (who, text, actor, anim) => ({ who, text, actor, anim });
    const me = text => ({ who: 'me', text });
    const nar = text => ({ who: 'narrator', text });
    const beats = {
      // ================= DAY 1 =================
      wake: {
        scene: 'home', station: 'kitchen', day: 1, time: '6:40 AM', place: 'Home',
        say: [
          nar('Your bungalow, early. Juniper, your collie, has been sitting by her bowl since the alarm went off.'),
          nar('Busy day ahead at Cedar Hollow Animal Clinic: a new puppy, an x-ray, and a cat’s dental cleaning.'),
        ],
        choice: { prompt: 'You have half an hour before you leave. What do you do?', options: [
          { label: 'Take Juniper for a walk around the block', hint: 'Juniper', effects: { joy: 1 }, set: { walked: true }, next: 'walkMorning' },
          { label: 'Make a real breakfast and sit down to eat it', hint: 'Rest', effects: { energy: 1, joy: 1 }, set: { ateWell: true }, next: 'breakfast' },
          { label: 'Read through today’s cases at the table', hint: 'Work', effects: { skill: 1 }, set: { reviewed: true }, next: 'review' },
        ] },
      },
      walkMorning: {
        scene: 'home', station: 'door',
        say: [
          nar('Juniper spins once at the sight of the leash. Twenty minutes around the block, sprinklers ticking, one very interesting fire hydrant.'),
          me('Good girl. You get the yard and the couch today. I get a puppy.'),
        ],
        next: 'arrive',
      },
      breakfast: {
        scene: 'home', station: 'kitchen',
        say: [
          nar('Eggs, toast, coffee you actually finish while it’s hot. Juniper supervises from the rug, hopeful.'),
          me('No, the toast is mine. You had breakfast. I watched you.'),
        ],
        next: 'arrive',
      },
      review: {
        scene: 'home', station: 'kitchen',
        say: [
          nar('Coffee and the clinic laptop. Rocket the beagle is booked for an x-ray: vomiting since yesterday, and a known habit of stealing socks.'),
          me('Oh, Rocket. Not again.'),
        ],
        next: 'arrive',
      },
      arrive: {
        scene: 'lobby', station: 'desk', time: '7:50 AM', place: 'Cedar Hollow Animal Clinic',
        say: [
          say('Rosa', 'Morning, Dr. Brooks. Pepper the puppy is first at 8:30, Rocket is here for his x-ray, and Mrs. Okafor brings Miso at 1:30.', 'rosa'),
          say('Theo', 'Rocket is resting in the back. And I already put the treats out for Pepper. Priorities.', 'theo'),
          me('Perfect. Let’s have a good day, everybody.'),
        ],
        next: 'puppyIntro',
      },
      puppyIntro: {
        scene: 'exam', station: 'door', time: '8:30 AM', place: 'Exam room 1',
        onEnter() {
          const p = R.animals.pepper; if (!p) return;
          const go = () => { try { p.a.walkTo(-0.35, 0.45, { speed: 0.35 }).then(() => p.a.walkTo(-0.85, 0.2, { speed: 0.35 })).then(() => { p.a.pose('sit'); p.a.play('wag'); }).catch(() => {}); } catch (err) { /* optional */ } };
          go();
        },
        say: [
          say('Jamie', 'This is Pepper! Ten weeks old. She’s my first dog ever, so I have about a hundred questions.', 'jamie'),
          me('Ask all hundred. First, let’s just watch her explore for a minute.'),
          nar('Pepper sniffs the cabinet, the carrier, your shoe. Bright eyes, steady legs, busy tail.'),
        ],
        fact: { id: 'watchFirst', title: 'Look before you touch', text: 'A vet exam often starts by simply watching the animal move around the room, before anyone touches it.', source: SRC.oea },
        next: 'puppyExam',
      },
      puppyExam: {
        scene: 'exam', station: 'table',
        onEnter() { placePepperPicks(); },
        say: [
          say('Theo', 'Up you go, Pepper. She’s on the table scale.', 'theo'),
          say('Jamie', 'Is it weird that I’m nervous for her?', 'jamie'),
          me('Not weird at all. I’ll tell you everything as I go.'),
        ],
        task: c => c.tasks.sequence({
          title: 'Puppy wellness exam', traits: { hands: 0.5, focus: 0.5 },
          intro: `Check Pepper from nose to tail in a sensible order: weight, temperature, eyes, ears, teeth, heart and lungs, belly, then coat and skin. Select each tool or spot in turn. ${SAFE}`,
          prompt: 'Select the next step of the exam.',
          steps: [
            { object: E.lcd, label: 'Weight (table scale)', why: 'Weight comes first, while Pepper stands still on the table scale. It is the baseline for everything else.' },
            { object: E.tools.thermo, label: 'Thermometer', why: 'Temperature is the next vital sign, before the hands-on check from head to tail.' },
            { object: E.tools.ophth, label: 'Ophthalmoscope (eyes)', why: 'The head comes next, starting with the eyes.' },
            { object: E.tools.oto, label: 'Otoscope (ears)', why: 'After the eyes come the ears: a quick look inside with the otoscope.' },
            { object: pep.mouth, label: 'Teeth and gums', why: 'Then the mouth: puppy teeth, and gums that should be pink.' },
            { object: E.tools.steth, label: 'Stethoscope (heart and lungs)', why: 'With the head done, move to the chest and listen to the heart and lungs.' },
            { object: pep.belly, label: 'Belly', why: 'After the chest, gently feel the belly. Body condition is scored by feel here too.' },
            { object: pep.coat, label: 'Coat and skin', why: 'Skin and coat come near the end of the head-to-tail check.' },
          ],
          onStep(i) {
            const notes = ['Weight: 11 pounds. Right on track.', 'Temperature: normal.', 'Eyes: bright and clear.', 'Ears: clean.', 'Teeth and gums: healthy and pink.', 'Heart and lungs: strong and clear.', 'Belly: soft. Body condition: just right.', 'Coat: shiny. No fleas.'];
            ctx.ui.toast(notes[i] || '', 2.2);
            const tool = [null, E.tools.thermo, E.tools.ophth, E.tools.oto, null, E.tools.steth][i];
            if (tool) lift(tool);
            if (i === 0 || i === 1) ctx.audio.sfx('beep', { gain: 0.25 });
            const p = R.animals.pepper; if (p) try { p.a.play(i === 7 ? 'happy' : 'wag'); } catch (err) { /* optional */ }
          },
        }),
        fact: { id: 'bcs', title: 'Scored by feel', text: 'Body condition scoring is done by feel: the vet palpates the layer of fat covering the body.', source: SRC.oea },
        next: 'vaccines',
      },
      vaccines: {
        scene: 'exam', station: 'counter',
        onEnter() { resetVaccines(); },
        say: [
          me('Pepper is healthy, Jamie. Today she gets her puppy vaccines.'),
          say('Theo', 'I’ll hold her, nice and snug. Scared animals can bite or scratch, even sweet ones, so I keep her comfy and you work.', 'theo'),
        ],
        fact: { id: 'risks', title: 'Gentle hands, real risks', text: 'Veterinarians risk bites, kicks and scratches from frightened or hurting animals, and infection from sick ones.', source: SRC.bls },
        task: c => c.tasks.place({
          title: 'Prepare the vaccines', traits: { focus: 0.6, hands: 0.3 },
          intro: `Set up for Pepper’s vaccines. Put her chart beside the tray, then the vaccine her chart lists and a sealed syringe on the tray. A vial that is not on her chart goes back to the fridge bin. ${SAFE}`,
          prompt: 'Pick up an item, then select where it goes.',
          items: [
            { object: E.vac.chart, label: 'Pepper’s chart', slot: 'chart', why: 'The chart goes beside the tray, so you can check each label against it.' },
            { object: E.vac.vial, label: 'Blue-cap vaccine (on the chart)', slot: ['trayA', 'trayB'], why: 'The vaccine on Pepper’s chart goes on the prep tray.' },
            { object: E.vac.syringe, label: 'Sealed syringe', slot: ['trayA', 'trayB'], why: 'A new, sealed syringe goes on the prep tray.' },
            { object: E.vac.vial2, label: 'Red-cap vial (not on the chart)', slot: 'bin', why: 'This vial is not on Pepper’s chart today. It goes back to the fridge bin, never on the tray.' },
          ],
          slots: [
            { id: 'chart', pos: E.slots.chart, label: 'Beside the tray' },
            { id: 'trayA', pos: E.slots.trayA, label: 'Prep tray' },
            { id: 'trayB', pos: E.slots.trayB, label: 'Prep tray' },
            { id: 'bin', object: E.vac.bin, label: 'Back-to-fridge bin' },
          ],
        }),
        next: 'vaccineGiven',
      },
      vaccineGiven: {
        scene: 'exam', station: 'table',
        say: [
          nar('Theo holds Pepper close and offers a treat. A tiny pinch, and it’s over before she finishes chewing. The used needle goes straight into the sharps container.'),
          say('Jamie', 'That’s it? She didn’t even notice!', 'jamie'),
          me('Treats help a lot. She’s due back in a few weeks for the next round. Now, about those hundred questions...'),
        ],
        next: 'xray',
      },
      xray: {
        scene: 'treat', station: 'xray', time: '10:45 AM', place: 'Treatment room',
        onEnter() {
          beats.xray.say[0].text = flag('reviewed') ? 'Rocket’s films are up. You read his history at breakfast, so you already have a guess.'
            : 'Rocket’s films are up: ten-year-old beagle, vomiting since yesterday, otherwise bright and wagging.';
        },
        say: [
          nar('...'),
          say('Theo', 'His owner, Frank, says one of his socks went missing yesterday. Again.', 'theo'),
          me('Let’s see what the film says before we decide anything.'),
        ],
        task: c => c.tasks.find({
          title: 'Read the x-ray', traits: { focus: 0.7 },
          intro: 'Find what doesn’t belong. Bones look bright, soft tissue looks gray, and gas looks dark. Something in Rocket’s stomach has a pattern no stomach makes on its own.',
          prompt: 'Look over the film and select what does not belong.',
          targets: [{ object: T.filmPick.sock, label: 'The sock', why: 'A rolled-up sock in the stomach.' }],
          decoys: [
            { object: T.filmPick.heart, label: 'Heart', why: 'That round shadow in the chest is the heart, right where it belongs.' },
            { object: T.filmPick.spine, label: 'Spine', why: 'Those are the vertebrae of the spine. Nice and straight for a ten-year-old.' },
            { object: T.filmPick.gas, label: 'Gas', why: 'Dark spots in the belly are pockets of gas in the bowel. Normal.' },
            { object: T.filmPick.bladder, label: 'Bladder', why: 'That is the bladder. Normal size.' },
          ],
          count: 1, time: 30,
        }),
        fact: { id: 'duties', title: 'What vets do', text: 'Veterinarians examine and diagnose animals, treat wounds, perform surgery, give vaccines, take x-rays, advise owners and prescribe medicine.', source: SRC.bls },
        next: 'xrayDone',
      },
      xrayDone: {
        scene: 'treat', station: 'recover',
        say: [
          me('There it is: a rolled-up sock, sitting in his stomach. No wonder he feels off.'),
          say('Theo', 'Want me to call Frank?', 'theo'),
          me('Yes. We’ll take it out this afternoon. Tell him Rocket is comfortable and still begging for snacks.'),
          nar('Rocket thumps his tail on the mat, unbothered, as if socks were a perfectly normal lunch.'),
        ],
        next: 'lunch',
      },
      lunch: {
        scene: 'lobby', station: 'desk', time: '12:30 PM',
        say: [
          say('Rosa', 'It’s Theo’s birthday, and there’s a chocolate cake in the break room. For humans only.', 'rosa'),
          say('Theo', 'Thirty! Don’t sing. Please don’t sing.', 'theo'),
          say('Rosa', 'Also, Mr. Hale called about his rabbit, Biscuit. He sounded worried. And your charts from this morning are still open.', 'rosa'),
        ],
        choice: { prompt: 'You have half an hour. How do you spend it?', options: [
          { label: 'Have cake with the team (and sing anyway)', hint: 'Team', effects: { bonds: 2, joy: 1 }, traits: { people: 0.5 }, set: { lunchTeam: true }, next: 'lunchTeam' },
          { label: 'Call Mr. Hale back about Biscuit', hint: 'Owner', effects: { bonds: 1, skill: 1 }, traits: { people: 0.5 }, set: { lunchCall: true }, next: 'lunchCall' },
          { label: 'Finish your charts at the desk', hint: 'Records', effects: { skill: 1, energy: 1 }, traits: { focus: 0.5 }, set: { lunchRecords: true }, next: 'lunchRecords' },
        ] },
      },
      lunchTeam: {
        scene: 'lobby', station: 'desk',
        say: [
          nar('You sing. Rosa sings louder. Theo hides his face behind a paper plate.'),
          say('Theo', 'Worst. Best. Birthday. Thanks, Doc.', 'theo'),
          say('Rosa', 'I saved you the corner piece. More frosting.', 'rosa'),
        ],
        next: 'worried',
      },
      lunchCall: {
        scene: 'lobby', station: 'desk',
        say: [
          nar('Mr. Hale is worried Biscuit is eating less hay. You ask questions, listen, and book Biscuit for a check tomorrow morning.'),
          me('You did the right thing calling. We’ll take a good look at her tomorrow.'),
          say('Rosa', 'He sounded so much better when you hung up.', 'rosa'),
        ],
        next: 'worried',
      },
      lunchRecords: {
        scene: 'lobby', station: 'desk',
        say: [
          nar('Pepper’s exam, her vaccines, Rocket’s x-ray: everything written down while it’s fresh.'),
          say('Rosa', 'Charts done before one o’clock? I’m telling everyone.', 'rosa'),
          me('Future me will thank present me.'),
        ],
        next: 'worried',
      },
      worried: {
        scene: 'exam', station: 'table', time: '1:30 PM', place: 'Exam room 1',
        say: [
          say('Grace', 'Miso has never had anesthesia before. She’s fourteen. I read things online and now I can’t stop worrying.', 'grace'),
          say('Theo', 'Her pre-anesthetic check looked good, Mrs. Okafor.', 'theo'),
          nar('Miso, a round orange cat, blinks slowly at you from the table. Grace is holding her own hands very tightly.'),
        ],
        choice: { prompt: 'How do you help Grace feel better?', options: [
          { label: 'Walk her through the whole day, step by step', hint: 'Explain', effects: { bonds: 2 }, traits: { people: 0.6 }, set: { graceExplained: true }, next: 'explain' },
          { label: 'Promise a call and a photo when Miso wakes up', hint: 'Reassure', effects: { bonds: 1, joy: 1 }, traits: { people: 0.4 }, set: { gracePhoto: true }, next: 'promisePhoto' },
          { label: 'Tell her kindly that it’s routine and you have it handled', hint: 'Keep it short', effects: { energy: 1 }, set: { graceBrief: true }, next: 'reassure' },
        ] },
      },
      explain: {
        scene: 'exam', station: 'table',
        say: [
          me('Here’s her whole afternoon. Theo places a small IV line, she drifts off, and Theo watches her heart, breathing and oxygen the entire time.'),
          me('I clean and check every tooth. Then she wakes up somewhere warm, wrapped in a blanket, and we call you.'),
          say('Grace', 'Somebody is watching her the whole time? The whole time?', 'grace'),
          say('Theo', 'The whole time. That’s my job, and I’m good at it.', 'theo'),
          say('Grace', '...Okay. Okay. Thank you for telling me all of it.', 'grace'),
        ],
        next: 'dentalIntro',
      },
      promisePhoto: {
        scene: 'exam', station: 'table',
        say: [
          me('I’ll call you myself the moment she’s awake. And Theo will send you a photo of her, cozy in a blanket.'),
          say('Grace', 'A photo? Would you really?', 'grace'),
          say('Theo', 'Cats waking up look very offended. It’s a great photo every time.', 'theo'),
          say('Grace', '(laughing) Then I want two.', 'grace'),
        ],
        next: 'dentalIntro',
      },
      reassure: {
        scene: 'exam', station: 'table',
        say: [
          me('This is a routine procedure, Mrs. Okafor. She’s in very good hands. We’ll call you this afternoon.'),
          say('Grace', 'Routine. Right. I’m sure you’re right.', 'grace'),
          nar('She smiles, but she pets Miso three more times before she leaves. Maybe she needed a little more than that.'),
        ],
        next: 'dentalIntro',
      },
      dentalIntro: {
        scene: 'treat', station: 'table', time: '2:10 PM', place: 'Treatment room',
        say: [
          nar('Miso is asleep on her side on a soft, warm pad. The monitor hums along quietly beside her.'),
          say('Theo', 'Heart rate steady, breathing steady, oxygen good. She’s comfortable. You’re clear to start, Doc.', 'theo'),
        ],
        next: 'dental',
      },
      dental: {
        scene: 'treat', station: 'table',
        onEnter() { resetSpots(); },
        say: [me('Dental camera on. Let’s get those teeth sparkling, Miso.')],
        task: c => {
          const dv = T.dental, pts = dv.userData.path(24);
          dv.updateWorldMatrix(true, false); T.group.updateWorldMatrix(true, false);
          const path = pts.map(p => T.group.worldToLocal(dv.localToWorld(p.clone())));
          return c.tasks.trace({
            title: 'Dental cleaning', traits: { hands: 0.6, calm: 0.4 },
            intro: `Miso is asleep and comfortable while Theo watches her monitor. On the dental camera screen, guide the cleaning along her gumline, slow and steady, and the tan spots of tartar clear away. ${SAFE}`,
            prompt: 'Keep your pointer on the bead and follow the gumline.',
            path, tolerance: 0.05, speed: 0.07,
            onProgress(u) { const sp = dv.userData.spots; for (let i = 0; i < sp.length; i++) if (sp[i].visible && u >= TARTAR_T[i]) sp[i].visible = false; },
          });
        },
        onLeave() { for (const m of T.dental.userData.spots) m.visible = false; setFlag('dentalSmooth', score('dental') >= 0.75); },
        set: { dentalSmooth: false },
        next: 'dentalDone',
      },
      dentalDone: {
        scene: 'treat', station: 'table', time: '3:05 PM',
        onEnter() {
          const b = beats.dentalDone;
          b.say[0].text = flag('dentalSmooth') ? 'Clean, smooth work. Her teeth look great. Waking her up now.' : 'Every tooth is clean. Took a little longer, but she never minded. Waking her up now.';
          b.say[1].text = flag('graceExplained') ? 'You call Grace. She knows every step already, so you just tell her: done, and Miso is waking up warm.'
            : flag('gracePhoto') ? 'You call Grace while Theo takes the photo: one very offended orange cat in a blue blanket.'
              : 'You call Grace. She lets out a long breath on the phone. "Oh, thank goodness."';
        },
        say: [say('Theo', '...', 'theo'), nar('...'), nar('Miso stretches, yawns, and goes back to sleep in her warm blanket. Exactly what a cat should do.')],
        next: 'evening',
      },
      evening: {
        scene: 'lobbyN', station: 'desk', time: '6:00 PM', place: 'Cedar Hollow Animal Clinic',
        say: [
          say('Rosa', 'Rocket’s sock is out, he’s resting, and Frank is picking him up in the morning. Lights off, everyone.', 'rosa'),
          say('Theo', 'Plans tonight, Doc? The shelter on Route 9 always needs a hand on Tuesdays.', 'theo'),
        ],
        choice: { prompt: 'Your evening is yours. What do you do?', options: [
          { label: 'Trail run with Juniper at the creek', hint: 'Outdoors', effects: { joy: 2, energy: -1 }, traits: { calm: 0.3 }, set: { trail: true }, next: 'trail' },
          { label: 'Volunteer at the animal shelter', hint: 'Give back', effects: { bonds: 1, joy: 1, energy: -1 }, traits: { people: 0.3, calm: 0.3 }, set: { shelter: true }, next: 'shelter' },
          { label: 'Quiet movie night on the couch', hint: 'Rest', effects: { energy: 2, joy: 1 }, set: { movie: true }, next: 'movie' },
        ] },
      },
      trail: {
        scene: 'trail', station: 'creek', time: '6:45 PM', place: 'Willow Creek trailhead',
        say: [
          nar('Golden light on the creek. Two easy miles behind you, and Juniper is still bouncing.'),
          me('Stepping stones, Juni. You wait for my word on every stone. Ready?'),
        ],
        next: 'trailHop',
      },
      trailHop: {
        scene: 'trail', station: 'creek',
        task: c => c.tasks.timing({
          title: 'Stepping stones with Juniper', traits: { calm: 0.4, focus: 0.3 },
          intro: 'Juniper crouches, ready to jump. Say "Hop!" when the marker reaches the bright zone and she hops to the next stone. Too early or too late and she waits for you to try again.',
          beats: 5, period: 1.9, window: 0.45, action: 'Hop!',
          cue(phase) { const j = R.animals.juniper; if (j) j.a.group.scale.y = 1 - 0.07 * phase; },
          onHit(i) { hopTo(i); ctx.audio.sfx('footsteps', { gain: 0.15 }); },
        }),
        onLeave() { const j = R.animals.juniper; if (j) j.a.group.scale.set(1, 1, 1); R.finishTweens(); setFlag('trailGood', score('trailHop') >= 0.7); },
        set: { trailGood: false },
        next: 'trailDone',
      },
      trailDone: {
        scene: 'trail', station: 'creek',
        onEnter() {
          beats.trailDone.say[0].text = flag('trailGood') ? 'Five stones, five perfect hops. Juniper sits on the far bank, grinning the way only a collie can.'
            : 'A couple of pauses, one splashy paw, and a very proud dog on the far bank.';
        },
        say: [nar('...'), me('Best part of my day, and I spent it with a puppy. Don’t tell Pepper.')],
        next: 'night',
      },
      shelter: {
        scene: 'shelter', station: 'room', time: '6:40 PM', place: 'Route 9 Animal Shelter',
        say: [
          say('Dee', 'Dr. Brooks! Perfect timing. Maple went home with her new family this morning, and Duke is ready for his walk.', 'dee'),
          say('Dee', 'But I’d love your help with Clover. She’s shy. She hasn’t come to the gate for anyone yet.', 'dee'),
        ],
        next: 'shelterCalm',
      },
      shelterCalm: {
        scene: 'shelter', station: 'runs',
        onEnter() { cloverWalking = false; followClover(); },
        say: [me('Hi, Clover. I’m just going to sit here and be boring. Take your time.')],
        task: c => c.tasks.hold({
          title: 'Earn Clover’s trust', traits: { calm: 0.7 },
          intro: 'Shy dogs come forward when nothing feels rushed. Rest your pointer softly on Clover and keep it there. If she feels safe, she will come to you on her own.',
          prompt: 'Stay calm. Keep your pointer on Clover.',
          target: { object: S.calm, radius: 0.2, seconds: 7, label: 'Clover' },
          onProgress(f) {
            const cl = R.animals.clover; if (!cl) return;
            if (!cloverWalking && f > 0.25) {
              cloverWalking = true;
              try { cl.a.pose('stand'); cl.a.walkTo(S.shy.x - 0.1, S.shy.gateZ, { speed: 0.18 }).then(() => { cl.a.pose('sit'); cl.a.play('wag'); }).catch(() => {}); } catch (err) { /* optional */ }
            }
            followClover();
          },
        }),
        onLeave() { setFlag('cloverTrust', score('shelterCalm') >= 0.6); },
        next: 'shelterDone',
      },
      shelterDone: {
        scene: 'shelter', station: 'room',
        say: [
          nar('Clover sits at the gate and sniffs your fingers through the bars. Her tail moves. Just a little, but it moves.'),
          say('Dee', 'Look at that. First time ever. You have the magic.', 'dee'),
          me('No magic. Just patience. She did the brave part.'),
        ],
        next: 'night',
      },
      movie: {
        scene: 'homeN', station: 'sofa', time: '8:00 PM', place: 'Home',
        say: [
          nar('Pajamas, popcorn, an old comedy you’ve seen ten times. Juniper sighs happily on the floor beside the couch.'),
          me('No popcorn for you. I see you looking.'),
        ],
        next: 'night',
      },
      night: {
        scene: 'homeN', station: 'living', time: '10:30 PM', place: 'Home',
        onEnter() {
          beats.night.say[0].text = flag('trail') ? 'Juniper is asleep before you finish brushing your teeth. Your legs feel the run.'
            : flag('shelter') ? 'Home late, smelling faintly of shelter. Juniper sniffs you over carefully, then forgives you.'
              : 'The movie is over. Juniper is already snoring on her bed.';
        },
        say: [nar('...'), nar('There’s a new veterinary journal on the coffee table with an article you’ve wanted to read.')],
        choice: { prompt: 'It’s getting late.', options: [
          { label: 'Go to sleep', hint: 'Rest', effects: { energy: 3 }, set: { slept: true }, next: 'sleepEarly' },
          { label: 'Stay up and read the journal', hint: 'Learn', effects: { skill: 1, energy: -2 }, set: { stayedUp: true }, next: 'stayUp' },
        ] },
      },
      sleepEarly: {
        scene: 'homeN', station: 'living',
        say: [nar('Lights out by 10:45. Juniper’s tags jingle once as she curls up tighter. You sleep straight through.')],
        next: 'day2',
      },
      stayUp: {
        scene: 'homeN', station: 'sofa',
        say: [
          nar('One article becomes three. It’s after one when you finally close the journal. Worth it, mostly.'),
          me('This is why I needed eight years of school. There’s always more to learn.'),
        ],
        fact: { id: 'become', title: 'The long road', text: 'Vets earn a bachelor’s degree, then a four-year Doctor of Veterinary Medicine degree (DVM or VMD). They pass a national exam, usually a state exam too, and need a state license: about eight years after high school.', source: SRC.bls },
        next: 'day2',
      },

      // ================= DAY 2 =================
      day2: {
        scene: 'lobby', station: 'desk', day: 2, time: '8:05 AM', place: 'Cedar Hollow Animal Clinic',
        onEnter() {
          const b = beats.day2;
          b.say[0].text = 'Rocket! He’s wagging! Dr. Brooks, thank you. I’m keeping my socks in a drawer from now on.';
          b.say[1].text = flag('graceExplained') ? 'Grace Okafor dropped off a card: "Thank you for explaining everything. I slept like a baby, and so did Miso."'
            : flag('gracePhoto') ? 'Grace Okafor dropped off a card with the photo printed out: "Miso, offended and beautiful. Thank you!"'
              : 'Grace Okafor called this morning. Miso is eating breakfast like nothing happened. She says thank you.';
          b.say[2].text = flag('lunchTeam') ? 'Theo’s birthday cake is somehow still in the break room, by the way. Breakfast of champions.'
            : flag('lunchCall') ? 'And Mr. Hale is here early with Biscuit. He said your call yesterday made his whole night better.'
              : 'And since your charts were done, I could fit two extra appointments in today. You’re welcome.';
        },
        say: [say('Frank', '...', 'frank'), say('Rosa', '...', 'rosa'), say('Rosa', '...', 'rosa')],
        fact: { id: 'pay', title: 'What it pays', text: 'The median pay for veterinarians was $130,100 a year ($62.55 an hour) in May 2025. The lowest 10 percent earned under $73,920 and the highest 10 percent over $215,700.', source: SRC.bls },
        next: 'closing',
      },
      closing: {
        scene: 'lobbyN', station: 'door', time: '5:52 PM',
        onEnter() {
          ctx.audio.sfx('door', { gain: 0.4 });
          const b = beats.closing;
          b.say[0].text = flag('shelter') ? 'Wait. You know this dog: Maple, the chocolate lab from the shelter last night. Adopted yesterday.'
            : 'Eight minutes to closing. The door swings open: a man in a hurry, and a chocolate lab who looks very pleased with herself.';
          b.choice.options[2].label = flag('shelter') ? 'Kneel by Maple: you know her from the shelter' : 'Calm Sam down first, then ask';
        },
        say: [
          nar('...'),
          say('Sam', 'I’m so sorry, I know you’re closing. Maple got into a pan of brownies on the counter. A whole pan!', 'sam'),
          say('Rosa', 'We’re not closed for this. Theo, warm up the treatment room.', 'rosa'),
        ],
        fact: { id: 'hours', title: 'Long days', text: 'Most veterinarians work full time, often more than 40 hours a week. Some work nights and weekends, and some respond to emergencies.', source: SRC.bls },
        choice: { prompt: 'Sam is talking fast. What do you do first?', options: [
          { label: 'Ask what she ate, and how much', hint: 'Facts', effects: { skill: 1 }, set: { askedWhat: true }, next: 'askWhat' },
          { label: 'Ask when it happened', hint: 'Time', effects: { skill: 1 }, set: { askedWhen: true }, next: 'askWhen' },
          { label: 'Calm Sam down first, then ask', hint: 'People', effects: { bonds: 1 }, set: { askedCalm: true }, next: 'askCalm' },
        ] },
      },
      askWhat: {
        scene: 'lobbyN', station: 'door',
        say: [
          me('What kind of brownies, and about how many?'),
          say('Sam', 'Dark chocolate. Maybe half the pan? The rest was all over the floor.', 'sam'),
          me('That helps a lot. And when was this?'),
          say('Sam', 'Twenty minutes ago. I drove straight here.', 'sam'),
          me('Then you did exactly the right thing. Let’s take her back.'),
        ],
        next: 'triage',
      },
      askWhen: {
        scene: 'lobbyN', station: 'door',
        say: [
          me('When did she eat them?'),
          say('Sam', 'Twenty minutes ago, maybe less. I drove straight here.', 'sam'),
          me('Good. Sooner is better with chocolate. What kind, and how much?'),
          say('Sam', 'Dark chocolate. About half the pan.', 'sam'),
          me('Thank you. That’s everything I need. Let’s take her back.'),
        ],
        next: 'triage',
      },
      askCalm: {
        scene: 'lobbyN', station: 'door',
        onEnter() {
          beats.askCalm.say[0].text = flag('shelter') ? 'Hey, Maple. I met you last night. You look very happy with yourself. Sam, she’s in good hands. Take a breath.'
            : 'Sam, take a breath. You got her here fast, and that’s the most important part.';
        },
        say: [
          me('...'),
          say('Sam', 'Okay. Okay. Dark chocolate brownies, about half a pan, twenty minutes ago.', 'sam'),
          me('That’s exactly what I needed. Let’s take her back.'),
        ],
        next: 'triage',
      },
      triage: {
        scene: 'treat', station: 'recover', time: '5:58 PM', place: 'Treatment room',
        onEnter() {
          placeMaplePicks();
          const e = meter('energy');
          beats.triage.say[0].text = e >= 7 ? 'You feel clear and steady. Long day, but you slept well.'
            : e >= 4 ? 'You’re tired, but your hands know this work.' : 'You’re running on fumes after a short night. Slow down. Breathe. Your hands will follow.';
        },
        say: [
          nar('...'),
          say('Theo', 'Let’s do this on the mat, she’s a big girl. Chocolate can make a dog’s heart race. Want to listen first?', 'theo'),
        ],
        task: c => {
          const e = meter('energy'), sk = meter('skill');
          const secs = clamp((e >= 7 ? 2.8 : e >= 4 ? 3.6 : 4.4) - sk * 0.1, 2.4, 4.6);
          return c.tasks.hold({
            title: 'Listen to Maple’s heart and lungs', traits: { calm: 0.6, focus: 0.4 },
            intro: `Place the stethoscope on Maple’s chest and hold it steady: first her heart, then her lungs. When you are tired, your hand wanders more, so go slowly. ${SAFE}`,
            prompt: 'Hold the stethoscope steady on the ring.',
            targets: [
              { object: heartBall, radius: 0.11, seconds: secs, label: 'Heart' },
              { object: lungBall, radius: 0.11, seconds: secs, label: 'Lungs' },
            ],
            wander: e >= 7 ? 0.012 : e >= 4 ? 0.03 : 0.055,
          });
        },
        onLeave() { setFlag('triageSmooth', score('triage') >= 0.75); },
        set: { triageSmooth: false },
        next: 'recovery',
      },
      recovery: {
        scene: 'treat', station: 'recover', time: '7:10 PM',
        onEnter() {
          const b = beats.recovery;
          b.say[0].text = flag('triageSmooth') ? 'Fast and calm, Doc. We caught it early, so she brought up the brownies, and her heart rate is already settling.'
            : 'We got there. We caught it early, so she brought up the brownies, and her heart rate is already settling.';
          b.say[2].text = flag('shelter') ? 'Dee from the shelter is going to hear about this. Maple, you’ve been home for a day and a half!'
            : 'We’ll keep her overnight to watch her heart, just to be safe. You can see her first thing in the morning.';
        },
        say: [
          say('Theo', '...', 'theo'),
          say('Sam', 'She’s okay? She’s really okay?', 'sam'),
          me('...'),
          nar('Maple thumps her tail against the mat, sleepy and content.'),
        ],
        fact: { id: 'outlook', title: 'A growing field', text: 'There were about 91,100 veterinarian jobs in 2025. Employment is projected to grow 9 percent from 2025 to 2035, much faster than average, with about 3,100 openings a year.', source: SRC.bls },
        next: 'ending',
      },
      ending: {
        scene: 'homeN', station: 'entry', time: '8:20 PM', place: 'Home',
        onEnter() {
          const b = beats.ending, s = st(); if (!s) return;
          const f = s.flags, m = s.meters;
          const eve = f.trail ? 'Juniper meets you at the door, still proud of her stepping stones.' : f.shelter ? 'Juniper meets you at the door and sniffs you all over: shelter dogs, and a chocolate lab named Maple.'
            : 'Juniper meets you at the door, tail going, ready for another movie.';
          const day = f.triageSmooth ? 'Pepper, Rocket, Miso and Maple: four patients, four happy endings, and steady hands when it counted.'
            : 'Pepper, Rocket, Miso and Maple: four patients, four happy endings. You were tired, and you did it anyway.';
          const rest = m.energy <= 3 ? 'Tonight, sleep comes first.' : m.bonds >= 8 ? 'Theo and Rosa feel more like family every week.' : 'Tomorrow, Biscuit the rabbit and whoever walks in next.';
          b.say[0].text = eve; b.say[1].text = `${day} ${rest}`;
        },
        say: [nar('...'), nar('...')],
        end: true,
      },
    };

    // every beat restages its own scene, so people and animals are always where that beat needs them
    for (const id of Object.keys(beats)) {
      const b = beats[id], prev = b.onEnter;
      b.onEnter = function (c, s) { R.finishTweens(); W.stage(id, b.scene); if (prev) prev.call(this, c, s); };
    }

    const report = {
      title: 'Two days at Cedar Hollow Animal Clinic',
      closing: s => {
        const f = s.flags, m = s.meters;
        const owners = f.graceExplained || f.gracePhoto ? 'You calmed a worried owner with time and care' : 'You reassured a worried owner with a kind word';
        const eve = f.trail ? 'ran the creek with Juniper' : f.shelter ? 'helped a shy shelter dog trust someone for the first time' : 'gave yourself a quiet night';
        const end = f.triageSmooth ? 'and handled a closing-time emergency with steady hands.' : 'and saw a closing-time emergency through, tired but caring.';
        return `${owners}, ${eve}, ${end}${m.energy <= 3 ? ' Get some sleep, Dr. Brooks.' : ''}`;
      },
    };
    return { scenes, start: 'wake', beats, cast, report };
  },
};
