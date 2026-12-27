// What people in the street say: to each other (short exchanges, one line each in turn), and to you.
// In Kerala it's the trained model's (ai/Brain.js), written word by word as they're about to speak, for who the two are:
// their ages, work, temper, the hour, the rain. What's written out below is Port Halvern's, and what they fall back on.
import { SHOP_SAYS } from './ShopRooms.js';
import { rng } from '../core/util.js';
import { Brain, Writer, sentence, band } from '../ai/Brain.js';
import { CHATS as ML_CHATS, WATCH as ML_WATCH, RAIN as ML_RAIN, SHOUT, STREET } from '../story/Voices.js';

// two people's exchanges, turn by turn
const CHATS = [
  ['The bus is late again.', 'When was it ever on time?', 'My brother left Thalassery at seven. He is still not here.', 'Then he has stopped for biriyani.'],
  ['Did you see the match last night?', 'Only the second half. What a goal!', 'From outside the box, with the left foot.', 'My whole street was shouting.'],
  ['Mathi is two hundred a kilo now.', 'Two hundred! For sardines?', 'The boats came back empty, they say.', 'We will eat tapioca, then.'],
  ['How is your daughter doing?', 'She got her results. First class!', 'I knew it. Where are the sweets?', 'Come home on Sunday, there will be payasam.'],
  ['They have dug up the road again.', 'First they tar it, then they lay the pipe.', 'Every year the same.', 'Someone is getting rich from it.'],
  ['There is theyyam at the kavu tonight.', 'What time does it start?', 'After midnight. The fire is at four.', 'I will bring the torch. You bring the tea.'],
  ['My son called from Dubai.', 'Is he coming for Onam?', 'If they give him leave.', 'They never give leave. He should just come.'],
  ['Petrol has gone up again.', 'I sold the car. I take the bus.', 'And how is that?', 'Slower. But I have read four books.'],
  ['The current went three times yesterday.', 'Here also. I was in the lift!', 'Aiyo! How long?', 'Twenty minutes, with somebody\'s fish.'],
  ['Have you seen the new film?', 'My wife liked it. I slept.', 'You sleep in every film.', 'Good seats, good fan. What else to do?'],
  ['You have got thin!', 'Doctor says no sugar, no fried things.', 'So no tea?', 'Tea without sugar. That is not tea.'],
  ['Did you go to the wedding?', 'Eight hundred people. We ate in the third batch.', 'How was the sadya?', 'Two payasams. I can\'t complain.'],
  ['It will rain by evening.', 'The radio said no rain.', 'The radio has no knees. Mine say rain.', 'I will take the washing in, then.'],
  ['Your coconuts were stolen?', 'Fourteen, in one night.', 'That is no thief, that is a climber.', 'I know who. I am waiting for him to sell me my own coconuts.'],
  ['They want to widen the highway.', 'Through your land?', 'Through my well!', 'Ask for a good price. And another well.'],
  ['How is the new job?', 'The work is fine. The bus is the trouble.', 'Take the train from Kannur.', 'Then I have to be on time.'],
  ['Where did you get that shirt?', 'The handloom shop, near the old bus stand.', 'It suits you.', 'My mother chose it. Don\'t tell anyone.'],
  ['Mother is better now?', 'Home since Tuesday. She is already shouting at us.', 'Then she is well!', 'Yes. Thank God.'],
  ['Who will win the election?', 'Whoever wins, my road will have the same hole.', 'That hole is older than my son.', 'We should give it a name.'],
  ['You didn\'t come for volleyball.', 'My back. I am not twenty any more.', 'You weren\'t good at twenty either.', 'Come on Sunday, I will show you.'],
  ['The phone shop can\'t repair it.', 'What did they say?', 'Buy a new one. That is all they ever say.', 'Go to the man behind the mosque. He repairs everything.'],
  ['Did you hear? They are making a bypass.', 'I have been hearing that since school.', 'This time there is a board with a photograph.', 'Ah, a photograph. Then it is certain.'],
  ['The mangoes are early this year.', 'Ours are all eaten by the bats.', 'Put a net over the tree.', 'The net they have also eaten.'],
  ['We are going to Paithalmala on Saturday.', 'Walking up?', 'By jeep. We will walk down.', 'Take a jacket, and something for the leeches.'],
];
// in Port Halvern
const CHATS_W = [
  ['You see the game last night?', 'Turned it off at half time.', 'You missed all of it, then.', 'Story of my life.'],
  ['Rent\'s gone up again.', 'How much?', 'Enough that I\'m looking.', 'There\'s a place over the laundry on Fifth.'],
  ['They were racing down here again last night.', 'I heard. Shook the windows.', 'One of them took out a lamp post.', 'And nobody saw a thing, of course.'],
  ['You eaten?', 'Had a bagel at six.', 'There\'s a noodle place just opened.', 'You\'re buying.'],
  ['How\'s the new boss?', 'Same as the old boss, better shoes.', 'Give it time.', 'I gave it a week.'],
  ['The ferry\'s cancelled.', 'Again? It\'s hardly raining.', 'Wind, they said.', 'It\'s always something.'],
  ['My sister had the baby.', 'Hey! Boy or girl?', 'Girl. Three and a half kilos.', 'That calls for a drink.'],
  ['Your car still at the garage?', 'He keeps finding things.', 'They always find things.', 'I should\'ve been a mechanic.'],
];
// people standing round an accident
const WATCH = [
  ['What happened?', 'He came too fast round the bend.', 'Is anyone hurt?', 'Somebody has called the ambulance.'],
  ['Did you see it?', 'I only heard it. Like a bomb!', 'They drive like that every day here.', 'One day it had to happen.'],
  ['Don\'t stand in the road!', 'I am only looking.', 'Everybody is only looking.', 'Move back, let them work.'],
];
const RAIN = [['What rain!', 'Stand in here till it slows down.', 'My umbrella is on the bus.', 'Everybody\'s umbrella is on that bus.']];

const JOB = {
  m: ['auto driver', 'fisherman', 'mason', 'weaver', 'electrician', 'bus conductor', 'tailor', 'carpenter', 'coconut climber', 'cook', 'postman', 'painter', 'lorry driver', 'clerk at the bank', 'school teacher', 'farmer', 'plumber', 'goldsmith', 'pharmacist', 'mechanic'],
  f: ['nurse', 'school teacher', 'tailor', 'weaver', 'clerk at the bank', 'doctor', 'shopkeeper', 'cook', 'civil engineer', 'lawyer', 'farmer', 'pharmacist', 'health worker', 'accountant', 'bus conductor', 'baker', 'software engineer', 'postwoman'],
};
const JOB_W = { m: ['cook', 'courier', 'welder', 'teacher', 'barman', 'nurse', 'dock worker', 'electrician', 'taxi driver', 'photographer'], f: ['nurse', 'teacher', 'architect', 'courier', 'barista', 'engineer', 'dock worker', 'taxi driver', 'musician', 'lawyer'] };
const ABOUT = {
  'auto driver': 'My auto is at the service. Three wheels, and all three give trouble.', fisherman: 'Out at three in the morning, back by nine. The sea decides the rest.', mason: 'I built half the walls on this road. The straight half.',
  weaver: 'Kannur handloom. One good sheet takes me two days.', electrician: 'When the current goes, everyone remembers my name.', 'bus conductor': 'Eleven years on the Payyanur line. I can sleep standing.',
  tailor: 'Before Onam I don\'t sleep. After Onam I don\'t work.', carpenter: 'Teak, when they can pay. Plywood, when they can\'t.', 'coconut climber': 'Forty trees a day. The view is good.', cook: 'Weddings, mostly. Eight hundred plates and not one complaint. Well, one.',
  postman: 'I know every dog in this town by name.', postwoman: 'I know every dog in this town by name.', painter: 'You see that blue house? Mine. I mean, my paint.', 'lorry driver': 'Mangalore yesterday, Kozhikode tomorrow.', 'clerk at the bank': 'Come after two. Before two there is a queue.',
  'school teacher': 'Fifty-two children and one fan. You learn to speak up.', teacher: 'Thirty kids. I\'ve earned this walk.', farmer: 'Pepper and rubber. The price goes down, the rain comes at the wrong time.', plumber: 'Nobody waves to a plumber until the tap breaks.', goldsmith: 'Everyone\'s daughter is getting married this month.',
  pharmacist: 'Everybody has a cough. Everybody wants the red syrup.', mechanic: 'Bring me your car some day. I can hear the bearings from here.', nurse: 'Night shift. I am going home to sleep.', doctor: 'I have twenty minutes. Then forty patients.', shopkeeper: 'My sister is minding the shop. I should run.',
  'civil engineer': 'That bridge over there? The survey was mine.', lawyer: 'Land cases. Brothers, always brothers.', 'health worker': 'House to house, the whole ward. I drink eleven teas a day.', accountant: 'In March, don\'t talk to me.', baker: 'Up at four. The banana chips are my grandmother\'s recipe.', 'software engineer': 'I work from home. This is me, outside, once a day.',
  courier: 'Nine more drops and I\'m done.', welder: 'Ships, mostly. Down at the yard.', barman: 'I start at six. Come by.', barista: 'If I never smell milk again, fine.', 'dock worker': 'Two ships in tonight.', 'taxi driver': 'You drive like I drive, I bet.', photographer: 'The light\'s good just after rain.', architect: 'I drew that one. They built it backwards.', engineer: 'If it stands up, nobody thanks you.', musician: 'Playing Friday. Nobody ever comes on a Friday.',
};

// who they are, beyond a face: what they do for a living
export function jobOf(who, west) {
  if (who.job) return who.job;
  const R = rng((who.seed ^ 0x3c6ef372) >>> 0); R(); R();
  if (who.age > 63) return (who.job = 'retired');
  if (who.age < 23) return (who.job = 'student');
  const L = (west ? JOB_W : JOB)[who.sex]; return (who.job = L[Math.floor(R() * L.length)]);
}
export const fullName = (who) => `${who.name} ${who.initial}.`;

const any = (L, R) => L[Math.floor(R() * L.length)];
// an exchange for a circle of people, not one of the last few heard
const NEAR = ['the old bus stand', 'the railway gate', 'the petrol pump', 'the mosque', 'the temple', 'the church', 'the school', 'the ration shop', 'the big banyan', 'the bridge', 'the post office', 'the fish market', 'the cinema', 'the library'];
const SOMEONE = { m: ['Rajan', 'Biju', 'Ashraf', 'Thomas', 'Suresh', 'Vinod', 'Hameed', 'Jose', 'Manoj', 'Prakashan'], f: ['Sreeja', 'Amina', 'Mary', 'Latha', 'Bindu', 'Rasiya', 'Sheela', 'Annamma', 'Usha', 'Reena'] };
const REST = 14;   // topics before one comes round again
export class Talk {
  constructor(R, west) { this.R = R; this.west = west; this.last = []; this.queue = []; this.topics = []; this.heard = []; }
  // Malayalam, in Kerala: the exchanges written and spoken for it (with English subtitles, if the player would rather read
  // that: settings, gameplay.language), not the trained model's, which only knows English - unless it's to be read only,
  // and in English. lang, aloud: set by the game
  get ml() { const l = !this.west && this.lang?.(); return l && (l !== 'en' || this.aloud?.()) ? l : null; }
  get mind() { return !this.west && !this.ml && Brain.talks; }
  _ml(p) { return { text: p[0], small: p[1], len: p[1].length }; }

  // ---- the model's: begun ahead of time, a word or so a frame, taken when it's their turn to speak
  begin(a, b, kind, S) {
    if (!this.mind) return null;
    jobOf(a.who, false); jobOf(b.who, false); if (a.keeps) a.who.job = 'stall'; if (b.keeps) b.who.job = 'stall';
    const w = Writer.talk(a.who, b.who, { kind, hour: S.hour, rain: S.rain }, this.R, this.topics); w.born = 0; this.queue.push(w); return w;
  }
  // every frame: a few words of whatever's being written
  write(dt) {
    for (let k = Math.min(5, Math.max(1, Math.round(dt * 60))); k > 0 && this.queue.length; k--) {
      const w = this.queue[0]; w.write(1);
      if (w.topic && !w.noted) { w.noted = true; this.topics.push(w.topic); if (this.topics.length > REST) this.topics.shift(); }
      if (w.done || w.bad) this.queue.shift();
    }
  }
  // what's been written, as lines [{ text, hands, b: said by the second of them }]; null if it's no good
  taken(w, S) {
    if (!w || w.bad || !w.done || w.lines.length < 2 || w.lines.length > 6) return null;
    const f = this._fill(S), out = w.lines.map((l) => ({ ...sentence(l.w, f), b: l.who === 'B' }));
    for (let i = 0; i < out.length; i++) { const t = out[i].text; if (t.length < 2 || t.length > 150 || !/[.!?]$/.test(t) || out[i].b !== (i % 2 === 1)) return null; }
    if (this.heard.includes(out[0].text)) return null;
    this.heard.push(out[0].text); if (this.heard.length > 25) this.heard.shift();
    return out;
  }
  _fill(S, me) { const R = this.R; return (q, before) => (q === 'town' ? (S.place && S.place !== 'Kerala' ? S.place : 'Kannur') : q === 'near' ? (before === 'in' ? 'the next street' : any(NEAR, R)) : q === 'me' && me ? me.name : any(SOMEONE[R() < 0.5 ? 'm' : 'f'], R)); }
  // someone's answer to you, thought of as you come up to them (`now`: this minute, whatever it takes)
  answer(p, n, S, now) {
    if (!this.mind || n >= ASKS.length) return null;
    // (a few things only the place or the police decide)
    if (n === 0 && (S.heat || S.kind === 'shop' || S.kind === 'home' || S.kind === 'vendor')) return null;
    if (p.ans?.n === n && p.ans.text) return p.ans;
    if (p.keeps && !p.who.job) p.who.job = 'stall'; jobOf(p.who, false);
    let w = p.wr; const q = QUESTIONS[n];
    if (!w || w.bad || p.ans?.n !== n) {
      if (!w || w.bad || !w.ask(q)) { w = p.wr = Writer.you(p.who, S, this.R); if (!w.ask(q)) return null; }
      p.ans = { n, text: null };
    }
    w.write(now ? 60 : 2);
    if (w.bad) { p.wr = null; p.ans = null; return null; }
    if (!w.done) return null;
    const l = w.lines[w.lines.length - 1], a = l && sentence(l.w, this._fill(S, p.who)); if (!a || !/[.!?]$/.test(a.text)) { p.wr = null; p.ans = null; return null; }
    p.ans.text = a.text; p.ans.hands = a.hands; return p.ans;
  }
  get asks() { return this.mind ? ASKS : ASKS_W; }

  // an exchange, as lines [{ text, small }]
  lines(kind, rain) {
    if (!this.ml) return this.chat(kind, rain).map((text) => ({ text }));
    const L = kind === 'watch' ? ML_WATCH : rain > 0.3 && this.R() < 0.3 ? ML_RAIN : ML_CHATS; let c = any(L, this.R); for (let k = 0; k < 12 && this.last.includes(c); k++) c = any(L, this.R);
    this.last.push(c); if (this.last.length > 9) this.last.shift(); return c.map((p) => this._ml(p));
  }
  // something called out, the same way
  shouts(what) { return SHOUT[what]; }
  call(what, p) { return this.ml && SHOUT[what] ? this._ml(any(SHOUT[what], this.R)) : { text: this.shout(what, p) }; }
  greet(p, S) { return this.ml ? this._ml(any(STREET[S.kind === 'home' ? 'home' : S.heat ? 'heat' : /^(police|hospital|school)$/.test(S.kind) ? 'hi' : 'shop'], this.R)) : { text: this.toYou(p, 0, S) }; }
  chat(kind, rain) {
    const L = kind === 'watch' ? WATCH : rain > 0.3 && !this.west && this.R() < 0.3 ? RAIN : this.west ? CHATS_W : CHATS;
    let c = any(L, this.R); for (let k = 0; k < 8 && this.last.includes(c); k++) c = any(L, this.R);
    this.last.push(c); if (this.last.length > 6) this.last.shift();
    return c;
  }
  // what they answer you, the n-th time you speak to them. S: { hour, rain, night, heat, place, kind }
  toYou(p, n, S) {
    if (p.keeps && !p.who.job) p.who.job = 'stall';
    const w = p.who, R = this.R, west = this.west, rude = w.temper < 0.16, warm = w.chatty > 0.55, job = jobOf(w, west);
    if (n === 0) {
      if (w.met) return any(west ? ['You again.', 'Hey, back so soon?'] : ['You again! Sit, sit.', 'Ah, my friend from before!', 'We meet again.'], R);
      if (S.heat) return any(['The police are looking for you. Don\'t stand near me!', 'I don\'t want any trouble. Please go.'], R);
      if (rude) return any(west ? ['What?', 'Do I know you?'] : ['What is it?', 'I am in a hurry.', 'Yes? Say it quickly.'], R);
      const hi = west ? any(['Hi.', 'Hey there.', 'Hello.'], R) : any(['Namaskaram!', 'Namaskaram.', 'Hello!'], R);
      if (S.kind === 'shop') return SHOP_SAYS[S.trade] && !west ? `${hi} ${any(SHOP_SAYS[S.trade], R)}` : `${hi} Come in, come in. Look around.`;
      if (S.kind === 'home') return `${hi} Er... who are you? This is my house.`;
      if (S.rain > 0.3) return `${hi} What weather to be out in!`;
      if (S.kind === 'vendor') return any([`${hi} Tea? Strong, or light?`, `${hi} One tea? Sit on the bench, it's coming.`, `${hi} The banana fritters are hot, just out of the oil.`], R);
      if (S.kind === 'tea') return `${hi} Have you had your tea?`;
      if (S.kind === 'bus') return `${hi} Are you waiting for the bus too?`;
      if (S.night > 0.6) return `${hi} Out late, aren't you?`;
      return `${hi} ${any(S.hour < 11 ? ['Good morning.', 'Up early?'] : S.hour > 16 ? ['Good evening.', 'A nice evening, no?'] : ['Hot today.', 'What a sun.'], R)}`;
    }
    if (n === 1) {
      if (rude) return any(['I told you, I have work.', 'Ask someone else.'], R);
      const me = `I'm ${w.name}.`;
      if (job === 'stall') return `${me} ${any(['This is my stall. My father\'s before me. Same kettle.', 'I open at five. The fishermen come first, then the bus drivers.', 'Four hundred teas a day. Don\'t ask me to drink one.'], R)}`;
      if (job === 'retired') return `${me} ${any(west ? ['Retired. Forty years on the docks.', 'Retired. I walk. Doctor\'s orders.'] : ['Retired. Forty years in the Gulf, and I came back for the rain.', 'Retired from the railway. I still wake at five.', 'Retired. Now I watch the road. It is better than television.'], R)}`;
      if (job === 'student') return `${me} ${any(west ? ['Student. Exams next week, so I\'m out here.', 'Still at college. Don\'t tell my dad where you saw me.'] : ['Final year at the college. Exams next week, so I am out here.', 'I am studying. Everybody wants an engineer. I want to play football.'], R)}`;
      return `${me} ${warm || R() < 0.6 ? `I'm a ${job}. `.replace(/a (?=[aeiou])/, 'an ') : ''}${ABOUT[job] || ''}`;
    }
    if (n === 2) {
      if (rude) return any(['Enough. Go.', 'Leave me alone.'], R);
      const at = S.place && S.place !== 'Kerala' ? S.place : null, L = west
        ? ['Keep off the waterfront at night. Racers.', 'The cops are jumpy this week.', 'You want my advice? Slow down on the bridges.']
        : ['Drive slowly near the school. Everyone knows everyone here.', 'If a bus comes at you, it is you who moves. The bus never moves.', 'Lost? Follow the smell of fried bananas. That is the junction.', 'The police stand past the bend with their jeep. You didn\'t hear it from me.', 'Go to the beach at six. Everybody is there at six.'];
      if (at) L.push(`${at}? Born here. I would not live anywhere else.`, `People come to ${at} for a day and stay for a week.`);
      return any(L, R);
    }
    return any(rude ? ['...'] : west ? ['Right. See you around.', 'Take care, yeah?'] : ['All right, I must go. See you!', 'Go safely.', 'Come home for tea some day.', 'My phone is ringing. See you!'], R);
  }
  // short things said on the spot
  shout(what, p) {
    const w = this.west, Q = !w && p?.who && Brain.quick?.[what];
    if (Q) {
      const b = band(p.who.age), sx = p.who.sex === 'f' ? 'f' : 'M', ok = Q.filter(([t]) => !t || t.includes(b) || t.includes(sx)), own = ok.filter(([t]) => t), L = own.length && this.R() < 0.6 ? own : ok;
      return any(L, this.R)[1].replace(/\*\w+\*\s*/, '').replace(/\(man\|\w+\)/, sx === 'f' ? 'woman' : 'man');
    }
    const L = {
      bump: w ? ['Hey! Watch it!', 'Excuse you.', 'Mind where you\'re going!'] : ['Eda! Look where you are going!', 'Slowly, slowly!', 'Aiyo! Careful!'],
      near: w ? ['Are you crazy?!', 'Learn to drive!'] : ['Aiyo! Do you want to kill us?!', 'Who gave you a licence?!', 'Eda! Slow down!'],
      horn: w ? ['All right, all right!', 'Quit honking!'] : ['Enough with the horn!', 'I heard you! The whole town heard you!', 'Where shall I go, up the tree?'],
      gun: ['Please! Don\'t shoot!', 'Take what you want! Please!', 'Aiyo! He has a gun!'].slice(0, 2), help: w ? ['Somebody call an ambulance!', 'Don\'t move. Help\'s coming.'] : ['Somebody call an ambulance!', 'Bring water! Quickly!', 'Don\'t move. Help is coming.'],
      hi: w ? ['Hey.', 'Morning.'] : ['Namaskaram!', 'All well?', 'Hello!'], fight: ['That\'s it!'], pardon: w ? ['Excuse me.', 'Sorry, can I get past?'] : ['Excuse me.', 'Let me go past, please.'], bye: w ? ['See you.', 'Later!'] : ['See you!', 'All right, I am going.', 'We will meet.'],
    }[what];
    void p; return any(L, this.R);
  }
}
// what you can say to them, one after another (Port Halvern's have less to say)
const ASKS = ['say hello', 'ask who they are', 'ask about the place', 'ask how life is', 'ask for news', 'say goodbye'], QUESTIONS = ['hello', 'who', 'place', 'life', 'news', 'bye'];
const ASKS_W = ['say hello', 'ask who they are', 'ask about the place', 'say goodbye'];
