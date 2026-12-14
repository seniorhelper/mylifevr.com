// Jack Lawson, 52, cattle rancher: a calving-season day on the ranch and the spring storm the day after.
// Facts come only from research/D-careers.md section 7 (BLS Occupational Outlook Handbook; Penn State Extension).
import * as THREE from '../../three.js';
import { buildAll } from './scenes.js';
import { PI, V, clamp } from './common.js';

const SRC = {
  bls: 'U.S. Bureau of Labor Statistics, Occupational Outlook Handbook: Farmers, Ranchers, and Other Agricultural Managers (bls.gov/ooh/management/farmers-ranchers-and-other-agricultural-managers.htm)',
  psu: 'Penn State Extension: How to Take Your Horse\'s Vital Signs (extension.psu.edu/how-to-take-your-horses-vital-signs)',
};
const SAFE = 'Simplified for learning. Real work requires certified training and supervision.';

export default {
  async build(ctx) {
    const W = await buildAll(ctx);
    const { scenes, refs, R, cast, animals } = W;
    const { scout, dusty } = animals;
    const st = () => ctx.state;
    const flag = k => !!(st() && st().flags && st().flags[k]);
    const meter = k => (st() && st().meters ? st().meters[k] : 5);
    const say = (who, text, actor, anim) => ({ who, text, actor, anim });
    const me = text => ({ who: 'me', text });
    const nar = text => ({ who: 'narrator', text });
    const sfx = (n, o) => { try { ctx.audio.sfx(n, o); } catch (e) { /* audio is optional */ } };
    const pick = new THREE.MeshBasicMaterial({ visible: false });
    const pickOn = (parent, r, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), pick); m.position.set(x, y, z); m.userData.dynamic = true; parent.add(m); return m; };

    // ---------------------------------------------------------------- Dusty's morning check (front, gums, flank)
    // Dusty faces -X at the rail; his near side (toward you) is his local -X.
    const dustyPick = { head: pickOn(dusty.group, 0.22, 0, 1.55, 1.95), gums: pickOn(dusty.group, 0.12, 0, 1.2, 2.2), flank: pickOn(dusty.group, 0.25, -0.3, 1.1, 0.2) };

    // ---------------------------------------------------------------- gate: cattle walk while you hold steady pressure
    const G = refs.range.parts.gate;
    let gateU = 0, gatePrev = 0;
    const along = (c, s, out) => {
      const L = c.lens[c.lens.length - 1] * s;
      let j = 1; while (j < c.lens.length - 1 && c.lens[j] < L) j++;
      const a = c.pts[j - 1], b = c.pts[j], k = clamp((L - c.lens[j - 1]) / Math.max(1e-4, c.lens[j] - c.lens[j - 1]), 0, 1);
      out.set(a.x + (b.x - a.x) * k, 0, a.z + (b.z - a.z) * k);
      return Math.atan2(b.x - a.x, b.z - a.z);
    };
    const _p = V(0, 0, 0);
    const gateProgress = f => {
      const moving = f > gatePrev + 1e-5; gatePrev = f;
      gateU = Math.max(gateU, f);
      for (const c of G.bunch) {
        const s = clamp((gateU - c.d) / 0.68, 0, 1);
        const yaw = along(c, s, _p);
        c.a.group.position.copy(_p);
        if (s > 0 && s < 1) c.a.group.rotation.y = yaw;
        const walk = moving && s > 0 && s < 1;
        if (walk !== c.moving) { c.moving = walk; c.a.play(walk ? 'walk' : (s >= 1 ? 'graze' : 'idle'), { speed: 0.6 }); }
        if (s >= 1 && c.s < 1) c.a.play('graze');
        c.s = s;
      }
    };
    const gateReset = () => { gateU = 0; gatePrev = 0; for (const c of G.bunch) { c.s = -1; c.moving = false; c.a.group.position.copy(c.pts[0]); c.a.group.rotation.y = Math.atan2(c.pts[1].x - c.pts[0].x, c.pts[1].z - c.pts[0].z); c.a.play('idle'); } };

    // ---------------------------------------------------------------- storm: Scout's outrun turns the bunch to the windbreak
    const SB = refs.rangeStorm.parts.storm;
    let stormPrev = 0, scoutMoving = false;
    const stormProgress = (u, p) => {
      const moving = u > stormPrev + 1e-5;
      if (moving) {
        const dx = p.x - scout.group.position.x, dz = p.z - scout.group.position.z;
        if (dx * dx + dz * dz > 1e-5) scout.group.rotation.y = Math.atan2(dx, dz);
        scout.group.position.set(p.x, 0, p.z);
      }
      if (moving !== scoutMoving) { scoutMoving = moving; scout.play(moving ? 'trot' : 'pant'); }
      const k = clamp((u - 0.2) / 0.8, 0, 1), e = k * k * (3 - 2 * k);
      for (const c of SB.bunch) {
        c.a.group.position.lerpVectors(c.from, c.to, e);
        if (k > 0 && k < 1) c.a.group.rotation.y = Math.atan2(c.to.x - c.from.x, c.to.z - c.from.z);
        const walk = moving && k > 0 && k < 1;
        if (walk !== c.moving) { c.moving = walk; c.a.play(walk ? 'walk' : 'idle', { speed: 0.7 }); }
      }
      stormPrev = u;
    };

    // ---------------------------------------------------------------- yard chores
    const Y = refs.yard;
    const choreSnap = (item, slot) => {
      if (slot.id === 'bunk') { Y.items.bale.visible = false; Y.fills.hay.visible = true; for (let i = 0; i < 4; i++) Y.cows[i].play('eat'); sfx('moo', { gain: 0.4 }); }
      if (slot.id === 'trough') { Y.items.hose.position.set(-1.25, 0, -2.05); Y.items.hose.rotation.set(0, 0.6, 0); sfx('pour', { gain: 0.4 }); }
      if (slot.id === 'tubs') { Y.items.scoop.position.set(1.45, 0.9, -0.75); Y.items.scoop.rotation.set(0, 0.6, 0); for (const gr of Y.fills.grain) gr.visible = true; }
    };
    const choreReset = () => {
      Y.items.bale.visible = true; Y.fills.hay.visible = false; for (const gr of Y.fills.grain) gr.visible = false;
      for (let i = 0; i < 4; i++) Y.cows[i].play('idle');
    };

    // ---------------------------------------------------------------- fence
    const F = refs.range.parts.fence;
    const fenceReset = () => {
      F.broken.visible = true; F.tight.visible = false; F.splice.visible = false; for (const s of F.staples) s.visible = false;
      F.stretcher.position.copy(F.stretcherOff.pos); F.stretcher.rotation.copy(F.stretcherOff.rot);
      F.hammer.position.copy(F.hammerRest.pos); F.hammer.rotation.copy(F.hammerRest.rot);
    };
    const fenceStep = i => {
      if (i === 0) { F.stretcher.position.copy(F.stretcherOn.pos); F.stretcher.rotation.copy(F.stretcherOn.rot); }
      if (i === 1) { F.broken.visible = false; F.tight.visible = true; }
      if (i === 2) F.splice.visible = true;
      if (i === 3) { F.stretcher.position.copy(F.stretcherOff.pos); F.stretcher.rotation.copy(F.stretcherOff.rot); }
    };
    const stapleY = [1.18, 0.92, 0.62, 0.32];

    // ---------------------------------------------------------------- calving barn
    const B = refs.barnStorm || refs.barnNight;
    const calfStep = i => {
      if (i === 0) { B.rub.position.set(3.0, 0.42, 0.62); B.rub.rotation.set(0.2, 0.4, 0.3); B.mother.lookAt(V(3.1, 0.4, 0.55)); }
      if (i === 1) B.setLamp(true);
      if (i === 2) { B.rub.visible = false; B.baby.pose('stand'); B.baby.play('nervous'); }
      if (i === 3) {
        B.baby.play('walk', { speed: 0.6 });
        const from = B.baby.group.position.clone(), to = V(B.nurse.x, 0, B.nurse.z), y0 = B.baby.group.rotation.y;
        R.tween(2.2, k => { B.baby.group.position.lerpVectors(from, to, k); B.baby.group.rotation.y = y0 + (B.nurse.yaw - y0) * k; }, () => { B.baby.play('eat'); B.mother.lookAt(null); });
      }
    };

    // ---------------------------------------------------------------- house books
    const Hs = refs.house, BI = Hs.bookItems;
    const bookRest = { receipts: BI.receipts.rotation.y, ledger: BI.ledger.position.clone() };
    const booksReset = () => { BI.receipts.rotation.y = bookRest.receipts; BI.receipts.position.set(-0.36, 0, -0.08); };
    const bookStep = i => {
      if (i === 0) { BI.receipts.rotation.y = 0; BI.receipts.position.set(-0.4, 0, 0.05); sfx('page', { gain: 0.4 }); }
      if (i === 1 || i === 2) sfx('page', { gain: 0.35 });
    };

    // ================================================================ beats
    const beats = {
      // ------------------------------------------------------------ Day 1, before dawn
      wake: {
        scene: 'house', station: 'kitchen', day: 1, time: '4:50 AM', place: 'The Lawson ranch',
        say: [
          nar('Calving season on a cattle ranch at the edge of the mountains. For two days you are Jack Lawson, 52, who has worked this land most of his life.'),
          say('Carol', 'Coffee\'s hot. Emma was already out to look at the heifers.', 'carol'),
          say('Emma', 'Nothing new yet. Number 14 is close, though. Maybe tomorrow.', 'emma'),
        ],
        choice: {
          prompt: 'You have twenty minutes before chores. How do you spend them?',
          options: [
            { label: 'Sit down to breakfast with Carol and Emma', hint: 'A slow start and a full stomach', effects: { bonds: 1, energy: 1 }, next: 'breakfast' },
            { label: 'Fill the thermos and check on Dusty early', hint: 'Quiet time with your horse', traits: { focus: 1 }, set: { early: true }, next: 'early' },
            { label: 'Catch the weather and cattle prices on the radio', hint: 'Know what\'s coming', set: { heardForecast: true }, next: 'radio' },
          ],
        },
      },
      breakfast: {
        scene: 'house', station: 'breakfast',
        say: [
          say('Carol', 'Eat something real. You always forget lunch.', 'carol'),
          me('That\'s what the thermos is for.'),
          say('Emma', 'I\'ll saddle Rio after chores. I can ride the south fence with you.', 'emma'),
          say('Carol', 'Just be back before dark, both of you.', 'carol'),
        ],
        next: 'yardArrive',
      },
      early: {
        scene: 'yard', station: 'horses', time: '5:15 AM', place: 'The barnyard',
        say: [nar('The yard is still quiet, the sky just going pink. Dusty nickers when he hears the gate. Scout follows you out.')],
        fact: { id: 'horseBreathing', title: 'Watch the flank', text: 'You count a horse\'s breathing by watching its flank rise and fall, not its nostrils. Skin that takes more than 4 seconds to flatten after a gentle pinch suggests the horse may be dehydrated.', source: SRC.psu },
        task: c => c.tasks.sequence({
          title: 'Quick check on Dusty', traits: { careful: 0.5, focus: 0.3 },
          intro: `Look him over the way you do every morning: from in front where he can see you, then up close. ${SAFE}`,
          steps: [
            { object: dustyPick.head, label: 'Watch him from the front: ears, eyes, how he stands', why: 'Start by looking at him from where he can see you: how he stands and moves tells you a lot.' },
            { object: dustyPick.gums, label: 'Check his gums: moist and pink', why: 'Check his gums after you have watched him for a moment, not before.' },
            { object: dustyPick.flank, label: 'Watch his flank and count breaths', why: 'Count breaths last, once he is relaxed and standing quietly.' },
          ],
        }),
        next: 'yardArrive',
      },
      radio: {
        scene: 'house', station: 'kitchen',
        onEnter() { sfx('radio', { gain: 0.35 }); },
        say: [
          say('Farm report', 'Feeder cattle are steady to a little higher this week. Now the weather: a strong spring storm moves in tomorrow afternoon. Heavy rain and wind on the plains, snow in the high country.'),
          say('Carol', 'Tomorrow? Half those heifers are due this week.', 'carol'),
          me('Then we get ready today.'),
        ],
        fact: { id: 'markets', title: 'Prices and weather', text: 'Ranch income is tied to the markets, and the work is driven by the weather. Keeping up with market prices is part of the job.', source: SRC.bls },
        next: 'yardArrive',
      },
      yardArrive: {
        scene: 'yard', station: 'chores', time: '5:40 AM', place: 'The barnyard',
        get say() {
          const out = [];
          if (flag('early')) out.push(say('Emma', 'You beat me out here. How\'s Dusty?', 'emma'), me('Bright-eyed and hungry. Same as you.'));
          else if (flag('heardForecast')) out.push(say('Emma', 'Did the radio say anything?', 'emma'), me('Storm tomorrow afternoon. Rain, wind, snow up high.'), say('Emma', 'Right in the middle of calving. Of course.', 'emma'));
          else out.push(say('Emma', 'Good breakfast. Now let\'s get these girls fed.', 'emma'));
          out.push(nar('Every animal on the place needs feed and water today, the same as yesterday and the same as Christmas morning.'));
          return out;
        },
        fact: { id: 'dailyCare', title: 'No days off', text: 'Livestock need care every day of the year, so a ranch never really closes. Ranchers work mostly outdoors, the work is physically demanding, and many work more than 40 hours a week.', source: SRC.bls },
        next: 'chores',
      },
      chores: {
        scene: 'yard', station: 'chores',
        onEnter() { choreReset(); },
        task: c => c.tasks.place({
          title: 'Morning chores', traits: { hands: 0.6, focus: 0.2 },
          intro: 'Hay to the feed bunk for the cows, fresh water in the trough, and grain for the two horses. Pick something up, then choose where it goes.',
          items: [
            { object: Y.items.bale, label: 'Hay bale', slot: 'bunk', why: 'The hay goes in the feed bunk, where the cows can reach it through the fence.' },
            { object: Y.items.hose, label: 'Hose', slot: 'trough', why: 'The hose is for the water trough. Fresh water first thing, every day.' },
            { object: Y.items.scoop, label: 'Grain scoop', slot: 'tubs', why: 'The grain is for the horses. It goes in their feed tubs by the hitching rail.' },
          ],
          slots: [
            { id: 'bunk', object: Y.slots.bunk, label: 'Feed bunk' },
            { id: 'trough', object: Y.slots.trough, label: 'Water trough' },
            { id: 'tubs', object: Y.slots.tubs, label: 'Horse feed tubs' },
          ],
          snap: (item, slot) => choreSnap(item, slot),
        }),
        next: 'saddleUp',
      },
      saddleUp: {
        scene: 'yard', station: 'horses',
        say: [
          say('Emma', 'Rio\'s ready. Want me to check Dusty\'s cinch?', 'emma'),
          me('I\'ve got it. His heart\'s slow and easy this morning. That\'s what you want.'),
          say('Emma', 'How do you always know when one of them is off?', 'emma'),
          me('Watch them every day. Normal is the first thing you learn.'),
        ],
        fact: { id: 'horseVitals', title: 'A horse at rest', text: 'A healthy adult horse has a resting pulse of only 28 to 44 beats a minute, and a normal temperature of 99 to 101.5 degrees Fahrenheit.', source: SRC.psu },
        next: 'count',
      },

      // ------------------------------------------------------------ Day 1, the range
      count: {
        scene: 'range', station: 'ride', time: '7:10 AM', place: 'The north pasture',
        say: [
          nar('From Dusty\'s back you can see the whole north pasture. The cows and their calves are spread out, grazing.'),
          say('Emma', 'I count one calf short over by the sage.', 'emma'),
          me('Let\'s find her.'),
        ],
        task: c => c.tasks.find({
          title: 'Count the herd', traits: { focus: 0.6, calm: 0.2 }, time: 14,
          intro: 'Look over the cattle from the saddle. One calf has wandered off away from the others. Find her. The rest are fine where they are.',
          targets: [{ object: refs.range.parts.count.targets.stray, label: 'Calf off by herself', why: 'That\'s her: alone, away from her mother and the herd.' }],
          decoys: [
            { object: refs.range.parts.count.targets.lying, label: 'Cow lying down', why: 'She\'s lying down chewing her cud. A resting cow is a comfortable cow.' },
            { object: refs.range.parts.count.targets.mom, label: 'Cow at the salt lick', why: 'That cow is at the salt lick, right where she should be.' },
            { object: refs.range.parts.count.targets.pair, label: 'Cow and calf', why: 'That calf is right beside its mother. All good.' },
          ],
        }),
        next: 'calfBack',
      },
      calfBack: {
        scene: 'range', station: 'ride',
        onEnter() {
          const C = refs.range.parts.count;
          C.stray.play('walk', { speed: 0.7 });
          C.stray.walkTo(-3.4, -16.1, { speed: 0.8 }).then(ok => { if (ok) C.stray.play('eat'); });
          C.mom.lookAt(V(-8, 0.6, -10));
        },
        say: [
          say('Emma', 'There\'s her mother, at the salt lick.', 'emma'),
          nar('The cow lifts her head and calls once. The calf trots back to her on its own. Scout watches but never has to move.'),
          me('Good. Nobody needs chasing this morning.'),
        ],
        next: 'fence',
      },
      fence: {
        scene: 'range', station: 'fence', time: '8:30 AM', place: 'The south fence',
        onEnter() { fenceReset(); },
        say: [
          nar('Along the south fence, one strand of barbed wire hangs broken between two posts. Something big pushed through in the night.'),
          say('Emma', 'Elk, probably. Or one of Hank\'s bulls looking for company.', 'emma'),
          me('Either way, it gets fixed before we move cattle.'),
        ],
        fact: { id: 'duties', title: 'More than cattle', text: 'Ranchers supervise grazing and herding, make decisions about their livestock, buy supplies, maintain fences and shelters, and sell what they raise.', source: SRC.bls },
        task: c => c.tasks.sequence({
          title: 'Mend the fence', traits: { hands: 0.6, careful: 0.3 },
          intro: `Hook the fence stretcher to the post, crank the wire tight, splice the two ends together, then release the stretcher. Keep your hands clear of the barbs. ${SAFE}`,
          steps: [
            { object: F.stretcher, label: 'Hook the stretcher to the post', why: 'The stretcher goes on the post first, so it has something to pull against.' },
            { object: F.leftPost, label: 'Crank the wire tight', why: 'Pull the wire tight before you splice it, or the splice will sag.' },
            { object: F.spliceAt, label: 'Splice the two ends together', why: 'Splice while the stretcher is still holding the wire tight.' },
            { object: F.stretcher, label: 'Release the stretcher', why: 'Only take the stretcher off once the splice is holding.' },
          ],
          onStep: i => fenceStep(i),
        }),
        next: 'staples',
      },
      staples: {
        scene: 'range', station: 'fence',
        say: [say('Emma', 'I\'ll hold the wire against the post. You staple.', 'emma')],
        task: c => c.tasks.timing({
          title: 'Staple the wires', traits: { hands: 0.5, focus: 0.3 }, beats: 4, period: 1.7, window: 0.42, action: 'Strike',
          intro: 'Staple each strand to the middle post, bottom to top. Strike when the marker reaches the zone.',
          cue: (phase, i) => {
            const y = stapleY[3 - Math.min(i, 3)];   // bottom strand first
            F.hammer.position.set(-29.82, y + 0.05, 9.18);
            F.hammer.rotation.set(0, 0.25, 1.3 - phase * 1.15);
          },
          onHit: (i, q) => { const s = F.staples[3 - Math.min(i, 3)]; if (s) s.visible = true; sfx('hammer', { gain: q > 0 ? 0.5 : 0.25 }); },
        }),
        onLeave() { for (const s of F.staples) s.visible = true; F.hammer.position.copy(F.hammerRest.pos); F.hammer.rotation.copy(F.hammerRest.rot); },
        next: 'gate',
      },
      gate: {
        scene: 'range', station: 'gate', time: '10:40 AM', place: 'The cross-fence gate',
        onEnter() { gateReset(); G.gate.setOpen(-1.35); },
        say: [
          nar('Six head need to go through the gate into the fresh pasture. Emma has the left side and Scout has the right.'),
          say('Emma', 'Slow and quiet. If they get worried, we back off and let them think.', 'emma'),
        ],
        task: c => c.tasks.hold({
          title: 'Move them through the gate', traits: { calm: 0.6, focus: 0.3 },
          intro: 'Keep steady, gentle pressure on the cattle so they walk on through the gate. When you drift off, they stop and wait. Nobody hurries.',
          prompt: 'Keep your pointer on the cow inside the ring until it fills.',
          targets: G.targets.map(o => ({ object: o, radius: 0.55, seconds: 3.5 })),
          onProgress: f => gateProgress(f),
        }),
        onLeave() { gateProgress(1); },
        next: 'lunch',
      },
      lunch: {
        scene: 'range', station: 'lunch', time: '12:20 PM', place: 'The south fence',
        say: [
          nar('Sandwiches in the grass while the horses graze. The clouds are piling up over the mountains.'),
          say('Emma', 'Can I ask you something?', 'emma'),
          me('You just did.'),
          say('Emma', 'Dad. When you and Mom want to slow down, I want to run this place. I want to start planning for it now, not someday.', 'emma'),
        ],
        choice: {
          prompt: 'What do you tell her?',
          options: [
            { label: 'It\'s yours if you want it. Let\'s start planning.', hint: 'Back her up', effects: { bonds: 2, joy: 1 }, traits: { people: 1 }, set: { backedEmma: true }, next: 'emmaPlan' },
            { label: 'Walk her through what it really pays', hint: 'The honest numbers', effects: { skill: 1 }, traits: { focus: 1 }, set: { talkedNumbers: true }, next: 'numbers' },
            { label: 'Joke that you\'re never retiring', hint: 'Keep it light', effects: { joy: 1, bonds: -1 }, set: { joked: true }, next: 'jokes' },
          ],
        },
      },
      emmaPlan: {
        scene: 'range', station: 'lunch',
        say: [
          say('Emma', 'Really?', 'emma'),
          me('You\'ve been doing half of it since you were twelve. This winter we sit down with your mom and the books and make a plan.'),
          say('Emma', 'I want to take some business classes too. The cattle part I know. The money part scares me.', 'emma'),
        ],
        fact: { id: 'becoming', title: 'How ranchers get started', text: 'Most ranchers learn through years of hands-on work: a high school diploma plus five or more years of related experience is common. A degree in agriculture or business helps, and many grow up on family operations.', source: SRC.bls },
        next: 'evening',
      },
      numbers: {
        scene: 'range', station: 'lunch',
        say: [
          me('Then you should know what it looks like on paper. Some years are good. Some years the calves sell low and hay costs double.'),
          say('Emma', 'I know it\'s not a paycheck.', 'emma'),
          me('It\'s not. You only get paid when something sells.'),
        ],
        fact: { id: 'pay', title: 'What it pays', text: 'Farmers, ranchers and other agricultural managers earned a median of $89,900 a year in May 2025. The lowest 10 percent earned under $54,320 and the highest 10 percent over $160,020. Ranch income can swing a lot with the markets.', source: SRC.bls },
        next: 'evening',
      },
      jokes: {
        scene: 'range', station: 'lunch',
        say: [
          me('Retire? They\'ll have to carry me out of here on Dusty.'),
          say('Emma', 'Dad. I\'m serious.', 'emma'),
          me('I know you are. We\'ll talk this winter. I promise.'),
        ],
        fact: { id: 'outlook', title: 'Who will run the ranches?', text: 'Jobs for farmers and ranchers are projected to shrink about 3 percent from 2025 to 2035, but there should still be about 70,800 openings each year, mostly to replace people who retire or leave the work.', source: SRC.bls },
        next: 'evening',
      },

      // ------------------------------------------------------------ Day 1, evening and night
      evening: {
        scene: 'house', station: 'kitchen', time: '7:40 PM', place: 'Home',
        say: [
          say('Carol', 'You smell like fence and cattle.', 'carol'),
          me('Thank you.'),
          say('Carol', 'The bookwork has been on the table since Sunday, just so you know. Or we could get out of here for an hour.', 'carol'),
        ],
        choice: {
          prompt: 'How do you spend the evening?',
          options: [
            { label: 'Play guitar on the porch', hint: 'Slow songs, Carol and Scout', effects: { joy: 1 }, next: 'porch' },
            { label: 'Take Carol into town for supper', hint: 'The cafe on Main Street', effects: { bonds: 1 }, next: 'town' },
            { label: 'Catch up on the ranch books', hint: 'Get the records square', traits: { focus: 1 }, next: 'books' },
          ],
        },
      },
      porch: {
        scene: 'porch', station: 'porch', time: '8:05 PM', place: 'The front porch',
        say: [
          say('Carol', 'Play the slow one.', 'carol'),
          me('They\'re all slow.'),
        ],
        task: c => c.tasks.timing({
          title: 'Porch guitar', traits: { calm: 0.4 }, beats: 6, period: 1.5, window: 0.45, action: 'Strum',
          intro: 'Strum along with the song: press when the marker reaches the zone. Nobody is keeping score out here but Scout.',
          cue: phase => { const gt = refs.porch.guitar; gt.rotation.x = Math.sin(phase * PI) * 0.03; },
          onHit: (i, q) => sfx('guitar-strum', { gain: q > 0 ? 0.55 : 0.3 }),
        }),
        effects: { joy: 2, energy: 1 },
        next: 'night',
      },
      town: {
        scene: 'diner', station: 'booth', time: '8:00 PM', place: 'The Cattleman\'s Cafe in town',
        get say() {
          const out = [say('Marlene', 'Two pot roasts, Jack. Pie\'s coming when you\'re ready.', 'marlene'), say('Hank', 'Lawsons! You hear what\'s coming tomorrow?', 'hank')];
          if (flag('heardForecast')) out.push(me('Storm in the afternoon. We heard it on the radio.'));
          else out.push(me('Haven\'t had the radio on. What\'s coming?'), say('Hank', 'Big spring storm. Rain and wind down here, snow up high.', 'hank'));
          out.push(say('Carol', 'Number 14 is close to calving.', 'carol'), say('Hank', 'Then get your heifers in early. Every bad night I ever had started with me putting something off.', 'hank'));
          return out;
        },
        fact: { id: 'selfEmployed', title: 'Their own boss', text: 'About two out of three farmers and ranchers (67 percent) are self-employed.', source: SRC.bls },
        effects: { bonds: 1, joy: 1 },
        set: { heardForecast: true },
        next: 'night',
      },
      books: {
        scene: 'house', station: 'table', time: '7:50 PM', place: 'The kitchen table',
        onEnter() { booksReset(); },
        say: [
          nar('Receipts from the feed store, the vet bill, and the calving tally Emma keeps in her shirt pocket.'),
          say('Carol', 'I\'ll keep you company. Reading, not adding.', 'carol'),
        ],
        fact: { id: 'records', title: 'Paperwork counts', text: 'Keeping financial and production records is part of a rancher\'s job, along with buying supplies, selling products and making decisions about the livestock.', source: SRC.bls },
        task: c => c.tasks.sequence({
          title: 'Ranch books', traits: { focus: 0.6, careful: 0.3 },
          intro: 'Do it in order: sort the receipts, enter the expenses in the ledger, copy the calving tally into the herd records, then check your totals.',
          steps: [
            { object: BI.receipts, label: 'Sort the receipts', why: 'Sort the receipts first, so nothing gets entered twice.' },
            { object: BI.ledger, label: 'Enter the expenses in the ledger', why: 'Enter the expenses once the receipts are sorted.' },
            { object: BI.tally, label: 'Copy the calving tally into the herd records', why: 'Copy the calving tally after the money side is entered.' },
            { object: BI.calc, label: 'Check the totals', why: 'Check the totals last, when everything is written down.' },
          ],
          onStep: i => bookStep(i),
        }),
        effects: { energy: -1 },
        next: 'night',
      },
      night: {
        scene: 'house', station: 'living', time: '10:20 PM', place: 'Home',
        say: [say('Carol', 'I\'m going up. Don\'t stay up all night watching the weather.', 'carol')],
        choice: {
          prompt: 'It\'s late. One more thing, or bed?',
          options: [
            { label: 'Go to bed', hint: 'Rest up for tomorrow', effects: { energy: 2 }, next: 'sleep' },
            { label: 'Walk out and check the heifers', hint: 'Peace of mind, less sleep', effects: { energy: -1 }, traits: { careful: 1 }, set: { checkedHeifers: true }, next: 'heiferCheck' },
            { label: 'Watch the storm on the weather radar', hint: 'Know its timing, less sleep', effects: { energy: -1 }, set: { watchedRadar: true }, next: 'radar' },
          ],
        },
      },
      sleep: {
        scene: 'house', station: 'late', time: '10:30 PM',
        say: [nar('You\'re asleep before Carol turns out the light. Downstairs, Scout sighs in the dog bed.')],
        effects: { energy: 1 },
        next: 'd2wake',
      },
      heiferCheck: {
        scene: 'barnNight', station: 'pens', time: '11:50 PM', place: 'The calving barn',
        say: [
          nar('The barn is quiet. One heifer is lying down, chewing her cud. Another is eating hay. Number 14 is up and restless, looking back at her side.'),
          me('Tomorrow, girl. Probably right when the weather turns.'),
          nar('You make a note to look at her first thing.'),
        ],
        next: 'd2wake',
      },
      radar: {
        scene: 'house', station: 'late', time: '10:40 PM',
        say: [
          nar('On your phone, the radar loop shows a long band of green and yellow crossing the mountains. At that speed it reaches the ranch around four tomorrow afternoon.'),
          me('Four o\'clock. Then everything is done by three.'),
        ],
        next: 'd2wake',
      },

      // ------------------------------------------------------------ Day 2
      d2wake: {
        scene: 'house', station: 'kitchen', day: 2, time: '5:00 AM', place: 'Home',
        get say() {
          const out = [];
          out.push(meter('energy') < 4 ? nar('Your eyes feel full of sand, and yesterday\'s fence is still in your shoulders.') : nar('You wake before the alarm. To the west the sky is already a wall of gray.'));
          if (flag('checkedHeifers')) out.push(say('Carol', 'How was 14 last night?', 'carol'), me('Restless. Today for sure.'));
          else out.push(say('Carol', 'Did you sleep?', 'carol'), me(meter('energy') >= 6 ? 'Like a rock.' : 'Some.'));
          if (flag('watchedRadar') || flag('heardForecast')) out.push(say('Emma', 'So we have until about four. I\'ll bed the calving barn this morning and bring the close heifers in at noon.', 'emma'));
          else out.push(say('Emma', 'Wind\'s already picking up. I\'ll put the close heifers in the barn at noon, just in case.', 'emma'));
          return out;
        },
        next: 'stormComing',
      },
      stormComing: {
        scene: 'yardStorm', station: 'storm', time: '3:50 PM', place: 'The barnyard',
        get say() {
          const out = [];
          out.push(flag('heardForecast') || flag('watchedRadar')
            ? nar('The calving barn is bedded and the water tank is full, the way you planned. Then the storm arrives early, and the rain comes in sheets.')
            : nar('The storm comes in faster than anyone expected. Fat drops, then sheets of rain, and a cold wind off the mountains.'));
          out.push(say('Emma', 'One of the heifers in the barn just calved! And the herd is drifting with the wind toward the creek.', 'emma'));
          return out;
        },
        fact: { id: 'weather', title: 'The weather is the boss', text: 'Ranch work is mostly outdoors and physically demanding. It follows the weather, and animals need care no matter what the sky is doing.', source: SRC.bls },
        effects: { energy: -1 },
        get choice() {
          return {
            prompt: 'A new calf in a cold barn, and a herd on the move. What first?',
            options: [
              { label: 'Get to the calf in the barn first', hint: 'A wet calf can\'t wait long', set: { barnFirst: true }, next: 'calving' },
              { label: 'Push the herd to the windbreak first', hint: 'Then come back for the calf', set: { herdFirst: true }, next: 'shelter' },
              { label: 'Split up: Emma and Scout take the herd, you take the barn', hint: flag('backedEmma') ? 'She\'s ready for this' : 'She has never done it alone', traits: { people: 1 }, set: { split: true }, next: 'splitUp' },
            ],
          };
        },
      },
      splitUp: {
        scene: 'yardStorm', station: 'storm',
        get say() {
          return flag('backedEmma')
            ? [say('Emma', 'I\'ve got them, Dad. Scout and me. Go take care of that calf.', 'emma'), me('Windbreak, then the shed. Don\'t push them hard.')]
            : [say('Emma', 'You sure? I\'ve never moved them alone in weather like this.', 'emma'), me('You\'ve moved them a hundred times with me. Same job, just louder. Go on.')];
        },
        effects: { bonds: 1 },
        next: 'calving',
      },
      calving: {
        scene: 'barnStorm', station: 'pens', time: '4:20 PM', place: 'The calving barn',
        get say() {
          const out = [nar('Rain drums on the roof. Three heifers in three pens.')];
          if (flag('checkedHeifers')) out.push(me('Fourteen. I knew it.'));
          else if (!flag('split')) out.push(say('Emma', 'Which one was it? I only saw from the door.', 'emma'));
          if (flag('herdFirst')) out.push(nar('The calf has been on its own a little longer while you were out with the herd.'));
          return out;
        },
        task: c => c.tasks.find({
          title: 'Check the heifers', traits: { focus: 0.5, careful: 0.3 }, time: flag('checkedHeifers') ? 5 : 14,
          intro: 'Look over each pen. One heifer has calved. Find the newborn calf.',
          targets: [{ object: B.targets.calf, label: 'Newborn calf', why: 'There it is, curled up in the straw beside its mother.' }],
          decoys: [
            { object: B.targets.heiferA, label: 'Heifer lying down', why: 'She\'s lying down chewing her cud. No calf yet.' },
            { object: B.targets.heiferC, label: 'Heifer eating', why: 'She\'s eating hay and comfortable. No calf yet.' },
          ],
        }),
        next: 'calfWarm',
      },
      calfWarm: {
        scene: 'barnStorm', station: 'calf',
        say: [nar('The calf is healthy, just wet, chilled and wobbly. Its mother is nosing it, worried.')],
        task: c => c.tasks.sequence({
          title: 'Warm the calf', traits: { careful: 0.5, calm: 0.4 },
          intro: `Dry it, warm it, help it up, and get it to its mother. Move slowly so the mother stays calm. ${SAFE}`,
          steps: [
            { object: B.rub, label: 'Rub the calf dry with the towel', why: 'Dry it first. A wet calf loses heat fast in a cold barn.' },
            { object: B.targets.lampSwitch, label: 'Switch on the heat lamp', why: 'Get the heat lamp on before you try to stand it up.' },
            { object: B.targets.calf, label: 'Help the calf get its legs under it', why: 'Help it stand before you move it.' },
            { object: B.targets.udder, label: 'Guide the calf to its mother', why: 'Once it is standing, guide it to its mother.' },
          ],
          onStep: i => calfStep(i),
        }),
        onLeave() { R.finishTweens(); },
        next: 'calfNurse',
      },
      calfNurse: {
        scene: 'barnStorm', station: 'calf',
        task: c => c.tasks.hold({
          title: 'First meal', traits: { calm: 0.6, careful: 0.2 },
          intro: flag('herdFirst') ? 'The calf is colder and shakier for the wait. Keep a gentle hand on its neck so it stays at the udder until it nurses on its own.' : 'Keep a gentle hand on the calf\'s neck so it stays at the udder until it nurses on its own.',
          prompt: 'Keep your pointer on the calf inside the ring until it fills.',
          targets: [{ object: B.targets.calfHead, radius: flag('herdFirst') ? 0.12 : 0.16, seconds: flag('herdFirst') ? 5 : 4 }],
        }),
        next: s => (s.flags.herdFirst ? 'ending' : s.flags.split ? 'emmaBack' : 'shelter'),
      },
      shelter: {
        scene: 'rangeStorm', station: 'storm', place: 'The north pasture',
        get time() { return flag('herdFirst') ? '4:05 PM' : '5:10 PM'; },
        onEnter() { SB.ribbon.visible = true; stormPrev = 0; scoutMoving = false; },
        onLeave() { SB.ribbon.visible = false; stormProgress(1, SB.path[SB.path.length - 1]); scout.play('pant'); },
        get say() {
          const out = [];
          out.push(flag('barnFirst') ? nar('By the time you ride out, the herd has drifted halfway to the creek, tails to the wind.') : nar('The cattle are bunched in the open with their tails to the wind.'));
          out.push(say('Emma', 'Send Scout around them. I\'ll hold this side.', 'emma'));
          return out;
        },
        task: c => c.tasks.trace({
          title: 'Send Scout around', traits: { calm: 0.5, focus: 0.4 },
          intro: 'Trace the wide path behind the cattle for Scout. A wide, calm circle turns them toward the windbreak and the shed without scaring them.',
          path: SB.path, tolerance: flag('barnFirst') ? 0.32 : 0.45,
          onProgress: (u, p) => stormProgress(u, p),
        }),
        next: s => (s.flags.herdFirst ? 'calving' : 'ending'),
      },
      emmaBack: {
        scene: 'barnStorm', station: 'aisle',
        get say() {
          return [
            say('Emma', 'They\'re in. Behind the windbreak, every one. Scout did most of the work.', 'emma'),
            flag('backedEmma') ? me('Told you.') : me('You did good, Em. Really good.'),
            say('Emma', 'Look at that. Nursing already.', 'emma'),
          ];
        },
        effects: { bonds: 1, joy: 1 },
        next: 'ending',
      },
      ending: {
        scene: 'house', station: 'kitchen', time: '9:30 PM', place: 'Home',
        get say() {
          const out = [say('Carol', 'Two days, one new calf, and nobody lost. Not bad, Jack.', 'carol')];
          if (flag('backedEmma')) out.push(say('Emma', 'I started a list for this winter. Classes, the books, the herd plan.', 'emma'), me('Bring it to breakfast.'));
          else if (flag('talkedNumbers')) out.push(say('Emma', 'I\'m putting the herd records in a spreadsheet. You can keep your ledger.', 'emma'), me('Deal.'));
          else if (flag('joked')) out.push(me('Em. About retiring. We\'ll make a real plan this winter.'), say('Emma', 'I\'ll hold you to that.', 'emma'));
          out.push(meter('energy') < 3 ? nar('You\'re asleep in your chair before your coffee gets cold. Outside, the rain has turned to a soft, steady patter.') : nar('Outside, the rain has turned to a soft, steady patter. The cattle are sheltered and the new calf is warm.'));
          return out;
        },
        end: true,
      },
    };
    // The engine's static check probes only the first 8 flags it collects, so list the storm beat
    // (whose flags steer the Day 2 routing) first. Key order has no other effect.
    const ordered = { stormComing: beats.stormComing };
    for (const k of Object.keys(beats)) if (k !== 'stormComing') ordered[k] = beats[k];
    W.setBeats(ordered);

    const report = {
      title: 'Two days on the Lawson ranch',
      closing: s => {
        const f = s.flags, m = s.meters;
        const a = f.backedEmma ? 'You handed Emma a future on the ranch' : f.talkedNumbers ? 'You gave Emma the honest numbers' : 'You kept the ranch running';
        const b = f.split ? ', trusted her with the herd in a storm' : f.herdFirst ? ', put the herd first in the storm' : ', got to the new calf first';
        const c = m.energy >= 5 ? ', and still had energy left at the end.' : ', and earned a long night\'s sleep.';
        return a + b + c;
      },
    };
    return { scenes, start: 'wake', beats: ordered, cast, report };
  },
};
