// Daniel Kim, 29, third-grade teacher in Room 12: a school day, an evening, and family night the next day.
// Facts come from research/D-careers.md section 6 (BLS Occupational Outlook Handbook, CSUN on Hunter lesson design, LINCS on gradual release).
import { buildAll } from './scenes.js';
import { buildSetupItems, makeTasks } from './tasks.js';

const SRC = {
  bls: 'U.S. Bureau of Labor Statistics, Occupational Outlook Handbook: Kindergarten and Elementary School Teachers (bls.gov/ooh/education-training-and-library/kindergarten-and-elementary-school-teachers.htm)',
  csun: 'California State University, Northridge: Lesson Design (Madeline Hunter) (csun.edu/science/ref/plans/lesson_design_hunter.html)',
  lincs: 'LINCS, U.S. Department of Education: Gradual Release of Responsibility (lincs.ed.gov/federal-initiatives/teal/guide/gradrelease)',
};
const say = (who, text, actor = null, anim) => ({ who, text, actor, anim });
const me = text => ({ who: 'me', text });
const nar = text => ({ who: 'narrator', text });

export default {
  async build(ctx) {
    const W = await buildAll(ctx);
    const { scenes, refs, R, cast } = W;
    W.setup = buildSetupItems(refs.classroom);
    const TK = makeTasks(ctx, W);
    const st = () => ctx.state;
    const flag = k => !!(st() && st().flags[k]);
    const meter = k => (st() && st().meters ? st().meters[k] : 5);
    if (ctx.progress) ctx.progress(0.96);

    const beats = {
      // ================================================================ DAY 1: morning at home
      wake: {
        scene: 'home', station: 'kitchen', day: 1, time: '6:40 AM', place: 'Home',
        say: [
          nar('Tuesday. You share a rented house with Jordan, your friend since college. Today is Jordan\'s turn to cook.'),
          say('Jordan', 'Morning, Mr. Kim. Eggs in five. Big day?', 'jordan'),
          me('Fractions. Twenty-four third graders and a tub of fraction tiles. Then band practice tonight, and family night tomorrow.'),
          say('Jordan', 'So, a normal Tuesday for you.', 'jordan'),
        ],
        choice: {
          prompt: 'How do you start the day?',
          options: [
            { label: 'Sit down for breakfast with Jordan', hint: 'Rest and a friend', effects: { energy: 1, bonds: 1 }, set: { breakfast: true }, next: 'breakfast' },
            { label: 'Play the new riff before work', hint: 'Joy', effects: { joy: 1 }, set: { riff: true }, next: 'riff' },
            { label: 'Head in early to set up the room', hint: 'Ready, but tired', effects: { energy: -1, skill: 1 }, set: { early: true }, next: 'early' },
          ],
        },
      },
      breakfast: {
        station: 'table',
        say: [
          say('Jordan', 'Okay, teach me. What is a fraction, for an eight-year-old?', 'jordan'),
          me('A whole thing, cut into equal parts. The equal part is the whole trick.'),
          say('Jordan', 'Equal parts. That is why I always cut the pizza.', 'jordan'),
        ],
        next: 'arrive',
      },
      riff: {
        station: 'living',
        say: [
          nar('You pick up your guitar and play the new riff twice through. It still sounds good in daylight.'),
          say('Jordan', 'That one is going to be a song. Play it for Rae and Marco tonight.', 'jordan'),
        ],
        next: 'arrive',
      },
      early: {
        scene: 'classroom', station: 'setup', time: '7:05 AM', place: 'Room 12',
        say: [nar('The hallway lights are still half on. Room 12 is quiet, and the morning message on the board is already written from yesterday afternoon.')],
        next: 'arrive',
      },

      // ================================================================ DAY 1: school
      arrive: {
        scene: 'classroom', station: 'door', time: '7:30 AM', place: 'Room 12',
        onEnter() {
          const b = beats.arrive;
          b.say[0].text = flag('early') ? 'You beat me in again. Coffee is in the lounge, and I left you something on your chair.' : 'Morning, neighbor. Coffee is in the lounge, and I left you something on your chair.';
        },
        say: [
          say('Mrs. Haddad', '...', 'haddad'),
          nar('Lorraine Haddad has taught third grade next door for thirty-one years. On your chair: a sticky note that says "Let them talk. You will learn more."'),
          say('Mrs. Haddad', 'Fractions today? Use the tiles. Hands first, then numbers.', 'haddad'),
        ],
        fact: { id: 'teach-license', title: 'Becoming a teacher', text: 'Elementary teachers usually need a bachelor\'s degree, often in elementary education. Public school teachers also need a state license, which involves student teaching, a background check, and teaching and subject tests. Private schools often do not require a license.', source: SRC.bls },
        next: 'setup',
      },
      setup: {
        station: 'setup', time: '7:40 AM',
        say: [me('Twenty minutes until the bell. Tiles to the rug, the greeting ball for morning meeting, attendance and practice sheets to my desk.')],
        task: () => TK.setup(),
        next: 'meeting',
      },
      meeting: {
        station: 'rug', time: '8:05 AM',
        say: [
          nar('The bell rings. Twenty-four kids on the roster; a cold is going around, so sixteen are here today. Morning meeting starts in a circle on the rug.'),
          me('Good morning, Room 12! Let\'s go around the circle. Greet the person next to you by name.'),
          say('Zoe', 'Good morning, Theo! My dad is a firefighter, and he is at the station right now.', 'zoe'),
        ],
        task: () => TK.names(),
        next: 'fractions',
      },
      fractions: {
        station: 'easel', time: '8:40 AM',
        say: [
          me('This red tile is one whole. Watch: two orange tiles fit under it exactly. Two equal parts. Each one is one half.'),
          me('Now you help me. If three equal tiles fit under the whole, what is each one called?'),
          say('Amara', 'One third!', 'amara'),
        ],
        task: () => TK.fractions(),
        next: 'cfu',
      },
      cfu: {
        say: [
          nar('Every row is now as long as the whole. A hand goes up in the second row.'),
          say('Theo', 'Wait. One fourth is bigger than one third. Because four is bigger than three.', 'theo'),
          nar('Half the rug nods. It is the most common fraction mix-up there is, and Theo said it out loud for everyone.'),
        ],
        choice: {
          prompt: 'How do you check for understanding?',
          options: [
            { label: 'Check it on the wall together', hint: 'Let the tiles show it', effects: { skill: 1 }, traits: { focus: 0.3 }, set: { cfu: 'wall' }, next: 'cfuWall' },
            { label: 'Tell them the right answer', hint: 'Quick', effects: { energy: 1 }, set: { cfu: 'tell' }, next: 'cfuTell' },
            { label: 'Turn and talk with a partner first', hint: 'Let them reason', effects: { bonds: 1 }, traits: { people: 0.3 }, set: { cfu: 'talk' }, next: 'cfuTalk' },
          ],
        },
      },
      cfuWall: {
        say: [
          me('Great thinking, Theo. Let\'s test it. Put your finger on one third. Now one fourth. Which tile is longer?'),
          say('Theo', 'The third. Oh! More pieces means each piece is smaller.', 'theo'),
          me('Exactly. The whole got cut into more parts, so every part is smaller.'),
        ],
        next: 'youdo',
      },
      cfuTell: {
        say: [
          me('Good question, Theo. A third is actually bigger: when you cut a whole into more pieces, each piece gets smaller.'),
          say('Theo', 'Okay.', 'theo'),
          nar('He writes it down. You are not sure he believes it yet.'),
        ],
        next: 'youdo',
      },
      cfuTalk: {
        say: [
          me('Turn to your partner. Is one fourth bigger than one third? Use the wall to prove it.'),
          nar('The rug gets loud for a minute. Fingers point at the easel. Sofia drags Jamal over to measure.'),
          say('Sofia', 'The thirds are longer! Theo, look.', 'sofia'),
          say('Theo', 'Oh. More pieces, smaller pieces.', 'theo'),
        ],
        next: 'youdo',
      },
      youdo: {
        scene: 'classroom', station: 'desks', time: '9:20 AM',
        say: [me('Back to your seats. On your sheet: color one half, one third, and one fourth of each bar. Then write which is biggest.')],
        fact: { id: 'teach-release', title: 'I do, we do, you do', text: '"Gradual release of responsibility" moves the work from teacher to students step by step: the teacher shows it (I do), the class tries it together (we do), then students work on their own (you do).', source: SRC.lincs },
        task: () => TK.helpers(),
        choice: {
          prompt: 'Both need you. Who first?',
          options: [
            { label: 'Kneel down with Mateo first', hint: 'Help the stuck kid', effects: { bonds: 1 }, traits: { people: 0.3 }, set: { helpedMateo: true }, next: 'mateoFirst' },
            { label: 'Give Lily a challenge first', hint: 'Keep her going', effects: { skill: 1 }, set: { challengedLily: true }, next: 'lilyFirst' },
            { label: 'Ask Lily to help Mateo', hint: 'Partners', effects: { bonds: 1, skill: 1 }, set: { pairUp: true }, next: 'pairUp' },
          ],
        },
      },
      mateoFirst: {
        station: 'mateo',
        say: [
          me('Hey, Mateo. Show me where you are.'),
          say('Mateo', 'I don\'t get it. They all look the same.', 'mateo'),
          me('Let\'s use a strip of paper. Fold it in half. Now fold this one in three. Which pieces are bigger?'),
          say('Mateo', 'The half ones. And the threes are smaller... Oh. Can I fold a fourths one?', 'mateo'),
          nar('Across the room, Lily reads a book. She waits, and that is okay too.'),
        ],
        next: 'recess',
      },
      lilyFirst: {
        station: 'lily',
        say: [
          me('Done already? Here is a tough one: which is bigger, two thirds or three fourths? Prove it with drawings.'),
          say('Lily', 'Ooh. Can I use the tiles?', 'lily'),
          me('Use anything you want.'),
          nar('By the time you reach Mateo, he has drawn a little dog on his sheet. You sit with him until the bell, and he colors one half.'),
        ],
        next: 'recess',
      },
      pairUp: {
        station: 'mateo',
        say: [
          me('Lily, would you be Mateo\'s math partner for a few minutes? Don\'t tell him the answers. Show him with the tiles.'),
          say('Lily', 'Okay! Mateo, look. This is one whole...', 'lily'),
          nar('You watch from two desks away. Lily teaches it almost word for word the way you did. Mateo starts coloring.'),
        ],
        next: 'recess',
      },
      recess: {
        scene: 'playground', station: 'court', time: '10:15 AM', place: 'Playground',
        say: [
          nar('Recess duty with Mrs. Haddad. The four-square game has stopped, and two players are walking straight at you.'),
          say('Jamal', 'Mr. Kim! My ball was IN. It hit the line!', 'jamal'),
          say('Sofia', 'The line is OUT. Everybody knows the line is out!', 'sofia'),
        ],
        fact: { id: 'teach-recess', title: 'More than lessons', text: 'Teachers\' duties include planning lessons, teaching the whole class and small groups, grading, talking with parents, helping individual students, and enforcing rules. Many also supervise lunch and recess.', source: SRC.bls },
        choice: {
          prompt: 'How do you settle it?',
          options: [
            { label: 'Listen to both, then replay the point', hint: 'Fair and slow', effects: { bonds: 1 }, traits: { people: 0.3, calm: 0.3 }, set: { fair: 'listen' }, next: 'rsListen' },
            { label: 'Make the call yourself', hint: 'Fast', effects: { energy: 1 }, set: { fair: 'call' }, next: 'rsCall' },
            { label: 'Rock, paper, scissors decides', hint: 'Kid rules', effects: { joy: 1 }, set: { fair: 'rps' }, next: 'rsRPS' },
          ],
        },
      },
      rsListen: {
        station: 'side',
        say: [
          me('One at a time. Jamal, what did you see? ... Sofia, what did you see?'),
          say('Sofia', 'It touched the line. We never said what the line is.', 'sofia'),
          me('So the real problem is the rule. You two decide the line rule for the rest of recess, then replay the point.'),
          say('Jamal', 'Line is in. Okay, Sofia? Replay!', 'jamal'),
          nar('They run back. Mrs. Haddad gives you a small nod from the hopscotch.'),
        ],
        next: 'afterSchool',
      },
      rsCall: {
        station: 'side',
        say: [
          me('From where I stood, it hit the line. Line is in. Jamal\'s point.'),
          say('Sofia', 'But you weren\'t even looking...', 'sofia'),
          nar('She is not wrong: you were watching the slide. The game restarts, a little quieter than before.'),
        ],
        next: 'afterSchool',
      },
      rsRPS: {
        station: 'side',
        say: [
          me('Rock, paper, scissors. Best of three. Winner\'s call, no arguing after.'),
          say('Jamal', 'Rock, paper, scissors, shoot!', 'jamal'),
          nar('Sofia wins with paper. Jamal groans, then laughs. Kid justice is swift.'),
        ],
        next: 'afterSchool',
      },
      afterSchool: {
        scene: 'classroom', station: 'afterschool', time: '3:20 PM', place: 'Room 12',
        say: [
          nar('Dismissal. Sixteen backpacks gone, one forgotten lunchbox on the windowsill. Mrs. Haddad leans in your doorway.'),
          say('Mrs. Haddad', 'How did fractions go?', 'haddad'),
          me('Better than I planned. Worse than I hoped. Normal?'),
          say('Mrs. Haddad', 'Thirty-one years of normal. I am carrying the science bins to the cart, if you want to talk on the way.', 'haddad'),
        ],
        choice: {
          prompt: 'Mrs. Haddad has a few minutes.',
          options: [
            { label: 'Ask her advice for family night', hint: 'Learn', effects: { skill: 1 }, set: { mentorTip: true }, next: 'askFN' },
            { label: 'Help carry the science bins', hint: 'Be a good neighbor', effects: { bonds: 1, energy: -1 }, set: { helpedMentor: true }, next: 'carryBins' },
            { label: 'Head home early', hint: 'Rest', effects: { energy: 1 }, set: { leftEarly: true }, next: 'headHome' },
          ],
        },
      },
      askFN: {
        say: [
          say('Mrs. Haddad', 'Family night? Let the kids do the talking. Parents come to see their own child shine, not to hear us.', 'haddad'),
          say('Mrs. Haddad', 'And find the family you are most nervous about before they find you.', 'haddad'),
          me('That would be Mateo\'s grandpa. He picks him up every day and never says much.'),
        ],
        next: 'evening',
      },
      carryBins: {
        say: [
          nar('Three bins of magnets, batteries, and suspiciously sticky pipe cleaners.'),
          say('Mrs. Haddad', 'My first year, I cried in this supply closet twice. Nobody tells you that the kids are the easy part.', 'haddad'),
          say('Mrs. Haddad', 'You are doing fine, Daniel. Better than fine.', 'haddad'),
        ],
        next: 'evening',
      },
      headHome: {
        say: [
          say('Mrs. Haddad', 'Go. Rest. Nobody grades well after nine at night.', 'haddad'),
          nar('You are out the door by 3:40, which almost never happens.'),
        ],
        next: 'evening',
      },

      // ================================================================ DAY 1: evening
      evening: {
        scene: 'homeN', station: 'living', time: '6:15 PM', place: 'Home',
        say: [
          say('Jordan', 'Practice is in the garage at seven. Rae already texted twice. Also, I made too much curry.', 'jordan'),
          nar('A stack of fraction sheets sits in your tote bag. Family night is tomorrow at six.'),
        ],
        choice: {
          prompt: 'How do you spend the evening?',
          options: [
            { label: 'Band practice in the garage', hint: 'Joy, mini game', effects: { joy: 2, energy: -1 }, set: { band: true }, next: 'band' },
            { label: 'Grade papers and plan on the couch', hint: 'Ready for tomorrow', effects: { skill: 1, energy: -1 }, set: { planned: true }, next: 'grade' },
            { label: 'Dinner with Jordan', hint: 'Rest and a friend', effects: { bonds: 1, joy: 1 }, set: { dinner: true }, next: 'dinner' },
          ],
        },
      },
      band: {
        scene: 'garage', station: 'play', time: '7:05 PM', place: 'The garage',
        say: [
          say('Rae', 'There he is. Our guitarist, fresh from the third grade.', 'rae'),
          say('Marco', 'We are opening with "Porch Light." Count us in, Rae.', 'marco'),
        ],
        task: () => TK.band(),
        next: 'night',
      },
      grade: {
        scene: 'homeN', station: 'couch', time: '7:00 PM',
        say: [nar('Sixteen fraction sheets spread across the coffee table, a green pen, and the couch. Most kids got halves. Thirds are shakier. You write a note on every page.')],
        fact: { id: 'teach-hunter', title: 'Designing a lesson', text: 'Madeline Hunter\'s lesson design has eight elements: anticipatory set (the hook), objective, input, modeling, guided practice, checking for understanding, independent practice, and closure.', source: SRC.csun },
        task: () => TK.plan(),
        next: 'night',
      },
      dinner: {
        scene: 'homeN', station: 'table', time: '6:45 PM',
        say: [
          say('Jordan', 'So? How were the fractions?', 'jordan'),
          me('A kid named Theo said a fourth was bigger than a third, and he was so sure.'),
          say('Jordan', 'Honestly? I would have said the same thing. Four is a bigger number!', 'jordan'),
          me('That is why I love that question. It is the right kind of wrong.'),
          nar('You eat too much curry and laugh about nothing for an hour.'),
        ],
        next: 'night',
      },
      night: {
        scene: 'homeN', station: 'living', time: '9:40 PM',
        onEnter() {
          beats.night.say[0].text = flag('band') ? 'Rae is still buzzing from practice. The Late Bells have a set at the Copper Kettle at ten. You could still make it.'
            : 'Your phone buzzes. Rae: "We go on at 10 at the Copper Kettle. Sub in on rhythm guitar? No pressure."';
        },
        say: [nar('...'), say('Jordan', 'Tomorrow is family night, right? Your call.', 'jordan')],
        choice: {
          prompt: 'It is late.',
          options: [
            { label: 'Play the late gig', hint: 'Joy, but a short night', effects: { joy: 2, energy: -3 }, set: { gig: true }, next: 'lateGig' },
            { label: 'Go to sleep', hint: 'Rest for family night', effects: { energy: 2 }, set: { slept: true }, next: 'sleep' },
          ],
        },
      },
      lateGig: {
        scene: 'gig', station: 'stage', time: '10:05 PM', place: 'The Copper Kettle',
        say: [
          nar('Forty people, string lights, and a tiny stage. You play the new riff in the middle of "Late Bell," and the room hears it.'),
          say('Rae', 'One more! Then go home, teacher.', 'rae'),
          nar('You get home at 1:10 AM. Your alarm is set for 6:15.'),
        ],
        next: 'morning2',
      },
      sleep: {
        scene: 'homeN', station: 'bed', time: '10:00 PM',
        say: [nar('Phone face down. You are asleep before you finish thinking about fractions.')],
        next: 'morning2',
      },

      // ================================================================ DAY 2
      morning2: {
        scene: 'home', station: 'kitchen', day: 2, time: '6:50 AM', place: 'Home',
        onEnter() {
          beats.morning2.say[0].text = flag('gig') ? 'Rock star. You look like you slept in a guitar case. Coffee is extra strong today.' : 'Look at you, all rested. Go dazzle some parents.';
        },
        say: [say('Jordan', '...', 'jordan'), me('Teaching all day, then family night at six. Twelve hours in that building.')],
        fact: { id: 'teach-year', title: 'The school year', text: 'Elementary teachers usually work a 10-month school year with about a 2-month summer break, and some work during the summer.', source: SRC.bls },
        next: 'fnArrive',
      },
      fnArrive: {
        scene: 'classroomN', station: 'front', time: '6:00 PM', place: 'Family night, Room 12',
        onEnter() {
          const b = beats.fnArrive;
          b.say[0].text = flag('mentorTip') ? 'Remember: let the kids shine. And go find Mateo\'s grandpa early.'
            : flag('helpedMentor') ? 'I owe you for the bins. Your room looks wonderful. Breathe.' : 'Your room looks wonderful. Breathe. They are here for their kids.';
          b.say[1].text = meter('energy') <= 3 ? 'You are running on coffee and adrenaline. Your hands are a little shaky. Keep it simple tonight.'
            : 'You feel steady. The posters are up, the snacks are out, and the room is filling up.';
        },
        say: [say('Mrs. Haddad', '...', 'haddad'), nar('...'), nar('The kids made "Jobs in Our Town" pages. Zoe drew a fire engine with her dad in the window.')],
        next: 'fnPresent',
      },
      fnPresent: {
        station: 'present',
        onEnter() {
          const o = beats.fnPresent.choice.options, s = st(); if (!s) return;
          const kidsReady = s.flags.fair === 'listen' || s.flags.pairUp || s.flags.cfu === 'talk';
          o[0].hint = kidsReady ? 'They are ready: you let them talk all week' : 'Risky: they have not practiced much';
          o[1].hint = meter('energy') <= 3 ? 'Safe, but you are tired' : 'Safe and clear';
          o[2].hint = s.flags.cfu === 'wall' ? 'The tiles worked yesterday' : 'Hands-on for everyone';
        },
        say: [me('Welcome, families! Thank you for coming. This week Room 12 learned about jobs in our town, and about fractions.')],
        choice: {
          prompt: 'How do you share the class project?',
          options: [
            { label: 'Let four kids present their pages', hint: '', traits: { people: 0.3 }, set: { present: 'kids' }, next: 'kidsLead' },
            { label: 'Present it yourself', hint: '', set: { present: 'me' }, next: 'youPresent' },
            { label: 'Hand out fraction tiles to families', hint: '', set: { present: 'tiles' }, next: 'handsOn' },
          ],
        },
      },
      kidsLead: {
        station: 'kids',
        onEnter() {
          beats.kidsLead.say[1].text = (flag('pairUp') || st()?.flags.fair === 'listen') ? 'The kids are calm. They have been doing the talking all week.' : 'Theo stares at his shoes. You give him a thumbs-up and he lifts his page.';
        },
        say: [say('Zoe', 'My page is about firefighters. My dad is one. They practice a lot, even when there is no fire.', 'zoe'), nar('...')],
        task: () => TK.kidsLead(),
        next: 'fnMeet',
      },
      youPresent: {
        station: 'present',
        say: [nar('Your talking points are on the music stand. A room full of families is looking at you.')],
        task: () => TK.youPresent(),
        next: 'fnMeet',
      },
      handsOn: {
        station: 'easel',
        say: [me('Here is what your kids can do. Who wants to try? Build the fourths row, and see what two fourths are equal to.')],
        task: () => TK.familyTiles(),
        onLeave() { ctx.ui.toast('Two fourths cover one half exactly.', 3); },
        next: 'fnMeet',
      },
      fnMeet: {
        station: 'walk', time: '6:40 PM',
        say: [nar('The talk is over. Now the real family night begins: walking the room, one family at a time.')],
        task: () => TK.families(),
        next: 'fnTalk',
      },
      fnTalk: {
        station: 'present',
        onEnter() {
          const b = beats.fnTalk;
          b.say[1].text = flag('helpedMateo') || flag('pairUp') ? 'He came home yesterday and folded paper strips at the kitchen table. Halves, thirds. He showed me.'
            : 'He says fractions are hard. He says everybody else gets it.';
        },
        say: [say('Mr. Ortiz', 'Mr. Kim. I am Mateo\'s grandfather. I wanted to ask how he is doing in math.', 'grandpa'), say('Mr. Ortiz', '...', 'grandpa')],
        choice: {
          prompt: 'What do you tell Mateo\'s grandpa?',
          options: [
            { label: 'Show him Mateo\'s worksheet', hint: 'Show the progress', effects: { bonds: 1 }, set: { talk: 'show' }, next: 'talkShow' },
            { label: 'Teach him a folding game for home', hint: 'Hands-on', effects: { bonds: 1, joy: 1 }, set: { talk: 'game' }, next: 'talkGame' },
            { label: 'Set up a meeting next week', hint: 'Take your time', effects: { skill: 1 }, set: { talk: 'meet' }, next: 'talkMeet' },
          ],
        },
      },
      talkShow: {
        onEnter() {
          beats.talkShow.say[0].text = flag('helpedMateo') || flag('pairUp') ? 'Look here. Yesterday he left this blank. By the end of class he colored one half and one third, and he got them right.'
            : 'He is still working on it. Look: he colored one half correctly. That is where we start. Halves first, then thirds.';
        },
        say: [me('...'), say('Mr. Ortiz', 'He did this himself? I will put it on the refrigerator.', 'grandpa'), say('Mateo', 'Abuelo, it\'s not art. It\'s math.', 'mateo')],
        next: 'ending',
      },
      talkGame: {
        say: [
          me('Try this at dinner: take a paper napkin. Fold it in half, then in fourths. Ask him which piece is bigger, and let him prove it.'),
          say('Mr. Ortiz', 'Napkins I can do. We have a lot of napkins.', 'grandpa'),
          say('Mateo', 'Can we do pizza?', 'mateo'),
          me('Pizza counts. Equal slices, though.'),
        ],
        next: 'ending',
      },
      talkMeet: {
        say: [
          me('I would like more than two minutes for this. Could you come in next Tuesday at 3:30? I will show you what he is working on, and you tell me what you see at home.'),
          say('Mr. Ortiz', 'Tuesday. Yes. Thank you for asking me.', 'grandpa'),
        ],
        next: 'ending',
      },
      ending: {
        station: 'front', time: '7:30 PM',
        onEnter() {
          const s = st(); if (!s) return;
          const f = s.flags, m = s.meters;
          const kids = f.fair === 'listen' ? 'You listened on the playground, and the kids noticed.' : f.fair === 'call' ? 'Sofia still thinks that ball was out. That is okay; tomorrow is another recess.' : 'Kid justice ruled the four-square court.';
          const night = f.gig ? 'You played a late gig and taught a full day on five hours of sleep. Do not make it a habit.' : 'You slept, and it showed.';
          beats.ending.say[0].text = m.bonds >= 7 ? 'Room 12 is lucky. And so am I, having you next door.' : 'Not bad for a second-year teacher. Not bad at all.';
          beats.ending.say[1].text = `${kids} ${night}`;
        },
        say: [say('Mrs. Haddad', '...', 'haddad'), nar('...'), nar('Zoe\'s mom leaves a sticky note on Zoe\'s page: "So proud of you." Every page has at least one note.')],
        fact: { id: 'teach-numbers', title: 'Elementary teachers by the numbers', text: 'Median pay for elementary school teachers was $63,970 a year in May 2025. There were about 1.4 million jobs in 2025, and the Bureau of Labor Statistics projects little or no change (0%) from 2025 to 2035.', source: SRC.bls },
        end: true,
      },
    };

    // every beat re-stages its scene if the user did not move, and puts the guitar down outside practice
    for (const [id, b] of Object.entries(beats)) {
      const own = b.onEnter;
      b.onEnter = (c, s) => {
        W.restage(id);
        if (own) own(c, s);
      };
    }

    const report = {
      title: 'Two days in Room 12',
      closing: s => {
        const f = s.flags, m = s.meters;
        const a = f.helpedMateo || f.pairUp ? 'Mateo got his first fraction right' : 'Lily got her challenge';
        const b = f.present === 'kids' ? 'four kids ran family night' : f.present === 'tiles' ? 'families built fractions with their hands' : 'you gave the talk of your career';
        const c = m.energy <= 3 ? 'and you are going to sleep for eleven hours.' : 'and you still have energy for the weekend.';
        return `${a}, ${b}, ${c}`;
      },
    };
    return { scenes, start: 'wake', beats, cast, report };
  },
};
