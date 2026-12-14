// Electrician life: the story. Andre Williams, 27, journeyman electrician with Brightline Electric.
// Day 1: a service call at Gene Porter's garage, then rough-in at Lot 14 with Maya Torres's crew. Day 2: the rough
// inspection. Facts come from research/D-careers.md section 11 (BLS, OSHA, Fine Homebuilding).

const SRC = {
  bls: 'U.S. Bureau of Labor Statistics, Occupational Outlook Handbook: Electricians (bls.gov/ooh/construction-and-extraction/electricians.htm)',
  osha: 'OSHA, Lockout/Tagout eTool: Application of Energy Control (osha.gov/etools/lockout-tagout)',
  fh: 'Fine Homebuilding, "Wiring a Duplex Receptacle," 2021 (finehomebuilding.com)',
};

export function makeBeats(env) {
  const { ctx, T } = env;
  const st = () => ctx.state || { flags: {}, meters: { energy: 6, skill: 3, bonds: 5, joy: 5 }, scores: {} };
  const fl = k => !!(st().flags && st().flags[k]);
  const mt = (k, d = 5) => { const m = st().meters; return m && Number.isFinite(m[k]) ? m[k] : d; };
  const sc = (id, d = 0.8) => { const s = st().scores; return s && Number.isFinite(s[id]) ? s[id] : d; };
  const L = (who, text, actor) => ({ who, text, actor });
  const X = (who, fn, actor) => ({ who, actor, get text() { return fn(); } });

  return {
    // ================================================================ DAY 1 morning: home
    wake: {
      scene: 'aptAM', station: 'kitchen', day: 1, time: '6:15 AM', place: 'Home',
      say: [
        L('narrator', 'Monday, 6:15 AM. You are Andre Williams, journeyman electrician with Brightline Electric. A service call first, then rough-in on a new house.'),
        L('Tasha', 'Coffee\'s fresh. You\'re on that new house today?', 'Tasha'),
        L('me', 'After a dead circuit in somebody\'s garage. Ray\'s meeting me there at seven-thirty.'),
        L('Jalen', 'Andre. Andre. Do you know anything about circuits? Asking for a worksheet.', 'Jalen'),
      ],
      choice: {
        prompt: 'Forty minutes before you need to leave.',
        options: [
          { label: 'Help Jalen with his circuits homework', hint: 'Series and parallel. Your home turf.', effects: { bonds: 1 }, set: { homework: true }, traits: { people: 0.5 }, next: 'homework' },
          { label: 'Sit down to breakfast with Tasha', hint: 'Eggs and a real conversation.', effects: { energy: 1, joy: 0.5 }, next: 'breakfast' },
          { label: 'Head out early to sort the van', hint: 'Get the job bag ready while it\'s quiet.', effects: { skill: 0.5, bonds: -0.5 }, set: { earlyVan: true }, next: 'earlyVan' },
        ],
      },
    },
    homework: {
      station: 'table',
      say: [
        L('Jalen', 'Why does one bulb going out kill the whole string in series, but not in parallel?', 'Jalen'),
        L('me', 'In series there\'s one path. Break it anywhere, and everything after it stops. Parallel gives every bulb its own path.'),
        L('Jalen', 'So it\'s like one road versus a bunch of roads.', 'Jalen'),
        L('me', 'Exactly like that. Draw it the way you just said it.'),
        L('Tasha', 'Look at you two. Go, or you\'ll be late. I\'ve got him.', 'Tasha'),
      ],
      next: 'van',
    },
    breakfast: {
      station: 'table',
      say: [
        L('narrator', 'Jalen grabs his worksheet and runs for the bus. Tasha slides a plate of eggs across the table.'),
        L('Tasha', 'Sit for ten minutes. The garage will still be broken at seven-thirty.', 'Tasha'),
        L('me', 'Fair. What\'s your day?'),
        L('Tasha', 'Two meetings and a deadline. Dinner somewhere this week? A real one, not a sandwich in the van.', 'Tasha'),
        L('me', 'Deal. I\'ll find us a spot.'),
      ],
      next: 'van',
    },
    earlyVan: {
      scene: 'street', station: 'van', time: '7:05 AM', place: 'Gene Porter\'s house',
      say: [
        L('narrator', 'You pull into the customer\'s driveway twenty-five minutes early. The street is quiet, and the van doors are open.'),
        L('me', 'Bins straight, labels facing out. Ray will notice.'),
      ],
      next: 'van',
    },
    van: {
      scene: 'street', station: 'drive', time: '7:30 AM', place: 'Gene Porter\'s house',
      say: [
        X('Ray', () => (fl('earlyVan') ? 'You beat me here, and the shelves are straight. Who are you, and what did you do with Andre?' : 'Morning. Coffee\'s in the truck. Grab what we need and let\'s go meet Gene.'), 'Ray'),
        L('Ray', 'Two outlets in his garage died Saturday. Breaker never tripped. What goes in the bag?', 'Ray'),
      ],
      next: 'bag',
    },
    bag: {
      station: 'van',
      task: c => T.van(c),
      fact: { id: 'tools', title: 'Tools of the trade', text: 'Electricians use hand tools such as conduit benders, screwdrivers, wire strippers, drills and saws, plus test equipment: ammeters, voltmeters, multimeters, thermal scanners and cable testers.', source: SRC.bls },
      next: 'gene',
    },

    // ================================================================ DAY 1 work: the dead circuit
    gene: {
      scene: 'garage', station: 'door', time: '7:45 AM', place: 'Gene Porter\'s garage',
      say: [
        L('Gene', 'Come on in. The two outlets over my bench quit Saturday. The freezer\'s fine, thank goodness.', 'Gene'),
        L('Gene', 'I flipped the breaker off and on like the internet said. Nothing.', 'Gene'),
        L('Ray', 'Good that you stopped there. Andre\'s got this one. I\'m watching.', 'Ray'),
        L('narrator', 'This life shows a simplified overview of the trade, not instructions. Home electrical work should be done by a licensed electrician.'),
      ],
      next: 'loto',
    },
    loto: {
      station: 'panel',
      say: [
        L('Ray', 'Before your hands go anywhere near that box, prove it\'s dead. In order.', 'Ray'),
      ],
      task: c => T.loto(c),
      fact: { id: 'loto', title: 'Lockout, in order', text: 'OSHA\'s energy-control steps go in order: prepare and identify the energy source, shut it off, isolate it and put on a lock or tag, deal with any stored energy, then verify that it is really off.', source: SRC.osha },
      next: 'trouble',
    },
    trouble: {
      station: 'device',
      onEnter: () => { const m = env.refs.garage.meter; if (m.userData.setReading) m.userData.setReading('OL'); },
      say: [
        L('narrator', 'With the breaker locked off, you pull both outlets out of their boxes. On the meter\'s continuity setting, the white neutral path reads OL: open.'),
        L('Ray', 'The break is right here somewhere. Look before you poke.', 'Ray'),
      ],
      task: c => T.trouble(c),
      next: 'wire',
    },
    wire: {
      station: 'device',
      say: [
        L('me', 'That outlet cooked a little. It\'s getting replaced, and every wire goes under a screw this time.'),
        L('Ray', 'Show me you remember which screw takes which wire.', 'Ray'),
      ],
      task: c => T.wire(c),
      fact: { id: 'colors', title: 'Brass, silver, green', text: 'On a receptacle, brass screws take the hot wire, silver takes the neutral, and green takes the ground. The ground goes on first and the hot goes on last. Taking one apart runs the other way: hot off first, ground off last.', source: SRC.fh },
      next: 'powerup',
    },
    powerup: {
      station: 'wide',
      say: [
        X('Ray', () => (sc('wire') >= 0.85 ? 'Clean. Each wire wraps clockwise, so tightening the screw pulls it in instead of pushing it out.' : 'Took you a couple of tries. Next time, ground first, hot last, every time. And wrap clockwise, so the screw pulls the wire in.'), 'Ray'),
        L('narrator', 'Device in, plate on. You take off your lock and tag, switch the breaker back on, and test the outlet. Power.'),
        L('Gene', 'Would you look at that. My radio\'s back. You fellas want a donut for the road?', 'Gene'),
        L('me', 'Never said no to a donut, Mr. Porter.'),
      ],
      next: 'site',
    },

    // ================================================================ DAY 1 work: rough-in at Lot 14
    site: {
      scene: 'frame', station: 'entry', time: '11:40 AM', place: 'Lot 14, rough-in',
      say: [
        L('Maya', 'There he is. Roof\'s on, like I promised. The house is all yours.', 'Maya'),
        L('me', 'Straight walls and plumb studs. You make my job easy.'),
        L('Maya', 'Ruth from the county comes tomorrow at ten for your rough inspection. Kitchen counter circuit in today?', 'Maya'),
        L('Ray', 'Then we eat, and we pull cable.', 'Ray'),
      ],
      next: 'lunch',
    },
    lunch: {
      station: 'lunch', time: '12:00 PM',
      say: [
        L('narrator', 'Lunch on a bench made from leftover studs. Maya\'s crew is already halfway through their sandwiches.'),
        L('Tommy', 'Are those donuts? Okay, the electricians can stay.', 'Tommy'),
        L('Dee', 'Tommy, you\'d let anybody stay for a donut.', 'Dee'),
      ],
      choice: {
        prompt: 'Thirty minutes of lunch.',
        options: [
          { label: 'Ask Ray about getting your master license', hint: 'He has been doing this for thirty years.', effects: { skill: 0.5 }, set: { askedRay: true }, traits: { focus: 0.5 }, next: 'lunchRay' },
          { label: 'Eat with Maya\'s crew', hint: 'Trade stories with the carpenters.', effects: { bonds: 1, joy: 0.5 }, set: { crewLunch: true }, traits: { people: 1 }, next: 'lunchCrew' },
          { label: 'Take ten quiet minutes', hint: 'Eat, stretch, rest your knees.', effects: { energy: 1 }, traits: { calm: 0.5 }, next: 'lunchRest' },
        ],
      },
    },
    lunchRay: {
      say: [
        L('me', 'Ray, what did it take for you? The master license.'),
        L('Ray', 'Years in the field first, same as you. Then a lot of nights with the code book, and the exam. And the learning never stops after.', 'Ray'),
        L('Ray', 'There\'s a prep class at the trade school on Monday nights. Tonight, matter of fact. Go once. See if it fits.', 'Ray'),
      ],
      fact: { id: 'apprentice', title: 'How electricians train', text: 'Most electricians learn in a 4- or 5-year apprenticeship, with about 2,000 hours of paid on-the-job training each year plus classroom time. Most states require a license exam, and electricians take continuing education.', source: SRC.bls },
      next: 'pull',
    },
    lunchCrew: {
      say: [
        L('Dee', 'So what\'s the worst thing you\'ve found inside a wall?', 'Dee'),
        L('me', 'A raccoon. Alive. Very upset about my flashlight.'),
        L('Tommy', 'Okay, I\'m sticking with framing.', 'Tommy'),
        L('Maya', 'Every builder in town is short an electrician. You\'ll never be bored, Andre.', 'Maya'),
      ],
      fact: { id: 'outlook', title: 'A growing trade', text: 'Electrician jobs are projected to grow 9 percent from 2025 to 2035, much faster than average, with about 72,700 openings a year.', source: SRC.bls },
      next: 'pull',
    },
    lunchRest: {
      station: 'lunch',
      say: [
        L('narrator', 'The crew heads off to the food truck. You keep the bench to yourself, stretch your back, and let your knees forget the morning.'),
        L('me', 'Okay. Ready to crawl around some more.'),
      ],
      next: 'pull',
    },
    pull: {
      station: 'kitchen', time: '1:00 PM',
      say: [
        X('Ray', () => (fl('lunchRest') || mt('energy') >= 6 ? 'We marked the boxes and drilled the studs last week. Pull the counter run, and staple it as you go.' : 'We marked the boxes and drilled the studs last week. Pull the counter run, and staple it as you go. Slow is fine.'), 'Ray'),
      ],
      task: c => T.pull(c),
      next: 'panelTask',
    },
    panelTask: {
      station: 'panel',
      say: [
        L('Ray', 'Now the breakers. The schedule on the stud says what goes where. Don\'t guess. Read it.', 'Ray'),
      ],
      task: c => T.panel(c),
      next: 'wrap',
    },
    wrap: {
      station: 'entry', time: '4:30 PM',
      say: [
        X('Ray', () => (sc('panelTask') >= 0.85 && sc('pull') >= 0.55 ? 'Every breaker right where the schedule says. That\'s a good day.' : 'Good day. Check the schedule twice next time, and it\'s a great one.'), 'Ray'),
        L('Maya', 'Looks great in here. See you tomorrow at ten for Ruth.', 'Maya'),
        L('narrator', 'Your phone buzzes. Kev: "Hoops at six?" The trade school: "Master exam prep, tonight, Room 112." Tasha: a heart and a restaurant link.'),
      ],
      choice: {
        prompt: 'Quitting time. How do you spend the evening?',
        options: [
          { label: 'Pickup basketball with Kev and the guys', hint: 'Fresh air and some trash talk.', effects: { joy: 1, energy: -0.5 }, set: { hoops: true }, traits: { people: 0.5 }, next: 'hoops' },
          { label: 'Night class for the master license', hint: 'Exam prep at the trade school.', effects: { skill: 1, energy: -0.5 }, set: { nightClass: true }, traits: { focus: 1 }, next: 'nightclass' },
          { label: 'Date night with Tasha', hint: 'The little bistro on Fifth.', effects: { bonds: 1, joy: 1 }, set: { dateNight: true }, traits: { people: 0.5 }, next: 'date' },
        ],
      },
    },

    // ================================================================ DAY 1 evening
    hoops: {
      scene: 'court', station: 'line', time: '6:10 PM', place: 'Ellis Park courts',
      say: [
        L('Kev', 'There he is! You smell like sawdust, man.', 'Kev'),
        L('Omar', 'Five free throws to pick teams. No excuses about your knees.', 'Omar'),
      ],
      task: c => T.hoops(c),
      next: 'hoopsDone',
    },
    hoopsDone: {
      station: 'side',
      say: [
        X('Kev', () => (sc('hoops') >= 0.85 ? 'Five for five? You\'re on my team. Forever.' : sc('hoops') >= 0.55 ? 'Not bad. You\'re with me and Benny.' : 'You\'re on Omar\'s team. Sorry, Omar.'), 'Kev'),
        L('narrator', 'Two games to eleven under the streetlights. Your legs will remember this tomorrow, in a good way.'),
      ],
      next: 'night',
    },
    nightclass: {
      scene: 'classroom', station: 'board', time: '6:30 PM', place: 'Trade school, Room 112',
      say: [
        L('Ms. Okafor', 'Welcome back, everybody. And a new face. Andre, right? Warm-up first. The stages of a new-house wiring job are on the board, out of order.', 'Ms. Okafor'),
      ],
      task: c => T.nightClass(c),
      next: 'classDone',
    },
    classDone: {
      station: 'seat',
      say: [
        X('Ms. Okafor', () => (sc('nightclass') >= 0.85 ? 'Perfect order. You\'ve clearly lived it.' : 'Close. Rough inspection always comes before trim-out. Remember that one.'), 'Ms. Okafor'),
        L('Ms. Okafor', 'Now open your code books. Two hours of load calculations, everyone.', 'Ms. Okafor'),
      ],
      fact: { id: 'pay', title: 'What electricians earn', text: 'The median pay for electricians was $63,190 a year, or $30.38 an hour, in May 2025. The top 10 percent earned more than $108,510.', source: SRC.bls },
      next: 'night',
    },
    date: {
      scene: 'bistro', station: 'table', time: '7:00 PM', place: 'Lucia\'s Bistro',
      say: [
        L('Tasha', 'You found us a real place. With tablecloths.', 'Tasha'),
        L('me', 'I promised no sandwiches in the van.'),
        L('Tasha', 'So tell me. Did the garage man\'s radio come back on?', 'Tasha'),
        L('me', 'Loud and clear. He tried to pay us in donuts.'),
        L('Tasha', 'Smart man. Inspection tomorrow, right? You\'ll be great. You always check everything twice.', 'Tasha'),
      ],
      next: 'night',
    },

    // ================================================================ DAY 1 night
    night: {
      scene: 'aptPM', station: 'couch', time: '10:15 PM', place: 'Home',
      say: [
        L('Jalen', 'One game? One. I\'ve been practicing.', 'Jalen'),
        L('Tasha', 'Inspection tomorrow. Just saying.', 'Tasha'),
      ],
      choice: {
        prompt: 'Rough inspection at ten tomorrow.',
        options: [
          { label: 'Lights out', hint: 'A full night of sleep.', effects: { energy: 2 }, traits: { calm: 0.5 }, next: 'sleep' },
          { label: 'One game with Jalen', hint: 'It will not be one game.', effects: { bonds: 1, joy: 1, energy: -1.5 }, set: { lateNight: true }, next: 'gameNight' },
          { label: 'Read up on rough-in rules', hint: 'An hour with the code book.', effects: { skill: 0.5, energy: 0.5 }, set: { codeBook: true }, traits: { focus: 0.5 }, next: 'codeBook' },
        ],
      },
    },
    sleep: {
      say: [
        L('me', 'Rain check, Jalen. Saturday, you and me.'),
        L('narrator', 'You are asleep before Tasha turns off the lamp.'),
      ],
      next: 'd2wake',
    },
    gameNight: {
      say: [
        L('Jalen', 'Rematch. Best of five. Best of seven!', 'Jalen'),
        L('narrator', 'It is not one game. It is 12:40 AM when you finally put the controller down.'),
      ],
      next: 'd2wake',
    },
    codeBook: {
      say: [
        L('narrator', 'You curl up with the code book and an hour of reading about boxes, cable support and grounding. Then sleep comes easy.'),
        L('Tasha', 'You\'re studying for a test you\'re not even taking tomorrow.', 'Tasha'),
        L('me', 'Ruth is the test. Ruth is always the test.'),
      ],
      next: 'd2wake',
    },

    // ================================================================ DAY 2: the rough inspection
    d2wake: {
      scene: 'aptAM', station: 'kitchen', day: 2, time: '6:20 AM', place: 'Home',
      say: [
        X('narrator', () => (mt('energy') >= 6 ? 'Tuesday. You wake up before the alarm, rested and clear.' : mt('energy') >= 4 ? 'Tuesday. The alarm goes off. You feel okay.' : 'Tuesday. The alarm feels personal. Your eyes are full of sand.')),
        X('Jalen', () => (fl('homework') ? 'I drew the roads thing on my worksheet. Ms. Reyes put a star on it.' : fl('lateNight') ? 'I beat you four games to three. Just so it\'s on the record.' : 'Good luck with the inspection lady.'), 'Jalen'),
        X('Tasha', () => (fl('dateNight') ? 'Last night was perfect. Go pass your inspection.' : fl('nightClass') ? 'How was class? Tell me tonight. Go get your inspection.' : 'Go get it. Text me when Ruth signs.'), 'Tasha'),
      ],
      next: 'd2site',
    },
    d2site: {
      scene: 'frame', station: 'entry', time: '7:30 AM', place: 'Lot 14',
      say: [
        X('Ray', () => (fl('askedRay') ? 'Morning. You think more about that prep class? Later. Today, Ruth.' : 'Morning. Ruth\'s at ten. We walk every wall before she does.'), 'Ray'),
        X('Maya', () => (fl('crewLunch') ? 'Dee says she wants to hear the rest of the raccoon story. After Ruth.' : 'Framing passed last week. Your turn, Andre.'), 'Maya'),
        L('Ray', 'Nobody rushes. We find our own mistakes before she does. That\'s the whole trick.', 'Ray'),
      ],
      fact: { id: 'hazards', title: 'A careful trade', text: 'Electricians often work in cramped spaces, kneel, and work at heights. The job carries risks of shocks, falls and burns, which can be fatal, so safety comes first.', source: SRC.bls },
      next: s => (s.flags.lateNight || s.meters.energy < 4 ? 'd2coffee' : 'd2ready'),
    },
    d2coffee: {
      say: [
        L('Ray', 'You look like you played video games until one in the morning.', 'Ray'),
        L('me', 'Twelve-forty. My brother cheats.'),
        L('Ray', 'Coffee\'s in the truck. Then take it slow. Tired hands are why we check twice.', 'Ray'),
      ],
      effects: { energy: 0.5 },
      next: 'prewalk',
    },
    d2ready: {
      say: [
        L('Ray', 'You look sharp today. Good. Start with the dining room wall. Tell me what you see.', 'Ray'),
      ],
      next: 'prewalk',
    },
    prewalk: {
      station: 'dining',
      say: [
        X('me', () => (fl('codeBook') ? 'I read about this last night. Boxes flush, cable stapled, grounds made up. Let\'s see.' : 'Okay. Every box, every cable, every ground.')),
      ],
      task: c => T.prewalk(c),
      next: 'fixbox',
    },
    fixbox: {
      station: 'dining',
      say: [
        L('Ray', 'I\'ll staple that loop and you make up the grounds after. First, set that box straight. I\'ll hold it.', 'Ray'),
        X('me', () => (mt('energy') < 4 ? 'Okay. Breathe. Steady hands.' : 'Flush with the stud. Got it.')),
      ],
      task: c => T.fixbox(c),
      next: 'ruthArrive',
    },
    ruthArrive: {
      station: 'entry', time: '10:00 AM',
      say: [
        L('narrator', 'The loop is stapled, the grounds are joined, and the box sits flush. At ten sharp, a county truck pulls up.'),
        L('Ruth', 'Morning, Ray. Andre. I hear you\'re the one who wired this. Walk me through it.', 'Ruth'),
        X('narrator', () => (sc('prewalk') >= 0.85 ? 'You walk her through every room. She checks boxes, staples and grounds, and finds nothing to write down.' : 'You walk her through every room. She checks boxes, staples and grounds, and writes down one small note about a staple.')),
      ],
      next: 'ruthQ',
    },
    ruthQ: {
      station: 'entry',
      say: [
        L('Ruth', 'One question, since you\'re the one I\'ll see again. Once I sign this rough inspection, what comes next for your crew in here?', 'Ruth'),
      ],
      choice: {
        prompt: 'What comes after the rough inspection?',
        options: [
          { label: 'Trim-out: devices and fixtures, then test every circuit', get hint() { return fl('nightClass') ? 'Last night\'s board, card six.' : 'The finish work.'; }, effects: { skill: 0.5 }, set: {}, traits: { focus: 0.5 }, next: 'ruthRight' },
          { label: 'Pull the rest of the cable', hint: 'More rough-in.', next: 'ruthWrong1' },
          { label: 'Turn on every breaker and call it done', hint: 'Power up the house.', next: 'ruthWrong2' },
        ],
      },
    },
    ruthRight: {
      say: [
        L('Ruth', 'That\'s right. Walls get closed up, then you come back for trim-out, and every circuit gets tested.', 'Ruth'),
      ],
      next: 'ruthDone',
    },
    ruthWrong1: {
      say: [
        L('Ruth', 'All the cable should already be in. That\'s what I just looked at.', 'Ruth'),
        L('me', 'Right. Trim-out next: devices and fixtures. Then we test every circuit.'),
        L('Ruth', 'There you go. Nerves. Happens to everyone.', 'Ruth'),
      ],
      next: 'ruthDone',
    },
    ruthWrong2: {
      say: [
        L('Ruth', 'Not yet. Devices and fixtures go in at trim-out first, and then each circuit gets tested.', 'Ruth'),
        L('me', 'You\'re right. Trim-out, then testing. I know that.'),
        L('Ray', 'He does. He\'s just excited.', 'Ray'),
      ],
      next: 'ruthDone',
    },
    ruthDone: {
      station: 'entry',
      say: [
        X('Ruth', () => (sc('prewalk') >= 0.85 && sc('fixbox') >= 0.55 ? 'Clean work. Approved. Tag goes by the panel.' : 'Fix that staple before the drywall goes up. Otherwise, clean work. Approved.'), 'Ruth'),
        L('Ray', 'Told you. Nobody rushes, and nobody gets hurt.', 'Ray'),
        X('Maya', () => (mt('bonds') >= 7 ? 'Drywall crew Monday. Andre, you\'re buying the donuts this time.' : 'Drywall crew Monday. Nice work, Andre.'), 'Maya'),
      ],
      next: 'home2',
    },
    home2: {
      scene: 'aptPM', station: 'couch', time: '6:30 PM', place: 'Home',
      say: [
        L('Tasha', 'Well? You didn\'t text.', 'Tasha'),
        L('me', 'Approved. Ruth signed it. Ray even smiled. A little.'),
        X('Jalen', () => (fl('homework') ? 'Can you help me with the next worksheet? It\'s about resistors.' : 'Does that mean you\'re rich now?'), 'Jalen'),
        X('me', () => closingLine()),
      ],
      end: true,
    },
  };

  function closingLine() {
    if (fl('nightClass')) return 'Next Monday I\'m going back to that class. Master electrician. Give me a couple of years.';
    if (fl('dateNight')) return 'Same place next month, Tasha? My treat again.';
    if (fl('hoops')) return 'Kev says I owe him a rematch Thursday. My knees disagree.';
    return 'Tonight, I\'m sleeping. Tomorrow, another house.';
  }
}

export function closing(s) {
  const f = (s && s.flags) || {}, m = (s && s.meters) || {}, sc = (s && s.scores) || {};
  const work = (sc.prewalk ?? 0.8) >= 0.55 ? 'You found your own mistakes before the inspector did, and Lot 14 passed its rough inspection.' : 'Ruth found a small note to fix, and Lot 14 still passed its rough inspection.';
  const home = f.homework ? 'You made time for Jalen\'s worksheet, and he still talks about the one-road, many-roads idea.'
    : f.earlyVan ? 'You got to work early and kept the van in order, and Ray noticed.'
      : 'You started the day at the table with Tasha.';
  const eve = f.nightClass ? ' You took the first step toward a master license.'
    : f.dateNight ? ' You kept your promise of a real dinner.'
      : f.hoops ? ' You kept a little time for the court and your friends.' : '';
  const rest = f.lateNight ? ' The late game with your brother cost you some sleep, and you worked carefully because of it.' : (m.energy ?? 5) >= 6 ? ' You slept well, and it showed in steady hands.' : '';
  return `${work} ${home}${eve}${rest}`;
}
