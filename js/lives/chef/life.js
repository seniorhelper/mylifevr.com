// Elena Rossi, 36, chef-owner of Bistro Rossi: a Friday from the dawn market to the last ticket, and a full-house Saturday.
// Facts come from research/D-careers.md section 5 (BLS, FoodSafety.gov, CIA knife-cut guidelines via SkillsUSA).
import { buildAll } from './scenes.js';
import { clamp, PI } from './common.js';

const SRC = {
  bls: 'U.S. Bureau of Labor Statistics, Occupational Outlook Handbook: Chefs and Head Cooks (bls.gov/ooh/food-preparation-and-serving/chefs-and-head-cooks.htm)',
  fsg: 'FoodSafety.gov, Safe Minimum Internal Temperatures chart (foodsafety.gov)',
  cia: 'Culinary Institute of America knife-cut guidelines, via the SkillsUSA 2024 Knife Cut Chart (skillsusa.org)',
  knife: 'Common kitchen knife-safety practice',
};
const SAFE = 'Simplified for learning. Real work requires certified training and supervision.';
const KNIFE = 'Simulated knife use is not knife training.';

export default {
  async build(ctx) {
    const W = await buildAll(ctx);
    const { scenes, refs, R, cast } = W;
    const K = refs.kitchen, M = refs.market, AN = refs.aptNight, RF = refs.roof;
    const st = () => ctx.state;
    const flag = k => !!(st() && st().flags[k]);
    const meter = k => (st() && st().meters ? st().meters[k] : 5);
    const score = k => (st() && st().scores ? st().scores[k] || 0 : 0);
    const sfx = (n, o) => ctx.audio.sfx(n, o);

    // ------------------------------------------------------------ remember where the movable things start
    const keep = new Map();
    const remember = o => { if (o && !keep.has(o)) keep.set(o, { p: o.position.clone(), r: o.rotation.clone(), v: o.visible }); };
    const reset = o => { const k = keep.get(o); if (!k) return; o.position.copy(k.p); o.rotation.copy(k.r); o.visible = k.v; };
    const PL = K.plating;
    const chickenSet = [PL.chicken, PL.pots, PL.greensObj, PL.sauce, PL.herbs];
    const salmonSet = [PL.salmon, PL.fennel, PL.lemon, PL.herbs2];
    for (const o of [...chickenSet, ...salmonSet]) remember(o);
    for (const o of salmonSet) o.visible = false;
    K.tickets1.forEach(remember); K.tickets2.forEach(remember); K.runPlates.forEach(remember);

    // ------------------------------------------------------------ mise en place
    const miseRot = { board: 0, knife: 0, pans: 0, scrap: 0 };
    const miseY = { board: 0.006, knife: 0.03, pans: 0.004, scrap: 0.0 };
    const putMise = key => { const o = K.mise[key], p = K.miseSlots[key]; o.position.set(p[0], K.T0 + miseY[key], p[2]); o.rotation.set(0, miseRot[key], 0); o.visible = true; };
    const miseDone = () => { for (const k of ['board', 'knife', 'pans', 'scrap']) putMise(k); };

    // ------------------------------------------------------------ the cutting knife follows the trace bead
    const knife = K.cutKnife; knife.rotation.order = 'YXZ';
    let kx = 0, kz = 0, kyaw = 0;
    const knifeAt = p => {
      const dx = p.x - kx, dz = p.z - kz;
      if (Math.abs(dx) > 0.002 || Math.abs(dz) > 0.002) kyaw = Math.abs(dx) >= Math.abs(dz) ? 0 : PI / 2;
      kx = p.x; kz = p.z;
      knife.rotation.set(-PI / 2, kyaw, 0);
      // edge middle (local x 0.1) on the bead, the blade standing up
      const c = Math.cos(kyaw), s = Math.sin(kyaw);
      knife.position.set(p.x - 0.1 * c, p.y - 0.012, p.z + 0.1 * s);
    };
    const startKnife = path => { const p = path[0]; kx = p[0] - 0.01; kz = p[2]; knife.visible = true; knifeAt({ x: p[0], y: p[1], z: p[2] }); K.mise.knife.visible = false; };
    const stopKnife = () => { knife.visible = false; K.mise.knife.visible = true; };

    // ------------------------------------------------------------ the probe thermometer
    const thermoAt = (o, v, panel) => {
      o.getWorldPosition(K.thermo.position); K.group.worldToLocal(K.thermo.position);
      K.thermo.position.y += 0.15; K.thermo.rotation.set(0, 0, 0); K.thermo.visible = true;
      K.thermo.userData.show(v); panel.userData.show(v);
    };

    // ------------------------------------------------------------ plates sliding to the heat lamp
    const PS = K.PS;
    const slidePlate = (i, phase) => { const g = K.runPlates[i % 4]; g.visible = true; g.position.set(PS.x - 0.95 + 0.95 * phase, 0.905, PS.z + 0.05); };
    const pickUp = i => {
      const g = K.runPlates[i % 4], x0 = PS.x, z0 = PS.z + 0.05;
      sfx('bell', { gain: 0.35 });
      R.tween(0.45, k => { g.position.set(x0 + 0.5 * k, 0.905 + 0.05 * Math.sin(k * PI), z0 + 0.6 * k); }, () => { g.visible = false; });
    };
    const hidePlates = () => K.runPlates.forEach(g => { g.visible = false; });

    const ticketFired = t => { const y0 = t.position.y; R.tween(0.35, k => { t.position.y = y0 - 0.02 * k; t.rotation.x = -0.5 * k; }); };

    // ------------------------------------------------------------ plating
    const platingTask = (set, title, intro, traits) => c => c.tasks.place({
      title, intro, traits,
      prompt: 'Select a component, then its spot on the plate.',
      items: set.items, slots: set.slots,
      snap(it, sl) {
        const o = it.object;
        if (it.sauce) { reset(o); it.sauce.visible = true; sfx('pour', { gain: 0.25 }); return; }
        o.position.set(sl.pos[0], sl.pos[1], sl.pos[2]);
        sfx('clink', { gain: 0.25 });
      },
    });
    const S = K.plateSlots;
    const chickenPlate = {
      items: [
        { object: PL.chicken, label: 'Seared chicken thigh', slot: 'center', why: 'The chicken is the star: it goes in the center, where the eye lands first.' },
        { object: PL.pots, label: 'Crispy potatoes', slot: 'back', why: 'Potatoes go behind the chicken, so the plate has height at the back.' },
        { object: PL.greensObj, label: 'Dressed greens', slot: 'side', why: 'The greens sit at the side for color, not under the hot chicken where they would wilt.' },
        { object: PL.sauce, label: 'Sauce', slot: 'front', sauce: K.swoosh, why: 'A swoosh of sauce goes in front, where the first bite will meet it.' },
      ],
      slots: [
        { id: 'center', pos: S.center, label: 'Center', radius: 0.045 }, { id: 'back', pos: S.back, label: 'Back', radius: 0.045 }, { id: 'side', pos: S.side, label: 'Side', radius: 0.045 },
        { id: 'front', pos: S.front, label: 'Front', radius: 0.045 },
      ],
    };
    const salmonPlate = {
      items: [
        { object: PL.salmon, label: 'Salmon', slot: 'center', why: 'The salmon goes in the center, seared side up.' },
        { object: PL.fennel, label: 'Shaved fennel salad', slot: 'side', why: 'The cool fennel salad sits beside the fish, not under it.' },
        { object: PL.lemon, label: 'Lemon butter sauce', slot: 'front', sauce: K.swoosh2, why: 'The sauce goes in front of the fish, so the crisp skin stays crisp.' },
      ],
      slots: [
        { id: 'center', pos: S.center, label: 'Center', radius: 0.045 }, { id: 'side', pos: S.side, label: 'Side', radius: 0.045 },
        { id: 'front', pos: S.front, label: 'Front', radius: 0.045 },
      ],
    };
    const garnishOn = (herbs, main) => { herbs.visible = true; herbs.position.set(main.position.x, main.position.y + 0.035, main.position.z); };
    const setPlating = day => {
      for (const o of chickenSet) { reset(o); o.visible = day === 1; }
      for (const o of salmonSet) { reset(o); o.visible = day === 2; }
      K.swoosh.visible = false; K.swoosh2.visible = false;
    };

    // ------------------------------------------------------------ the beats
    const say = (who, text, actor, anim) => ({ who, text, actor, anim });
    const me = text => ({ who: 'me', text });
    const nar = text => ({ who: 'narrator', text });
    const beats = {
      // ======================= DAY 1: Friday =======================
      wake: {
        scene: 'aptDawn', station: 'kitchen', day: 1, time: '5:15 AM', place: 'Your apartment, above the bistro',
        say: [
          nar('The street below is still dark. One floor down, Bistro Rossi is quiet. Your name is on the door.'),
          say('Mateo', 'You were talking about tomatoes in your sleep again. Coffee is almost ready.', 'mateo'),
          say('Pepper', '(a loud, hopeful meow from the empty food bowl)', 'pepper'),
          nar('The farmers market opens at six. The best produce goes early.'),
        ],
        fact: { id: 'hours', title: 'Early and late', text: 'Chefs and head cooks often work early mornings, late evenings, weekends and holidays, with long hours on their feet.', source: SRC.bls },
        choice: { prompt: 'You have a few minutes before the market. What do you do?', options: [
          { label: 'Have coffee with Mateo', hint: 'Partner', effects: { joy: 1, energy: 1 }, set: { mateoTime: true }, next: 'coffee' },
          { label: 'Feed Pepper first', hint: 'Cat', effects: { joy: 1 }, set: { fedCat: true }, next: 'cat' },
          { label: 'Head out early for first pick', hint: 'Work', effects: { skill: 1, energy: -1 }, set: { firstPick: true }, next: 'early' },
        ] },
      },
      coffee: {
        scene: 'aptDawn', station: 'kitchen',
        say: [
          me('Sit with me for five minutes. Then I am all tomatoes.'),
          say('Mateo', 'Five whole minutes. I feel very lucky.', 'mateo'),
          say('Mateo', 'Salsa night at the club is tonight, you know. If you finish before eleven.', 'mateo'),
          me('If. Big if. It is Friday.'),
        ],
        next: 'market',
      },
      cat: {
        scene: 'aptDawn', station: 'kitchen',
        onEnter() { sfx('meow', { gain: 0.4 }); },
        say: [
          nar('You fill the bowl. Pepper eats like she has not been fed since the last century.'),
          say('Mateo', 'She had a treat an hour ago. I am just saying.', 'mateo'),
          me('Everyone in this house is fed before they work. House rule.'),
        ],
        next: 'market',
      },
      early: {
        scene: 'aptDawn', station: 'door',
        say: [
          me('I want first pick of Ruth’s tomatoes. See you tonight.'),
          say('Mateo', 'Go. I will tell Pepper you love her.', 'mateo'),
          nar('You take the stairs two at a time. The coffee can wait.'),
        ],
        next: 'market',
      },
      market: {
        scene: 'market', station: 'stall', time: '6:05 AM', place: 'Farmers market, Main Street',
        onEnter() {
          const b = beats.market;
          b.say[0].text = flag('firstPick') ? 'Elena! You beat the sun. Nobody has touched a crate yet.' : 'Morning, chef. Still plenty left, but the early birds were hungry.';
        },
        say: [
          say('Ruth', '...', 'ruth'),
          say('Ruth', 'Two crates of everything today. One picked yesterday, one picked this morning. You know which is which.', 'ruth'),
          me('Tomatoes, basil and zucchini for tonight’s specials. Let me look.'),
        ],
        next: 'pick',
      },
      pick: {
        scene: 'market', station: 'stall',
        task: c => c.tasks.find({
          title: 'The freshest pick', traits: { focus: 0.5 },
          intro: 'Pick one crate each of tomatoes, basil and zucchini. Look for firm, glossy tomatoes, bright perky basil, and zucchini that is deep green and straight. Skip anything bruised, wilted or soft.',
          prompt: 'Select the freshest crate of each.',
          targets: [
            { object: M.produce.tomGood, label: 'Firm tomatoes', why: 'Firm, glossy and evenly red: these will slice clean.' },
            { object: M.produce.basilGood, label: 'Fresh basil', why: 'Bright leaves standing up: picked this morning.' },
            { object: M.produce.zucGood, label: 'Firm zucchini', why: 'Deep green, glossy and firm all the way to the ends.' },
          ],
          decoys: [
            { object: M.produce.tomBad, label: 'Bruised tomatoes', why: 'Dark, soft patches mean bruising. These go mushy fast and will not slice clean.' },
            { object: M.produce.basilBad, label: 'Wilted basil', why: 'Droopy, darkening leaves: this basil is past its best and will turn black when cut.' },
            { object: M.produce.zucBad, label: 'Soft zucchini', why: 'Dull, yellowing skin and shriveled ends: this zucchini is going soft.' },
          ],
          time: 45,
        }),
        fact: { id: 'duties', title: 'What a chef checks', text: 'Checking the freshness of food and ingredients is part of a head chef’s job, along with planning menus, ordering supplies, and hiring and training staff.', source: SRC.bls },
        next: 'arrive',
      },
      arrive: {
        scene: 'kitchen', station: 'door', time: '9:00 AM', place: 'Bistro Rossi, the kitchen',
        say: [
          nar('Downstairs, the kitchen hums. The produce is in the walk-in and the prep list is on the whiteboard.'),
          say('Priya', 'Morning, chef. Fish came in, it looks good. I started the stock.', 'priya'),
          say('Tomás', 'Chef! I’m on sauté tonight, right? I’ve been practicing my flip.', 'tomas'),
          say('Gus', 'Clean pans on the rack, clean floor, clean everything. Do not ruin it before nine-thirty.', 'gus'),
          me('Thank you, Gus. Let’s set up. Big night.'),
        ],
        next: 'mise',
      },
      mise: {
        scene: 'kitchen', station: 'board',
        onEnter() {
          for (const k of ['board', 'knife', 'pans', 'scrap']) reset(K.mise[k]);
        },
        say: [say('Priya', 'Your station is bare, chef. Set it before you touch an onion.', 'priya')],
        task: c => c.tasks.place({
          title: 'Set your station', traits: { focus: 0.6 },
          intro: `Mise en place means "everything in its place." Board on the damp towel so it cannot slide, knife to the right with the blade turned away, prep containers at the back, scrap bowl to the left. ${SAFE}`,
          items: [
            { object: K.mise.board, label: 'Cutting board', slot: 'board', why: 'The board goes on the damp towel in front of you, so it cannot slide while you cut.' },
            { object: K.mise.knife, label: 'Chef’s knife', slot: 'knife', why: 'The knife rests to the right of the board, blade turned away, never hanging over the edge.' },
            { object: K.mise.pans, label: 'Prep containers', slot: 'pans', why: 'Prep containers go at the back of the station, out of the knife’s way.' },
            { object: K.mise.scrap, label: 'Scrap bowl', slot: 'scrap', why: 'The scrap bowl sits to the left, so peels and ends leave the board right away.' },
          ],
          slots: [
            { id: 'board', pos: K.miseSlots.board, label: 'On the damp towel' },
            { id: 'knife', pos: K.miseSlots.knife, label: 'Right of the board' },
            { id: 'pans', pos: K.miseSlots.pans, label: 'Back of the station' },
            { id: 'scrap', pos: K.miseSlots.scrap, label: 'Left side' },
          ],
          snap(it) { putMise(it.slot); sfx('clink', { gain: 0.25 }); },
        }),
        onLeave() { miseDone(); },
        next: 'onion',
      },
      onion: {
        scene: 'kitchen', station: 'board',
        onEnter() { miseDone(); K.onion.visible = true; K.oCut.visible = true; K.oCut.userData.reveal(0); K.diced.visible = false; startKnife(K.onionPath); },
        say: [
          say('Priya', 'Onions for the sauce. Half an onion, flat side down, root end left. The root holds it together while you cut.', 'priya'),
          say('Priya', 'And that guiding hand: claw, not flat. I like all ten of your fingers.', 'priya'),
        ],
        fact: { id: 'claw', title: 'The claw grip', text: 'Curl the fingertips of your guiding hand under, so your knuckles face the blade. The flat of the knife rides against your knuckles, and your fingertips stay out of the way.', source: SRC.knife },
        task: c => c.tasks.trace({
          title: 'Dice an onion', traits: { hands: 0.6, focus: 0.3 },
          intro: `Guide the knife along the line: lengthwise cuts first, then across. A steady, even pace makes even pieces. ${KNIFE} ${SAFE}`,
          path: K.onionPath, tolerance: 0.035, speed: 0.13,
          onProgress(u, p) { knifeAt(p); K.oCut.userData.reveal(u); },
        }),
        onLeave() { stopKnife(); K.onion.visible = false; K.oCut.visible = false; K.diced.visible = true; sfx('chop', { gain: 0.4 }); },
        next: 'carrot',
      },
      carrot: {
        scene: 'kitchen', station: 'board',
        onEnter() { miseDone(); K.onion.visible = false; K.oCut.visible = false; K.diced.visible = true; K.carrot.visible = true; K.julienne.visible = false; startKnife(K.carrotPath); },
        say: [say('Priya', 'Now a julienne for the garnish. Thin planks first, then matchsticks. Slow is smooth.', 'priya')],
        task: c => c.tasks.trace({
          title: 'Julienne a carrot', traits: { hands: 0.6, focus: 0.3 },
          intro: `Follow the line along the carrot to cut thin, even planks; the matchsticks come from those. Claw grip, steady pace. ${KNIFE} ${SAFE}`,
          path: K.carrotPath, tolerance: 0.035, speed: 0.12,
          onProgress(u, p) { knifeAt(p); },
        }),
        fact: { id: 'julienne', title: 'How small is a julienne?', text: 'In culinary-school terms, a julienne is about 1/16 by 1/16 inch and 1 to 2 inches long. A brunoise is a tiny 1/8-inch cube.', source: SRC.cia },
        onLeave() { stopKnife(); K.carrot.visible = false; K.julienne.visible = true; sfx('chop', { gain: 0.4 }); },
        next: 'temps',
      },
      temps: {
        scene: 'kitchen', station: 'range', time: '11:30 AM',
        onEnter() { K.readout.visible = true; K.readout6.visible = false; K.readout.userData.show(70); K.thermo.visible = false; sfx('sizzle', { gain: 0.4 }); },
        say: [
          say('Tomás', 'Staff lunch test batch, chef. The thighs look done to me.', 'tomas'),
          me('Looks lie. The thermometer doesn’t. Thickest part, away from the bone and the pan.'),
        ],
        task: c => c.tasks.hold({
          title: 'Check the temperature', traits: { focus: 0.4, calm: 0.4 },
          intro: `Hold the probe steady in the thickest part of each thigh until the reading settles. Chicken is safe at 165°F. ${SAFE}`,
          prompt: 'Keep your pointer on the thickest part until the ring fills.',
          targets: [{ object: K.probes.thigh1, radius: 0.06, seconds: 2.6 }, { object: K.probes.thigh2, radius: 0.06, seconds: 2.6 }],
          onProgress(f, k) {
            const n = 2, fill = clamp(f * n - k, 0, 1), tg = k === 0 ? K.probes.thigh1 : K.probes.thigh2;
            thermoAt(tg, 70 + 95 * fill, K.readout);
          },
        }),
        fact: { id: 'poultry', title: 'Poultry: 165°F', text: 'All poultry, including stuffing, should reach 165°F inside. Check with a food thermometer in the thickest part.', source: SRC.fsg },
        onLeave() { K.thermo.visible = false; K.readout.userData.show(165); },
        next: 'family',
      },
      family: {
        scene: 'diningDay', station: 'meal', time: '4:30 PM', place: 'Bistro Rossi, family meal',
        say: [
          nar('Before service, the staff eats together: the "family meal." Today it is Tomás’s chicken, checked to 165, with rice and greens.'),
          say('Jade', 'Thirty-eight covers booked, chef, and a walk-in list already. Fridays.', 'jade'),
          say('Gus', 'Sit down for once. The kitchen will not run away.', 'gus'),
        ],
        choice: { prompt: 'Twenty minutes before service. How do you spend family meal?', options: [
          { label: 'Sit and eat with the team', hint: 'Team', effects: { bonds: 2, energy: 1 }, traits: { people: 0.6 }, set: { ateWithTeam: true }, next: 'famEat' },
          { label: 'Write the specials board while you eat', hint: 'Work', effects: { skill: 1, energy: -1 }, traits: { focus: 0.5 }, set: { workedThrough: true }, next: 'famBoard' },
          { label: 'Teach Tomás about meat temperatures', hint: 'Mentor', effects: { bonds: 1, skill: 1 }, traits: { people: 0.5 }, set: { taught: true }, next: 'famTeach' },
        ] },
      },
      famEat: {
        scene: 'diningDay', station: 'meal',
        say: [
          say('Jade', 'How long did it take you to get your own place, chef?', 'jade'),
          me('Years. Dishwasher at nineteen, then prep, then the line, then sous. I wasn’t a head chef until I’d spent a long time on every station.'),
          say('Gus', 'She washed dishes. Like me. That is why she is nice to me.', 'gus'),
          say('Priya', 'She’s nice to you because you are the only one who can fix the dish machine.', 'priya'),
        ],
        fact: { id: 'experience', title: 'How you get here', text: 'Head chefs usually need a high school diploma and 5 or more years of related work experience. Some go to culinary school or do an apprenticeship.', source: SRC.bls },
        next: 'service',
      },
      famBoard: {
        scene: 'diningDay', station: 'floor',
        say: [
          nar('You eat standing, chalk in one hand, fork in the other. Heirloom tomato salad with basil. Zucchini fritters. Chicken with crispy potatoes.'),
          say('Jade', 'You spelled zucchini right. Last week it had three c’s.', 'jade'),
          me('The board is ready. The cook is slightly hungry. Good trade.'),
        ],
        fact: { id: 'menus', title: 'More than cooking', text: 'Head chefs plan menus, develop recipes, order supplies, and check that the kitchen follows sanitation and safety rules.', source: SRC.bls },
        next: 'service',
      },
      famTeach: {
        scene: 'diningDay', station: 'meal',
        say: [
          me('Tomás. Quiz. Burger for a guest. What temperature?'),
          say('Tomás', 'Same as a steak? 145?', 'tomas'),
          me('Ground beef is 160. Grinding spreads anything on the surface through the whole patty. A whole steak can come off at 145, then rest three minutes.'),
          say('Tomás', '160 ground, 145 whole plus rest, 165 for any bird. Got it.', 'tomas'),
        ],
        fact: { id: 'beef', title: 'Ground vs. whole', text: 'Ground beef should reach 160°F. Whole cuts of beef like steaks and roasts are safe at 145°F, followed by a 3-minute rest.', source: SRC.fsg },
        next: 'service',
      },
      service: {
        scene: 'kitchen', station: 'pass', time: '7:12 PM', place: 'Friday dinner service',
        onEnter() {
          setPlating(1); hidePlates();
          K.tickets1.forEach(t => { reset(t); t.visible = true; }); K.tickets2.forEach(t => { t.visible = false; });
          sfx('sizzle', { gain: 0.35 }); sfx('bell', { gain: 0.3, delay: 0.6 });
        },
        say: [
          nar('Service. You run the pass: every ticket goes through you, and every plate leaves past you.'),
          say('Jade', 'Four tickets on the rail, chef. Tables four, seven, nine and twelve.', 'jade'),
          say('Priya', 'Ready when you call it.', 'priya'),
        ],
        next: 'fire',
      },
      fire: {
        scene: 'kitchen', station: 'pass',
        task: c => c.tasks.sequence({
          title: 'Fire in order', traits: { focus: 0.6, calm: 0.3 },
          intro: 'Fire the tickets in the order they came in: the earliest time first, so no table waits longer than the others.',
          prompt: 'Select the tickets in the order they came in.',
          steps: [
            { object: K.tickets1[1], label: 'Table 4, 7:02', why: 'Table 4 came in first, at 7:02.' },
            { object: K.tickets1[3], label: 'Table 7, 7:05', why: 'Table 7 came in next, at 7:05.' },
            { object: K.tickets1[0], label: 'Table 9, 7:09', why: 'Table 9 came in at 7:09, after tables 4 and 7.' },
            { object: K.tickets1[2], label: 'Table 12, 7:11', why: 'Table 12 is the newest ticket, at 7:11.' },
          ],
          onStep(i, s) { ticketFired(s.object); sfx('bell', { gain: 0.3 }); },
        }),
        onLeave() { ctx.ui.toast('"Fire four, seven, nine, twelve!"  "Heard, chef!"', 3); },
        fact: { id: 'hazards', title: 'A tough room', text: 'Kitchens are fast and crowded. Burns, cuts and slips are common for chefs and head cooks, though they are rarely serious.', source: SRC.bls },
        next: 'rhythm',
      },
      rhythm: {
        scene: 'kitchen', station: 'pass',
        say: [say('Jade', 'Calling for pickup on your word, chef.', 'jade')],
        task: c => c.tasks.timing({
          title: 'Plates up', traits: { calm: 0.5 },
          intro: 'As each plate slides under the heat lamp, call "Pick up!" at the right moment. Too early and the plate is not ready; too late and it sits and dies under the lamp.',
          beats: 4, period: 1.9, window: 0.46, action: 'Pick up',
          cue(phase, i) { slidePlate(i, phase); },
          onHit(i) { pickUp(i); },
        }),
        onLeave() { R.finishTweens(); hidePlates(); },
        next: 'plate',
      },
      plate: {
        scene: 'kitchen', station: 'pass',
        onEnter() { setPlating(1); },
        say: [say('Priya', 'Table nine, the chicken. Plate it yourself, chef? They asked for you.', 'priya')],
        task: platingTask(chickenPlate, 'Plate the chicken', 'Build the plate: chicken in the center, potatoes behind it, greens at the side, a swoosh of sauce in front. Priya adds the herbs last.', { hands: 0.5, focus: 0.3 }),
        onLeave() { garnishOn(PL.herbs, PL.chicken); ctx.ui.toast('Herbs on top. "Nine, pick up!"', 2.5); },
        next: 'close',
      },
      close: {
        scene: 'kitchen', station: 'pass', time: '10:40 PM',
        onEnter() {
          const b = beats.close;
          b.say[1].text = flag('ateWithTeam') ? 'Good night, chef. Family meal made the whole night easier. Same again tomorrow?'
            : flag('taught') ? 'Chef, I checked every burger tonight. 160. Every one.'
              : 'Specials board sold out, chef. The fritters went first.';
          b.say[1].who = flag('taught') ? 'Tomás' : flag('ateWithTeam') ? 'Gus' : 'Jade';
          b.say[1].actor = flag('taught') ? 'tomas' : flag('ateWithTeam') ? 'gus' : 'jade';
        },
        say: [
          nar('Last ticket at 10:05. Forty-one covers. The line is scrubbed down and the walk-in is labeled for tomorrow.'),
          say('Gus', '...', 'gus'),
          say('Priya', 'Tomorrow is Saturday. Full book. Go do something that isn’t this.', 'priya'),
        ],
        effects: { energy: -2 },
        choice: { prompt: 'Your night after service. Where do you go?', options: [
          { label: 'The rooftop herb garden', hint: 'Quiet', effects: { joy: 1 }, traits: { calm: 0.5 }, set: { roof: true }, next: 'roof' },
          { label: 'Salsa night with Mateo', hint: 'Partner', effects: { joy: 2, energy: -1 }, traits: { people: 0.5 }, set: { salsa: true, mateoTime: true }, next: 'salsa' },
          { label: 'Do the books', hint: 'Business', effects: { skill: 1, energy: -1 }, traits: { focus: 0.5 }, set: { booksDone: true }, next: 'books' },
        ] },
      },
      roof: {
        scene: 'roof', station: 'garden', time: '11:05 PM', place: 'The roof',
        say: [nar('The roof is your secret. Planters, string lights, and the city humming below. Tomorrow’s salmon special needs fresh herbs.')],
        task: c => c.tasks.find({
          title: 'Snip tomorrow’s herbs', traits: { focus: 0.4, calm: 0.4 },
          intro: 'Find basil, thyme and rosemary for tomorrow. Basil has big soft leaves; thyme has tiny leaves on thin woody stems; rosemary looks like short green needles. Leave the others to grow.',
          prompt: 'Select the three herbs on tomorrow’s menu.',
          targets: [
            { object: RF.herbs.basil, label: 'Basil', why: 'Big, soft, bright green leaves: basil.' },
            { object: RF.herbs.thyme, label: 'Thyme', why: 'Tiny leaves on thin woody stems: thyme.' },
            { object: RF.herbs.rosemary, label: 'Rosemary', why: 'Short needle leaves: rosemary.' },
          ],
          decoys: [
            { object: RF.herbs.mint, label: 'Mint', why: 'That is mint: soft leaves with toothed edges. Not on tomorrow’s menu.' },
            { object: RF.herbs.parsley, label: 'Parsley', why: 'That is parsley, with flat, deeply cut leaves. There is plenty downstairs.' },
          ],
          time: 40,
        }),
        onLeave() { ctx.ui.toast('You sit with the lights a while. Quiet, finally.', 3); },
        next: 'night',
      },
      salsa: {
        scene: 'aptNight', station: 'living', time: '11:05 PM', place: 'Your apartment',
        onEnter() { sfx('guitar-strum', { gain: 0.3 }); },
        say: [
          say('Mateo', 'Too late for the club. So the club came here. Shoes off, chef.', 'mateo'),
          me('I’ve been on my feet since five this morning.'),
          say('Mateo', 'Then you are warmed up. Quick, quick, slow. Step when I step.', 'mateo'),
        ],
        task: c => c.tasks.timing({
          title: 'Salsa in the living room', traits: { people: 0.5, calm: 0.3 },
          intro: 'Step on the beat with Mateo: press when the marker reaches the bright zone. Nobody is judging. Except Pepper.',
          beats: 6, period: 1.5, window: 0.42, action: 'Step',
          onHit() { sfx('guitar-strum', { gain: 0.2 }); },
        }),
        onLeave() { W.startDance(false); },
        next: 'night',
      },
      books: {
        scene: 'aptNight', station: 'table', time: '11:05 PM', place: 'Your apartment',
        say: [
          nar('The laptop, a stack of paper, and a cold cup of tea. Owning the place means the paperwork is yours too.'),
          say('Mateo', 'I will be on the sofa pretending not to wait for you.', 'mateo'),
        ],
        task: c => c.tasks.find({
          title: 'Do the books', traits: { focus: 0.6 },
          intro: 'Find the three papers that need you tonight: the unpaid produce invoice, Saturday’s fish and produce order, and the staff schedule. The rest can wait.',
          prompt: 'Select the three papers that matter tonight.',
          targets: [
            { object: AN.books.invoice, label: 'Produce invoice', why: 'Pay Ruth on time and she saves you the good crates.' },
            { object: AN.books.order, label: 'Saturday order', why: 'The fish order has to go in tonight for a full Saturday.' },
            { object: AN.books.schedule, label: 'Staff schedule', why: 'There is a gap on Saturday’s line. You fill it.' },
          ],
          decoys: [
            { object: AN.books.menu, label: 'Old menu', why: 'Last spring’s menu. Nice memory, not tonight’s job.' },
            { object: AN.books.receipt, label: 'Grocery receipt', why: 'A home grocery receipt. It can wait until Sunday.' },
          ],
          time: 40,
        }),
        fact: { id: 'pay', title: 'What chefs earn', text: 'The median pay for chefs and head cooks was $62,470 a year in May 2025. The lowest 10 percent earned under $37,900 and the highest 10 percent over $98,560.', source: SRC.bls },
        next: 'night',
      },
      night: {
        scene: 'aptNight', station: 'sofa', time: '12:20 AM',
        onEnter() {
          const b = beats.night;
          b.say[0].text = flag('salsa') ? 'Mateo is still humming. Pepper has claimed your spot on the sofa.'
            : flag('roof') ? 'You come down smelling of rosemary. Mateo is dozing on the sofa, Pepper curled up beside him.'
              : 'Order sent, invoice paid, schedule full. Mateo has dozed off waiting, Pepper curled up beside him.';
        },
        say: [nar('...'), nar('Tomorrow is the big one: a full Saturday book.')],
        choice: { prompt: 'One last thing before bed?', options: [
          { label: 'Go straight to sleep', hint: 'Rest', effects: { energy: 3 }, set: { rested: true }, next: 'sleep' },
          { label: 'Test a new dessert idea', hint: 'Create', effects: { energy: -1, joy: 1, skill: 1 }, set: { newDessert: true }, next: 'dessert' },
          { label: 'Text the team a thank-you', hint: 'Team', effects: { bonds: 1, energy: 1 }, traits: { people: 0.4 }, set: { thanked: true }, next: 'texts' },
        ] },
      },
      sleep: {
        scene: 'aptNight', station: 'sofa',
        say: [nar('Lights out by 12:30. You are asleep before Pepper finishes kneading the blanket.')],
        next: 'saturday',
      },
      dessert: {
        scene: 'aptNight', station: 'kitchen',
        say: [
          nar('One more idea won’t let you sleep: olive oil cake with roasted figs. You bake a tiny test cake at one in the morning.'),
          say('Mateo', '(from the sofa, half asleep) If that is cake, I am awake.', 'mateo'),
          me('It’s good. It’s really good. It goes on tomorrow’s menu.'),
        ],
        next: 'saturday',
      },
      texts: {
        scene: 'aptNight', station: 'sofa',
        say: [
          nar('You text the team: "Tonight was great. Thank you. Tomorrow we do it again, even better. Get some sleep."'),
          nar('Three replies before you put the phone down. Gus sends a thumbs-up and a picture of the clean dish pit.'),
        ],
        next: 'saturday',
      },

      // ======================= DAY 2: Saturday =======================
      saturday: {
        scene: 'kitchen', station: 'huddle', day: 2, time: '3:30 PM', place: 'Bistro Rossi, the kitchen',
        onEnter() {
          setPlating(2); hidePlates(); K.tickets1.forEach(t => { t.visible = false; }); K.tickets2.forEach(t => { t.visible = false; });
          const b = beats.saturday, e = meter('energy');
          b.say[0].text = flag('rested') ? 'You slept. You actually slept. Your hands feel steady and your head is clear.'
            : flag('newDessert') ? 'Four hours of sleep and a cake. Your head is full of figs and your eyes are heavy.'
              : e <= 4 ? 'Not much sleep. The coffee is doing a lot of the work today.' : 'You feel ready. Mostly.';
          b.say[2].text = flag('booksDone') ? 'Fish order came in perfect, chef. Everything you asked for.' : 'Fish order came in short. One case of salmon. We make it stretch.';
          b.say[3].text = flag('thanked') ? 'Thanks for the text last night, chef. Nobody ever does that. We’ve got you today.'
            : flag('ateWithTeam') ? 'We’re ready, chef. Yesterday felt like a team.' : 'Ready, chef.';
        },
        say: [
          nar('...'),
          say('Jade', 'Full book: sixty-two covers. And chef, table six is a solo guest. She asked a lot of questions on the phone. Brought her own notebook last time.', 'jade'),
          say('Priya', '...', 'priya'),
          say('Gus', '...', 'gus'),
        ],
        next: 'brief',
      },
      brief: {
        scene: 'kitchen', station: 'huddle',
        onEnter() {
          const o = beats.brief.choice.options[2];
          o.label = flag('taught') ? 'Give Tomás the grill: he’s learned his temperatures' : 'Give Tomás the grill station tonight';
        },
        say: [
          say('Priya', 'Pre-shift, chef. They’re all looking at you.', 'priya'),
          say('Tomás', 'Is table six a critic? Is she a critic? She’s a critic.', 'tomas'),
        ],
        choice: { prompt: 'How do you run the pre-shift huddle?', options: [
          { label: 'Calm and clear: same plan as always', hint: 'Steady', effects: { bonds: 1 }, traits: { calm: 0.6 }, set: { briefStyle: 'calm' }, next: 'briefCalm' },
          { label: 'Push hard: tonight has to be perfect', hint: 'Pressure', effects: { skill: 1, bonds: -1, energy: -1 }, traits: { focus: 0.4 }, set: { briefStyle: 'push' }, next: 'briefPush' },
          { label: 'Give Tomás the grill station tonight', hint: 'Trust', effects: { bonds: 1 }, traits: { people: 0.6 }, set: { briefStyle: 'trust', trustTomas: true }, next: 'briefTrust' },
        ] },
      },
      briefCalm: {
        scene: 'kitchen', station: 'huddle',
        say: [
          me('Every guest tonight gets the same plate. Table six too. We cook the way we cooked yesterday. Call everything back, clean as you go.'),
          say('Gus', 'Clean as you go. She said it. Everybody heard it.', 'gus'),
          say('Priya', 'Heard, chef.', 'priya'),
        ],
        next: 'rush',
      },
      briefPush: {
        scene: 'kitchen', station: 'huddle',
        say: [
          me('No mistakes tonight. None. If something isn’t perfect, it doesn’t leave this kitchen.'),
          say('Tomás', '... Yes, chef.', 'tomas'),
          nar('The room goes quiet. Priya gives you a look you know well: too much.'),
        ],
        next: 'rush',
      },
      briefTrust: {
        scene: 'kitchen', station: 'huddle',
        onEnter() {
          beats.briefTrust.say[1].text = flag('taught') ? 'Grill? Me? Okay. Steaks 145 and rest, burgers 160. I’ve got it, chef.' : 'Grill? Me? Okay. Okay. I won’t let you down.';
        },
        say: [
          me('Tomás, you’re on grill tonight. Priya backs you up. I’ll be at the pass.'),
          say('Tomás', '...', 'tomas'),
          say('Priya', 'Good call. He’s ready.', 'priya'),
        ],
        next: 'rush',
      },
      rush: {
        scene: 'kitchen', station: 'pass', time: '7:50 PM', place: 'Saturday service',
        onEnter() {
          setPlating(2); hidePlates();
          K.tickets2.forEach(t => { reset(t); t.visible = true; });
          sfx('sizzle', { gain: 0.4 }); sfx('bell', { gain: 0.3, delay: 0.5 });
          const b = beats.rush, bo = meter('bonds');
          b.say[1].text = bo >= 7 ? 'We’re with you, chef. Call it and it’s done.' : bo <= 4 ? 'Chef, we’re behind on grill. Give me a second.' : 'Heard. Keep them coming.';
        },
        say: [
          nar('Every table full. Five tickets on the rail and more printing. The room is loud.'),
          say('Priya', '...', 'priya'),
        ],
        task: c => {
          const bo = meter('bonds'), e = meter('energy');
          return c.tasks.timing({
            title: 'The Saturday rush', traits: { calm: 0.6, people: 0.3 },
            intro: `Call each plate as it reaches the heat lamp. Your team keeps the rhythm with you: the better you have treated them, the easier the timing. ${e <= 3 ? 'You are tired, so the zone feels smaller.' : ''}`.trim(),
            beats: 6, period: e <= 3 ? 1.45 : 1.7, window: clamp(0.26 + 0.03 * bo, 0.26, 0.56), action: 'Pick up',
            cue(phase, i) { slidePlate(i, phase); },
            onHit(i) { pickUp(i); },
          });
        },
        onLeave() { R.finishTweens(); hidePlates(); },
        next: 'probe6',
      },
      probe6: {
        scene: 'kitchen', station: 'range',
        onEnter() {
          K.readout.visible = false; K.readout6.visible = true; K.readout6.userData.show(70); K.thermo.visible = false;
          const b = beats.probe6;
          b.say[0].text = flag('trustTomas') ? 'Salmon for table six, chef. I’m on grill, so you take the fish?' : 'Salmon for table six. All yours, chef.';
        },
        say: [say('Tomás', '...', 'tomas'), me('Fish is done at 145, or when it turns opaque and flakes. Let me check it.')],
        task: c => {
          const e = meter('energy');
          return c.tasks.hold({
            title: 'Table six: the salmon', traits: { calm: 0.6, focus: 0.3 },
            intro: `Hold the probe in the thickest part of the fillet until the reading settles at 145°F. ${e <= 3 ? 'Your hands are tired, so the target drifts more. ' : ''}${SAFE}`,
            prompt: 'Keep your pointer on the thickest part until the ring fills.',
            targets: [{ object: K.probes.salmon, radius: 0.06, seconds: 3 }],
            wander: e <= 3 ? 0.035 : e <= 5 ? 0.02 : 0.008,
            onProgress(f) { thermoAt(K.probes.salmon, 70 + 75 * clamp(f, 0, 1), K.readout6); },
          });
        },
        fact: { id: 'fish', title: 'Fish: 145°F', text: 'Fish is safe at 145°F, or when the flesh is opaque and separates easily with a fork.', source: SRC.fsg },
        onLeave() { K.thermo.visible = false; K.readout6.userData.show(145); },
        next: 'plate6',
      },
      plate6: {
        scene: 'kitchen', station: 'pass',
        onEnter() { setPlating(2); },
        say: [say('Priya', 'Plate for six. Your hands, chef.', 'priya')],
        task: platingTask(salmonPlate, 'Plate table six', 'Salmon in the center, seared side up. Fennel salad at the side, lemon butter sauce in front. Herbs go on last.', { hands: 0.6, calm: 0.3 }),
        onLeave() { garnishOn(PL.herbs2, PL.salmon); ctx.ui.toast('Herbs on top. "Six, walking!"', 2.5); },
        next: 'walkout',
      },
      walkout: {
        scene: 'diningNight', station: 'floor', time: '9:15 PM', place: 'The dining room',
        say: [
          nar('You step out of the kitchen for a breath. Every table is talking and nobody is waiting.'),
          say('Jade', 'Six finished the salmon. Every bite. She’s writing again.', 'jade'),
        ],
        choice: { prompt: 'Table six is almost done. What do you do?', options: [
          { label: 'Visit the table yourself', hint: 'Personal', traits: { people: 0.6 }, set: { visited: true }, next: 'visit' },
          { label: 'Send Jade with a small extra course', hint: 'Hospitality', effects: { bonds: 1 }, set: { sentJade: true }, next: 'sendJade' },
          { label: 'Go back to the line', hint: 'Team', effects: { bonds: 1, energy: -1 }, set: { stayedLine: true }, next: 'stayLine' },
        ] },
      },
      visit: {
        scene: 'diningNight', station: 'six',
        say: [
          me('Good evening. I’m Elena, the chef. I hope everything was right tonight.'),
          say('Guest', 'Someone in this kitchen really cares about vegetables. I could taste it.', 'critic'),
          say('Guest', 'The salmon was cooked exactly right. Tell me, who grew the basil?', 'critic'),
          me('A farmer named Ruth. And my roof.'),
        ],
        next: 'verdict',
      },
      sendJade: {
        scene: 'diningNight', station: 'floor',
        onEnter() {
          beats.sendJade.say[0].text = flag('newDessert') ? 'Jade carries out a slice of last night’s olive oil cake with roasted figs, on the house.' : 'Jade carries out a little plate of zucchini fritters, on the house.';
        },
        say: [
          nar('...'),
          say('Guest', 'Please thank the kitchen for me. All of them.', 'critic'),
          say('Jade', '(on her way back) She said "all of them." I heard her.', 'jade'),
        ],
        next: 'verdict',
      },
      stayLine: {
        scene: 'kitchen', station: 'pass', time: '9:20 PM',
        say: [
          me('The guest is happy. The rest of the room still needs us. Back to work.'),
          say('Gus', 'The chef is on the line on a Saturday night. Look at that.', 'gus'),
          say('Priya', 'Twelve more tickets, chef. Let’s finish strong.', 'priya'),
        ],
        next: 'verdict',
      },
      verdict: {
        scene: 'kitchen', station: 'pass', time: '10:45 PM',
        onEnter() {
          const b = beats.verdict, f = st() ? st().flags : {}, m = st() ? st().meters : { bonds: 5, energy: 5 };
          let p = 0;
          if (m.bonds >= 7) p++; if (m.bonds <= 3) p--;
          if (m.energy >= 5) p++; if (m.energy <= 2) p--;
          if (score('rush') >= 0.75) p++;
          if (score('plate6') >= 0.75 && score('probe6') >= 0.75) p++;
          if (f.briefStyle === 'push') p--;
          const level = p >= 3 ? 'rave' : p >= 1 ? 'good' : 'mixed';
          if (st()) st().flags.review = level;
          const extra = f.newDessert ? ' Do not skip the olive oil cake.' : f.visited ? ' The chef came out to say hello, and meant it.' : '';
          b.say[1].text = level === 'rave' ? `"Salmon cooked exactly right. A kitchen that clearly likes each other, and it shows on the plate.${extra} I will be back."`
            : level === 'good' ? `"A warm room and a careful kitchen. The salmon was right on time.${extra} A place worth knowing."`
              : '"Lovely produce and real care. The kitchen seemed stretched tonight. I would like to come back on a calmer evening."';
          b.say[2].text = level === 'rave' ? 'Chef. CHEF. Read it again.' : level === 'good' ? 'That’s a good note, chef. That’s really good.' : 'We were tired. We’ll be better next time, chef.';
        },
        say: [
          nar('After the last table, Jade brings a note left on table six with the check. You read it out loud.'),
          say('Guest', '...', null),
          say('Tomás', '...', 'tomas'),
        ],
        next: 'ending',
      },
      ending: {
        scene: 'aptNight', station: 'sofa', time: '12:40 AM', place: 'Home',
        onEnter() {
          const b = beats.ending, s = st(); if (!s) return;
          const f = s.flags, m = s.meters;
          b.say[0].text = f.mateoTime ? 'Mateo is waiting up with two glasses of water and a smile. "So?"' : 'Mateo has dozed off on the sofa. You put a blanket over him. Pepper does not move an inch.';
          b.say[1].text = (m.bonds >= 7 ? 'Your team trusts you, and tonight they carried you as much as you carried them.' : m.bonds <= 4 ? 'The kitchen made it through. Next week, you will listen to your team more.' : 'Your kitchen held together on the biggest night of the year so far.')
            + ' ' + (m.energy <= 3 ? 'Now: sleep, a whole Sunday of it.' : 'Tired, happy, and already thinking about Tuesday’s menu.');
        },
        say: [nar('...'), nar('...')],
        fact: { id: 'outlook', title: 'A growing field', text: 'There were about 220,300 chef and head cook jobs in 2025. Employment is projected to grow 7 percent from 2025 to 2035, with about 25,200 openings each year.', source: SRC.bls },
        end: true,
      },
    };

    // every beat stages its scene's people (scenes.js skips repeats)
    for (const id in beats) {
      const b = beats[id], f = b.onEnter;
      b.onEnter = (c, s) => { W.stage(id, b.scene); if (f) f(c, s); };
    }

    const report = {
      title: 'Two days at Bistro Rossi',
      closing: s => {
        const f = s.flags, m = s.meters;
        const team = m.bonds >= 7 ? 'You ran a kitchen that felt like a family' : m.bonds <= 4 ? 'You pushed your kitchen hard and got through' : 'You ran a steady, careful kitchen';
        const night = f.review === 'rave' ? ', earned a glowing note from table six' : f.review === 'good' ? ', earned a warm note from table six' : ', took an honest note from table six';
        const home = f.mateoTime ? ', and still found time for Mateo.' : f.roof ? ', and kept a little quiet for yourself on the roof.' : '.';
        return team + night + home;
      },
    };
    return { scenes, start: 'wake', beats, cast, report };
  },
};
