export const NAMES = { assignment: 'Assignment', exam: 'Exam prep', group: 'Group project' };
export const ACTIONS = {
  laptop: { name: 'Work on assignment', time: 90, energy: -12, stress: -3, task: 'assignment', delta: 34 },
  books:  { name: 'Revise for the exam', time: 75, energy: -10, stress: 4, task: 'exam', delta: 25 },
  group:  { name: 'Do your group part', time: 60, energy: -8, stress: 5, task: 'group', delta: 34 },
  door:   { name: 'Attend class', time: 120, energy: -12, stress: 4, task: 'exam', delta: 15 },
  bed:    { name: 'Take a nap', time: 60, energy: 35, stress: -12 },
  coffee: { name: 'Drink coffee', time: 15, energy: 14, stress: 8 },
  phone:  { name: 'Scroll your phone', time: 45, energy: 3, stress: -7 }
};
export const newGame = () => ({ clock: 480, energy: 75, stress: 30, assignment: 0, exam: 0, group: 0,
  due: 1200, attended: false, late: false, scrolls: 0, rests: 0, history: [], seen: [], over: false });
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, Number(v) || 0));
export const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function blocked(s, id) {
  const a = ACTIONS[id];
  if (id === 'door' && (s.attended || s.clock > 900)) return s.attended ? 'You already went to class.' : 'Class is over for today.';
  if (id === 'laptop' && s.clock >= s.due) return 'The submission portal has closed.';
  if (id === 'group' && s.clock >= 1320) return 'Your team already submitted.';
  if (a.task && id !== 'door' && s[a.task] >= 100) return `${NAMES[a.task]} is finished!`;
  return '';
}
// Applies an action or event choice. Returns coaching feedback.
export function apply(s, a, label, id) {
  const before = { ...s };
  let { energy = 0, stress = 0, delta = 0, time = 0 } = a;
  if (id === 'phone' && ++s.scrolls > 2) stress = 8;
  if (id === 'bed' || id === 'phone') s.rests++;
  if (delta > 0 && s.energy < 25) delta = Math.round(delta / 2);
  else if (delta > 0 && s.stress > 75) delta = Math.round(delta * 0.7);
  s.clock = Math.min(1440, s.clock + time);
  if (a.task && NAMES[a.task]) {
    const closed = a.task === 'assignment' && s.clock > s.due;
    if (closed) s.late = true; else s[a.task] = clamp(s[a.task] + delta);
  }
  if (id === 'door') s.attended = true;
  if (before.clock < s.due && s.clock >= s.due && s.assignment < 100) stress += 18;
  if (before.clock < 1320 && s.clock >= 1320 && s.group < 100) stress += 15;
  s.energy = clamp(s.energy + energy);
  s.stress = clamp(s.stress + stress);
  s.over = s.clock >= 1440 || s.energy <= 0 || s.stress >= 100;
  const d = { energy: s.energy - before.energy, stress: s.stress - before.stress, time: s.clock - before.clock };
  s.history.push({ at: hhmm(before.clock), did: label, ...d, assignment: s.assignment, exam: s.exam, group: s.group });
  let note = a.task && s[a.task] > before[a.task] ? `${NAMES[a.task]} is now ${s[a.task]}%.` : d.time ? `That took ${d.time} minutes.` : 'No time lost.';
  if (s.clock > s.due && s.assignment < 100) note += ' The assignment deadline has passed.';
  else if (s.energy < 25) note += ' Your energy is dangerously low, so work now counts for half.';
  else if (s.stress > 75) note += ' Stress is high and slowing you down. Make room to breathe.';
  else if (s.assignment < 100 && s.due - s.clock < 240) note += ` Only ${s.due - s.clock} minutes until the assignment is due.`;
  else if (id === 'phone' && s.scrolls > 2) note += ' The scrolling has stopped helping.';
  else if (id === 'bed') note += ' Resting cost time but bought you focus.';
  return { d, note: `${label}: ${note}` };
}
export function ending(s) {
  const done = [s.assignment >= 100, s.exam >= 70, s.group >= 100, s.attended].filter(Boolean).length;
  if (s.energy <= 8 || s.stress >= 85) return 'burnout';
  if (done < 3 || s.assignment < 100) return 'disaster';
  return s.energy >= 35 && s.stress <= 55 && s.rests > 0 ? 'balanced' : 'achiever';
}
const c = (label, time, energy, stress, task, delta) => ({ label, time, energy, stress, task, delta });
export const EVENTS = [
  { title: 'Surprise quiz announced', when: s => s.exam < 70, text: 'Your professor posts: "Short quiz tonight. It counts."', choices: [c('Cram right now', 45, -10, 8, 'exam', 15), c('Trust what you know', 0, 0, 12)] },
  { title: 'Teammate has vanished', when: s => s.group < 100, text: 'Rohan was doing the slides. Rohan has been offline since yesterday.', choices: [c('Cover his slides', 60, -10, 6, 'group', 25), c('Send a firm message', 10, -2, 10, 'group', 5)] },
  { title: 'Deadline moved forward', when: s => s.assignment < 100 && s.due === 1200 && s.clock < 960, text: 'The portal now closes at 18:00 instead of 20:00.', due: 1080, choices: [c('Outline a faster plan', 20, -5, 4, 'assignment', 12), c('Panic quietly', 0, 0, 14)] },
  { title: 'Home is calling', when: () => true, text: 'Mum needs help sorting out a form. She says it is "quick".', choices: [c('Help her properly', 45, -5, -8), c('Call back later', 0, 0, 10)] },
  { title: 'Friends at the door', when: s => s.stress > 40, text: '"You look awful. Chai, twenty minutes, no syllabus talk."', choices: [c('Go for chai', 30, 10, -15), c('Stay at the desk', 0, -3, 6)] },
  { title: 'Your head is pounding', when: s => s.energy < 55, text: 'The screen is swimming. When did you last eat?', choices: [c('Cook a real meal', 40, 15, -6), c('Push through', 0, -10, 8)] },
  { title: 'Laptop update', when: s => s.assignment > 0, text: 'Restarting now. Please do not turn off your computer.', choices: [c('Wait and stretch', 30, 4, 2), c('Rewrite notes by hand', 30, -6, -2, 'exam', 10)] }
];
// Trust nothing from the model: clamp every number.
export function cleanEvent(e) {
  if (!e?.title || !e?.text || !Array.isArray(e.choices) || e.choices.length < 2) return null;
  return { title: String(e.title).slice(0, 60), text: String(e.text).slice(0, 220),
    choices: e.choices.slice(0, 2).map(x => c(String(x.label || 'Deal with it').slice(0, 45), clamp(x.time, 0, 90),
      clamp(x.energy, -20, 15), clamp(x.stress, -15, 20), NAMES[x.task] ? x.task : undefined, clamp(x.delta, -20, 25))) };
}
export function localReport(s) {
  const h = s.history, n = w => h.filter(x => x.did === w).length;
  const worst = [...h].sort((a, b) => (b.stress - b.energy) - (a.stress - a.energy))[0];
  const best = [...h].sort((a, b) => (b.energy - b.stress) - (a.energy - a.stress))[0];
  const finish = h.find(x => x.assignment >= 100);
  const tips = [];
  if (!finish) tips.push('Start the assignment before anything else. It has the earliest deadline.');
  if (s.exam < 70) tips.push('Go to class, then revise at least three times to reach 70%.');
  if (s.group < 100) tips.push('The group project needs three sessions. Spread them out before 22:00.');
  if (s.energy < 35) tips.push('Nap before energy drops under 25, or your work counts for half.');
  if (s.stress > 55) tips.push('Limit coffee and take a break before stress passes 75.');
  tips.push('Alternate heavy work with short recovery.', 'Check deadlines again after every interruption.', 'Finish one task before opening the next.');
  return {
    time: `You made ${h.length} decisions and reached ${hhmm(s.clock)}. You scrolled ${s.scrolls} times.`,
    priorities: `Assignment ${s.assignment}%${finish ? `, finished by the ${finish.at} session` : ''}. Exam ${s.exam}%, group ${s.group}%, class ${s.attended ? 'attended' : 'missed'}.`,
    wellbeing: `You ended with ${s.energy} energy and ${s.stress} stress after ${s.rests} breaks and ${n('Drink coffee')} coffees.`,
    mistake: worst ? `"${worst.did}" at ${worst.at} hit you hardest (energy ${worst.energy}, stress ${worst.stress >= 0 ? '+' : ''}${worst.stress}).` : 'None yet.',
    best: best ? `"${best.did}" at ${best.at} gave you the most breathing room.` : 'None yet.',
    tips: tips.slice(0, 3)
  };
}
