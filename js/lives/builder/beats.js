// Builder life: the story. Two days on and around Lot 14 (Day 1 runs across the first four weeks of the build,
// with time skips), and the life around it. Every option leads somewhere of its own, and Day 1 choices change Day 2.

const SRC = {
  bls: 'U.S. Bureau of Labor Statistics, Occupational Outlook Handbook: Carpenters (bls.gov/ooh)',
  jlcSquare: 'Journal of Light Construction, "Framing Square Basics: Foundation Layout" (jlconline.com)',
  footing: 'InterNACHI; International Residential Code R403.1.1 and R403.1.4 (footings)',
  npca: 'National Precast Concrete Association, "Concrete Curing" (precast.org)',
  osha: 'OSHA, Nail Gun Safety, citing CDC data (osha.gov/nail-gun-safety)',
  jlcWall: 'Journal of Light Construction, Wall Framing Field Guide (jlconline.com)',
  nahb: 'NAHB analysis of Census data, 2025 construction times; NAHB 2026 survey (eyeonhousing.org, nahb.org)',
};

export function makeBeats(env) {
  const { ctx, T, H, board, crowd, trailer } = env;
  const st = () => ctx.state || { flags: {}, meters: { energy: 6, skill: 3, bonds: 5, joy: 5 }, scores: {} };
  const fl = k => !!(st().flags && st().flags[k]);
  const mt = (k, d = 5) => { const m = st().meters; return m && Number.isFinite(m[k]) ? m[k] : d; };
  const sc = (id, d = 0.7) => { const s = st().scores; return s && Number.isFinite(s[id]) ? s[id] : d; };
  const done = (...ids) => {
    const fresh = ids.filter(id => board.complete(id));
    if (!fresh.length) return;
    ctx.ui.toast(`Stage complete: ${fresh.map(id => board.label(id)).join(', ')}.   Level ${board.level()}`, 4.5);
    ctx.audio.sfx('beep', { gain: 0.2 });
  };
  const L = (who, text, actor, anim) => ({ who, text, actor, anim });
  const X = (who, fn, actor, anim) => ({ who, actor, anim, get text() { return fn(); } });
  const P = crowd.people;
  const playAll = (ids, clip) => { for (const id of ids) try { P[id].play(clip); } catch { /* optional clip */ } };
  const syncStorm = () => {
    H.tarp.visible = fl('tarped');
    if (fl('prewalk')) { H.frontBad.visible = false; H.frontNotchFixed.visible = true; }
  };

  return {
    // ================================================================ DAY 1 morning: home
    wake: {
      scene: 'homeAM', station: 'kitchen', crew: 'wake', day: 1, time: '5:40 AM', place: 'Home',
      say: [
        L('narrator', 'Monday, 5:40 AM. Week one on Lot 14 starts today. You are the lead carpenter, and this house goes up on your watch.'),
        L('Sam', 'Morning. Coffee\'s on. Big day?', 'sam'),
        L('me', 'Empty lot to a hole in the ground by lunch, if Earl\'s machine behaves.'),
        L('Sam', 'Biscuit has been staring at the leash for ten minutes. No pressure.', 'sam'),
      ],
      choice: {
        prompt: 'Twenty minutes before you have to leave.',
        options: [
          { label: 'Have a real breakfast with Sam', hint: 'Eggs at the island. Fuel for a long day.', effects: { energy: 1, bonds: 0.5 }, set: { breakfast: true }, next: 'breakfast' },
          { label: 'Walk Biscuit around the block', hint: 'Cool air and a happy dog.', effects: { joy: 1 }, set: { walkedDog: true }, next: 'walk' },
          { label: 'Ten more minutes of sleep', hint: 'Rested, but you will be rushing.', effects: { energy: 1.5, joy: -0.5 }, set: { sleptIn: true }, next: 'sleepIn' },
        ],
      },
    },
    breakfast: {
      station: 'table', crew: 'breakfast',
      say: [
        L('Sam', 'Eggs, toast, and the good hot sauce. Eat. You always forget lunch on dig days.', 'sam'),
        L('me', 'I won\'t forget. I\'ll just be standing in a hole when I remember.'),
        L('Sam', 'Dinner tonight is still on, right? Just us.', 'sam'),
        L('me', 'I want it to be. Let\'s see what the day does to me.'),
      ],
      next: 'trailer',
    },
    walk: {
      scene: 'street', station: 'walk', crew: 'walk', time: '5:50 AM', place: 'Your street',
      say: [
        L('narrator', 'The street is quiet this early. Biscuit inspects every mailbox post on the block.'),
        L('Pat', 'Morning, Maya! Softball tonight. We\'re short a bat, and you owe us a rematch.', 'pat'),
        L('me', 'If I\'m not dead on my feet, I\'m there.'),
        L('Pat', 'Tell Biscuit the ball is mine this time.', 'pat'),
      ],
      next: 'trailer',
    },
    sleepIn: {
      station: 'bed', crew: 'sleepIn', time: '6:05 AM',
      say: [
        L('narrator', 'The alarm goes off twice. The extra sleep felt great. The clock does not.'),
        L('Sam', 'You\'re cutting it close. Travel mug is by the door, and there\'s a sandwich in your bag.', 'sam'),
        L('me', 'You\'re a lifesaver. Back by six, I hope.'),
      ],
      next: 'trailer',
    },

    // ================================================================ DAY 1 work: week 1
    trailer: {
      scene: 'trailer', station: 'board', crew: 'trailer', time: '6:45 AM', place: 'Lot 14, site trailer, Week 1',
      say: [
        L('narrator', 'The site trailer smells like coffee and sawdust. The jobsite board shows where the build stands: plans and permit, done.'),
        X('Dee', () => (fl('sleptIn') ? 'Made it. Coffee\'s still hot, boss.' : 'Morning, boss. Coffee\'s fresh.'), 'dee'),
        L('me', 'Quick safety talk, then we stake the corners. Earl digs as soon as we\'re square.'),
        L('Earl', 'Machine\'s warmed up. You show me where, I\'ll show you a hole.', 'earl'),
        L('Tommy', 'My OSHA 10 card came in the mail yesterday.', 'tommy'),
        L('me', 'Good. Every carpenter on this crew has one. Hard hats and glasses on the lot, and nobody walks behind the machine while it swings.'),
      ],
      next: 'stake',
    },
    stake: {
      scene: 'lotStake', station: 'stake', crew: 'stake', time: '7:10 AM', place: 'Lot 14, Week 1',
      say: [
        L('narrator', 'The lot is cleared and the batter boards are up. String lines mark the outside of the foundation.'),
        L('me', 'If this corner isn\'t square, every wall after it is off. We fix it here, with strings, where it\'s cheap.'),
        L('Tommy', 'I\'ve got the tape on the side string.', 'tommy'),
      ],
      task: c => T.stake(c),
      fact: { id: 'square', title: 'Square with a triangle', text: 'Builders check a corner with a 3-4-5 triangle, or a multiple like 6-8-10. Then they confirm the whole layout: in a true rectangle, both diagonals measure the same.', source: SRC.jlcSquare },
      onLeave: () => done('stake'),
      next: 'dig',
    },
    dig: {
      scene: 'lotDig', station: 'spot', crew: 'dig', time: '9:30 AM',
      say: [
        L('Earl', 'Paint\'s down. I can\'t see the far edge from up here, so you\'re my eyes. Walk the line and I\'ll cut to it.', 'earl'),
        L('Earl', 'We dig to undisturbed soil. Anything I loosen, I clean out. Footings don\'t sit on fluff.', 'earl'),
        L('me', 'Copy. Stay on my call.'),
      ],
      task: c => T.dig(c),
      fact: { id: 'footing', title: 'What a footing sits on', text: 'Footings must sit on undisturbed soil or engineered fill. Under the International Residential Code, a footing is at least 12 inches wide and 6 inches thick, and at least 12 inches below undisturbed ground and below the local frost line.', source: SRC.footing },
      next: 'cab',
    },
    cab: {
      station: 'cab', crew: 'cab',
      say: [
        L('Earl', 'Last pass is the fussy one. Want the seat? I\'m right here at the door.', 'earl'),
        L('me', 'You trust me with your machine?'),
        L('Earl', 'I trust you to go slow. Easy on the stick, and let the bucket do the work.', 'earl'),
      ],
      task: c => T.cab(c),
      onLeave: () => done('dig'),
      next: 'lunch',
    },
    lunch: {
      station: 'lunch', crew: 'lunch', time: '12:05 PM',
      say: [
        L('narrator', 'Noon. The hole is dug, the spoil pile is huge, and everybody is hungry.'),
        L('Dee', 'Tailgate\'s open. Tommy brought tamales from home.', 'dee'),
        L('Earl', 'I want one more look at that floor before the inspector comes for the trench.', 'earl'),
        L('Tommy', 'Maya, can I ask you some stuff? About running a crew someday?', 'tommy'),
      ],
      choice: {
        prompt: 'Lunch break.',
        options: [
          { label: 'Tailgate lunch with the crew', hint: 'Tamales and stories.', effects: { bonds: 1, joy: 0.5 }, set: { crewLunch: true }, next: 'lunchCrew' },
          { label: 'Walk the hole with Earl', hint: 'Check the depth and the floor.', effects: { skill: 0.5 }, set: { checkedDepth: true }, next: 'lunchDepth' },
          { label: 'Eat with Tommy and answer questions', hint: 'Be the mentor you had.', effects: { bonds: 0.5, joy: 0.5 }, set: { mentoredTommy: true }, next: 'lunchTommy' },
        ],
      },
    },
    lunchCrew: {
      station: 'lunch', crew: 'lunch',
      say: [
        L('Dee', 'Earl, tell the pool story.', 'dee'),
        L('Earl', 'Client wanted a pool shaped like a guitar. Took me two days to dig the neck. Never learned to swim.', 'earl'),
        L('narrator', 'Everybody laughs. The tamales are gone in ten minutes, and nobody checks a phone.'),
      ],
      next: 'pour',
    },
    lunchDepth: {
      station: 'spot', crew: 'cab',
      say: [
        L('Earl', 'Grade stake says we\'re right on. Kick that floor. Hard, dry, undisturbed. That\'s what a footing wants.', 'earl'),
        L('me', 'And the soft spot by the front corner?'),
        L('Earl', 'Dug out and cleaned. Nothing loose under your footings.', 'earl'),
        L('narrator', 'You write the depths on the plans. The trench passes its inspection that afternoon.'),
      ],
      next: 'pour',
    },
    lunchTommy: {
      station: 'lunch', crew: 'lunch',
      say: [
        L('Tommy', 'How did you know you wanted to run jobs?', 'tommy'),
        L('me', 'I didn\'t. I just kept asking why we did things in that order. One day the answers were mine.'),
        L('Tommy', 'That\'s actually helpful.', 'tommy'),
        L('me', 'Keep asking. And learn to read plans. That\'s what moves you up.'),
      ],
      next: 'pour',
    },

    // ================================================================ week 2: footings
    pour: {
      scene: 'lotPour', station: 'pit', crew: 'pour', time: '7:00 AM', place: 'Lot 14, Week 2: footings',
      say: [
        L('narrator', 'Week 2. The trench passed inspection, the forms and rebar are set, and the truck is here.'),
        L('Rosa', 'Morning, Maya. I run the drum, you call the chute.', 'rosa'),
        L('Rosa', 'Fill from this end and keep it moving, so the pour stays one piece.', 'rosa'),
        L('me', 'Tommy, stay out of the form while it\'s flowing.'),
      ],
      task: c => T.pour(c),
      next: 'screed',
    },
    screed: {
      station: 'pit', crew: 'pour',
      say: [
        L('Rosa', 'Nice and full. Now we finish it.', 'rosa'),
        L('Rosa', 'People say concrete dries. It doesn\'t. Water and cement react and harden. Keep it damp and covered and it keeps getting stronger.', 'rosa'),
      ],
      task: c => T.screed(c),
      fact: { id: 'curing', title: 'Curing, not drying', text: 'Concrete hardens by hydration, a chemical reaction, not by drying out. It gains strength fastest early, often about 75 percent of its 28-day strength by day 7, and keeps gaining for months.', source: SRC.npca },
      onLeave: () => done('footing'),
      next: 'frame',
    },

    // ================================================================ week 4: framing
    frame: {
      scene: 'lotFrame', station: 'deck', crew: 'frame', time: '7:00 AM', place: 'Lot 14, Week 4: framing',
      onEnter: () => done('walls', 'deck'),
      say: [
        L('narrator', 'Week 4, Thursday. The foundation walls have cured, the sill plates are bolted down, and the floor deck is on.'),
        L('Dee', 'Half-inch anchor bolts, no more than six feet apart, one within a foot of every plate end. Checked them all.', 'dee'),
        L('me', 'And the sill is pressure-treated, since it sits on concrete. Good. Let\'s build the right side wall flat on the deck.'),
        L('me', 'Tommy, put the tape on a 2x4. It\'s really an inch and a half by three and a half. Learn that today and you\'ll never forget it.'),
      ],
      next: 'layout',
    },
    layout: {
      station: 'layout', crew: 'layout',
      say: [
        L('Tommy', 'Why 16 inches between studs?', 'tommy'),
        L('me', 'Sheathing and drywall come in 4 by 8 sheets. Sixteen goes into 48 three times, so every sheet edge lands on a stud.'),
      ],
      task: c => T.layout(c),
      next: 'hammer',
    },
    hammer: {
      station: 'hammer', crew: 'hammer',
      onEnter: () => {
        H.layPlates.visible = false; H.tape.visible = false; H.tapeCase.visible = false; for (const m of H.marks) m.visible = false;
        H.workWall.visible = true; H.wallRest.visible = false; H.topPlate2.visible = false; H.setWorkRaise(0);
      },
      say: [
        L('narrator', 'The plates are spread apart and the studs dropped on the marks.'),
        L('Dee', 'First couple by hand, boss. Show the kid how it\'s done.', 'dee'),
        L('me', 'Precut studs are 92 and five-eighths inches. With the plates, the wall comes out right around eight feet, with room for the drywall.'),
      ],
      task: c => T.hammer(c),
      onLeave: () => T.hammerCleanup(),
      next: 'gunSafety',
    },
    gunSafety: {
      station: 'hammer', crew: 'hammer',
      say: [L('Dee', 'Now the fast way: the framing nailer. Do your checks first, same as every time.', 'dee')],
      task: c => T.gunSafety(c),
      fact: { id: 'nailgun', title: 'Nail gun safety', text: 'Nail guns send about 37,000 people to emergency rooms each year. The injury risk is about twice as high with a contact trigger as with a full sequential trigger, which fires only when the nose is pressed first, then the trigger.', source: SRC.osha },
      onLeave: () => { H.glasses.visible = false; },
      next: 'gun',
    },
    gun: {
      station: 'hammer', crew: 'hammer',
      say: [L('me', 'Nose on the plate, squeeze, finger off. Two nails, next stud.')],
      task: c => T.gun(c),
      onLeave: () => { H.toolRest(); },
      next: 'raise',
    },
    raise: {
      station: 'raise', crew: 'raise',
      onEnter: () => { H.wallRest.visible = true; H.nails.forEach((n, i) => H.nailAt(i, 1)); H.gun.visible = false; H.hose.visible = false; },
      say: [
        L('narrator', 'Dee and Tommy nail off the rest of the wall, window and all, while you check it for square.'),
        L('Dee', 'Wall\'s ready. On your call.', 'dee'),
      ],
      task: c => T.raise(c),
      next: 'plumb',
    },
    plumb: {
      station: 'plumb', crew: 'plumb',
      onEnter: () => { H.setWorkRaise(1); H.workHolder.rotation.x = 0.035; H.level.visible = true; },
      say: [
        L('Tommy', 'It\'s up! Is it straight?', 'tommy'),
        L('me', 'Let\'s find out. Level on the end stud.'),
      ],
      task: c => T.plumb(c),
      onLeave: () => { H.workHolder.rotation.x = 0; H.topPlate2.visible = true; done('frame'); },
      next: 'quiz',
    },
    quiz: {
      scene: 'trailer', station: 'table', crew: 'quiz', time: '3:40 PM', place: 'Site trailer, Week 4',
      onEnter: () => { for (const c of trailer.cards) { c.visible = true; c.position.y = 0.78; c.material.color.setHex(0xffffff); } },
      say: [
        L('Tommy', 'I keep mixing up what comes when. Can you lay out the whole build for me?', 'tommy'),
        L('me', 'Watch. Every crew needs the one before it to finish.'),
      ],
      task: c => T.order(c),
      choice: {
        prompt: 'Quitting time. Dee asks if you\'re coming to softball. Sam texts about dinner. How do you spend the evening?',
        options: [
          { label: 'Garage shop: make something', hint: 'A small project for Biscuit.', effects: { joy: 1 }, set: { garage: true }, next: 'garage' },
          { label: 'Softball with friends', hint: 'Fresh air and a bat.', effects: { joy: 1, bonds: 0.5, energy: -0.5 }, set: { softball: true }, next: 'softball' },
          { label: 'Dinner with Sam', hint: 'Just the two of you.', effects: { bonds: 1, energy: 0.5 }, set: { dinner: true }, next: 'dinner' },
        ],
      },
      onLeave: () => { for (const c of trailer.cards) c.visible = false; },
    },

    // ================================================================ DAY 1 evening
    garage: {
      scene: 'garage', station: 'bench', crew: 'garage', time: '6:30 PM', place: 'Home, the garage',
      say: [
        L('narrator', 'Your own shop. No deadline, no inspector. Biscuit settles into the dog bed by the door.'),
        L('me', 'A sign for your bed, buddy. You\'re getting the good pine.'),
      ],
      task: c => T.cut(c),
      next: 'night',
    },
    softball: {
      scene: 'ballfield', station: 'plate', crew: 'softball', time: '6:45 PM', place: 'Rec field, softball',
      say: [
        X('Pat', () => (fl('walkedDog') ? 'Told you this morning! Batter up, Maya.' : 'Look who made it! Batter up, Maya.'), 'pat'),
        L('Jo', 'No pressure. Just the last inning, and we\'re down one.', 'jo'),
      ],
      task: c => T.bat(c),
      next: 'softball2',
    },
    softball2: {
      station: 'bench', crew: 'softball2',
      say: [
        X('narrator', () => (sc('softball') >= 0.85 ? 'Your last swing is still rolling in the outfield. The bench goes wild.' : 'You get a piece of the last one and run hard. It\'s enough to bring Luis home.')),
        L('Luis', 'Same time next week?', 'luis'),
        L('Dee', 'Only if the boss doesn\'t work us to death first.', 'dee'),
      ],
      next: 'night',
    },
    dinner: {
      scene: 'homePM', station: 'table', crew: 'dinner', time: '6:30 PM', place: 'Home',
      say: [
        L('Sam', 'Chili\'s ready. You smell like sawdust. Sit.', 'sam'),
        L('me', 'Four weeks of work in my head and one wall standing. It feels good.'),
        L('Sam', 'Tell me the part you\'re proudest of.', 'sam'),
        L('me', 'The wall went up plumb. And Tommy finally gets why we lay out 16 on center.'),
        X('Sam', () => (fl('breakfast') ? 'Breakfast and dinner together. Look at us.' : 'Thanks for coming home for this.'), 'sam'),
      ],
      next: 'night',
    },
    night: {
      scene: 'homePM', station: 'living', crew: 'night', time: '9:10 PM', place: 'Home',
      say: [
        X('narrator', () => (fl('garage') ? (sc('garage') >= 0.85 ? 'The bone sign came out clean. It now hangs over Biscuit\'s bed, and Sam says it stays.' : 'The bone sign is a little lopsided. Sam says that makes it look handmade, which it is.') : 'Your phone buzzes.')),
        X('narrator', () => (fl('garage') ? 'Your phone buzzes.' : 'It\'s Dee.')),
        L('Dee (text)', 'Fire pit at my place. Tommy\'s here, Earl\'s telling stories. Come by?'),
        L('Sam', 'Go if you want. Just remember the inspector is tomorrow, and the rain.', 'sam'),
      ],
      choice: {
        prompt: 'Dee\'s fire pit, or bed?',
        options: [
          { label: 'Go hang out with the crew', hint: 'A late night. Good stories.', effects: { bonds: 1, joy: 1, energy: -2 }, set: { lateNight: true }, next: 'crewNight' },
          { label: 'Stay in and get some sleep', hint: 'Tomorrow is big.', effects: { energy: 2 }, set: { earlyNight: true }, next: 'sleep' },
        ],
      },
    },
    crewNight: {
      scene: 'backyard', station: 'patio', crew: 'crewNight', time: '9:40 PM', place: 'Dee\'s backyard',
      say: [
        L('Dee', 'There\'s the boss! Grab a chair.', 'dee'),
        L('Earl', 'So the truck backs up, and the driver\'s dog jumps right into the chute. Swear on my machine.', 'earl'),
        X('Tommy', () => (fl('mentoredTommy') ? 'Hey, Maya. Thanks for lunch that day. I signed up for the plan-reading class.' : 'Is it true you framed a whole garage in the rain once?'), 'tommy'),
        L('me', 'One more story, then I\'m out. Inspector at ten.'),
        L('narrator', 'One more story turns into four. It\'s after midnight when you get home.'),
      ],
      next: 'day2',
    },
    sleep: {
      scene: 'homePM', station: 'bed', crew: 'sleep', time: '9:30 PM', place: 'Home',
      say: [
        L('narrator', 'You text Dee "next time" with a thumbs up. Biscuit is already snoring at the foot of the bed.'),
        L('me', 'Inspection, a wall to raise, and a storm. Lights out.'),
      ],
      next: 'day2',
    },

    // ================================================================ DAY 2
    day2: {
      scene: 'homeAM', station: 'kitchen', crew: 'day2', day: 2, time: '5:45 AM', place: 'Home',
      onEnter: () => ctx.audio.sfx('radio', { gain: 0.3 }),
      say: [
        X('narrator', () => (fl('lateNight') ? 'The alarm feels very loud. Four and a half hours of sleep.' : 'You wake up before the alarm, clear-headed.')),
        L('narrator', 'The weather radio says heavy rain and gusty wind by early afternoon.'),
        X('Sam', () => (fl('garage') ? 'Biscuit hasn\'t left that bed since you hung the sign.' : fl('dinner') ? 'Thanks for last night. Go get that inspection.' : fl('softball') ? 'Pat texted. Apparently you\'re a legend now.' : 'Coffee. Go.'), 'sam'),
        L('me', 'Inspector at ten. Last wall up before the rain. Wish us luck.'),
      ],
      next: 'brief',
    },
    brief: {
      scene: 'lotStorm', station: 'sDeck', crew: 'brief', time: '6:50 AM', place: 'Lot 14, Week 4, Friday',
      say: [
        L('narrator', 'Three walls are standing and braced. The back wall is framed flat on the deck, ready to raise. The sky to the west is going gray.'),
        L('Dee', 'Ruth comes at ten for the framing inspection. Rain by two. We can\'t do everything first.', 'dee'),
        X('Earl', () => (fl('crewLunch') ? 'I can stay till noon, then the machine moves across town. Brought tamales again, since the crew liked them.' : fl('checkedDepth') ? 'I can stay till noon, then the machine moves across town. That hole we walked is still dead level under all this.' : 'I can stay till noon. Then the machine has to move to a job across town.'), 'earl'),
        X('Tommy', () => (fl('mentoredTommy') ? 'I can run the tarps myself, Maya. I\'ve got this.' : 'What do we do first?'), 'tommy'),
      ],
      choice: {
        prompt: 'What comes first?',
        get options() {
          const o = [
            { label: 'Walk the frame before Ruth arrives', hint: 'Catch problems yourself.', effects: { skill: 0.5 }, set: { prewalk: true }, next: 'prewalk' },
            { label: 'Stage the last wall to raise', hint: 'Stop blocks, braces, crew ready.', set: { staged: true }, next: 'stageWall' },
            { label: 'Tarp and secure the lumber', hint: 'Protect the material from the rain.', set: { tarped: true }, next: 'tarpUp' },
          ];
          if (fl('mentoredTommy')) o.push({ label: 'Walk the frame, and let Tommy run the tarps', hint: 'Trust the apprentice.', effects: { bonds: 0.5 }, set: { prewalk: true, tarped: true }, next: 'prewalk' });
          return o;
        },
      },
    },
    prewalk: {
      station: 'front', crew: 'prewalk',
      say: [
        L('narrator', 'You walk the front wall stud by stud, the way an inspector would.'),
        L('me', 'Tommy, the stud left of the door. Somebody notched half of it out for a pipe. That\'s way past a quarter of a bearing stud.'),
        X('Tommy', () => (fl('tarped') ? 'Tarps are on. I\'ll swap that stud now.' : 'On it. Fresh stud, nailed off.'), 'tommy'),
      ],
      onLeave: () => { H.frontBad.visible = false; H.frontNotchFixed.visible = true; if (fl('tarped')) H.tarp.visible = true; },
      next: 'ruth',
    },
    stageWall: {
      station: 'last', crew: 'stage',
      say: [
        L('me', 'Stop blocks on the deck edge so the bottom plate can\'t kick out. Braces cut and leaning ready. Everybody knows their spot.'),
        L('Dee', 'Staged. When you say go, it goes up in one move.', 'dee'),
      ],
      next: 'ruth',
    },
    tarpUp: {
      station: 'sDeck', crew: 'tarp',
      onEnter: () => { H.tarp.visible = true; },
      say: [
        L('me', 'Lumber stack first. Soaked boards can twist as they dry, and we need them straight.'),
        L('Earl', 'Tarped and weighted. That\'s not going anywhere.', 'earl'),
      ],
      next: 'ruth',
    },
    ruth: {
      station: 'front', crew: 'ruth', time: '10:00 AM',
      onEnter: () => syncStorm(),
      say: [
        L('Ruth', 'Morning, Maya. Nothing gets covered until I sign, so let\'s see it.', 'ruth'),
        L('Ruth', 'Front wall first. Show me what you\'d catch.', 'ruth'),
      ],
      task: c => T.inspectFront(c, fl('prewalk')),
      next: 'ruthBack',
    },
    ruthBack: {
      station: 'back', crew: 'ruthBack',
      say: [L('Ruth', 'Now the one still on the deck. Easier to fix it flat than standing.', 'ruth')],
      task: c => T.inspectBack(c),
      next: 'ruthSign',
    },
    ruthSign: {
      station: 'back', crew: 'ruthBack',
      say: [
        X('Ruth', () => (fl('prewalk') ? 'You\'d already caught that notch. That\'s what I like to see.' : 'Replace that notched stud, and move the drifted one back on layout.'), 'ruth'),
        X('Ruth', () => (fl('checkedDepth') ? 'Then add the missing top plate, with splices offset at least 24 inches. Your footing depth notes from week one were clean, by the way. Do that, and I\'ll sign.' : 'Then add the missing top plate, with splices offset at least 24 inches. Do that, and I\'ll sign the card before I go.'), 'ruth'),
        L('narrator', 'Twenty minutes and a handful of nails later, the fixes are in. Ruth signs the card.'),
      ],
      onLeave: () => { H.topFix.visible = true; H.frontBad.visible = false; H.frontNotchFixed.visible = false; H.frontGood.visible = true; done('inspect'); },
      next: 'last',
    },
    last: {
      station: 'last', crew: 'last', time: '1:10 PM',
      onEnter: () => { ctx.audio.sfx('thunder-soft', { gain: 0.4 }); },
      say: [
        L('narrator', 'The wind is picking up. The first drops tap on the deck.'),
        X('Dee', () => (fl('staged') ? 'Blocks are set. On your count.' : 'Stop blocks down, quick! Okay. On your count.'), 'dee'),
        X('me', () => (mt('energy') < 4 ? 'Okay. Breathe. Steady hands.' : 'Lift on three. One, two, three!')),
      ],
      task: c => T.raiseLast(c, {
        wander: 0.025 + (fl('staged') ? 0 : 0.035) + (mt('energy') < 4 ? 0.035 : 0),
        seconds: fl('staged') ? 5 : 6.5,
      }),
      onLeave: () => { playAll(['dee', 'tommy', 'earl'], 'idle'); H.back.setRaise(1); },
      next: s => (s.meters.energy >= 4 || s.flags.staged ? 'raised' : 'raisedHard'),
    },
    raised: {
      station: 'last', crew: 'last',
      say: [
        X('narrator', () => (sc('last') >= 0.85 ? 'The wall rises in one smooth arc and lands right on the line. Dee has the braces on before anyone can say a word.' : 'It wobbles near the top, but four sets of hands bring it home.')),
        L('Earl', 'That\'s a house now. Four walls.', 'earl'),
      ],
      onLeave: () => done('raise'),
      next: 'weather',
    },
    raisedHard: {
      station: 'last', crew: 'last',
      say: [
        L('narrator', 'Halfway up, a gust catches the wall and it leans hard. Earl and Dee throw their weight into it.'),
        L('Earl', 'Got it! Hold it there. Hold it...', 'earl'),
        L('me', 'Brace! Now!'),
        L('narrator', 'The brace goes on. Your hands are shaking a little. The wall stands.'),
      ],
      onLeave: () => done('raise'),
      next: 'weather',
    },
    weather: {
      scene: 'lotRain', station: 'sDeck', crew: 'weather', time: '2:05 PM', place: 'Lot 14, the storm',
      onEnter: () => { H.tarp.visible = fl('tarped'); ctx.audio.sfx('thunder-soft', { gain: 0.5 }); },
      say: [
        L('narrator', 'Right on time, the rain comes in sideways.'),
        X('Dee', () => (fl('tarped') ? 'Lumber\'s dry under the tarp. Good call this morning.' : 'The lumber stack got soaked. We\'ll spread it out to dry. It costs us a day.'), 'dee'),
        L('Earl', 'Everybody off the ladders while it\'s slick. Nobody climbs in this.', 'earl'),
      ],
      onLeave: () => done('dry'),
      next: 'andre',
    },
    andre: {
      station: 'sDeck', crew: 'andre',
      say: [
        L('Andre', 'Hey! Andre, electrical. I\'m on this house next. Had to see the frame before I start rough-in next week.', 'andre'),
        L('me', 'It\'s yours once the roof is on. Drill clean holes for me.'),
        L('Andre', 'Always. I know the rules on holes and notches.', 'andre'),
      ],
      fact: { id: 'notch', title: 'Holes and notches', text: 'In a load-bearing stud, a notch can take up to 25 percent of the stud\'s depth, and a drilled hole up to 40 percent of its width, at least 5/8 inch from the edge.', source: SRC.jlcWall },
      next: 'home2',
    },
    home2: {
      scene: 'homePM', station: 'living', crew: 'home2', time: '7:30 PM', place: 'Home',
      say: [
        L('Sam', 'You\'re soaked. Towel\'s by the door. Well?', 'sam'),
        X('me', () => (sc('last') >= 0.55 ? 'Four walls standing. Ruth signed. Andre starts rough-in next week. It\'s a house now.' : 'The last wall fought me, but it stands. Ruth signed. Andre starts rough-in next week.')),
        X('Sam', () => (fl('lateNight') ? 'Then tonight you sleep. No fire pits.' : 'Biscuit wants to hear the whole thing.'), 'sam'),
      ],
      next: 'epilogue',
    },
    epilogue: {
      scene: 'lotDone', station: 'lawn', crew: 'epilogue', time: '5:30 PM', place: 'Lot 14, seven months later',
      say: [
        L('narrator', 'Seven months later.'),
        L('Kim', 'We wanted the person who built it to be here when we got the keys.', 'kim'),
        L('Ben', 'Somebody told us you squared the very first corner yourself.', 'ben'),
        L('me', 'Six, eight, ten. Every house starts with that triangle.'),
      ],
      fact: { id: 'timeline', title: 'How long a house takes', text: 'A built-for-sale U.S. house took an average of 7.4 months from permit to completion in 2025. Framing averages about 3.7 weeks; interior finishes take the longest, about 6.4 weeks.', source: SRC.nahb },
      end: true,
    },
  };
}
