// Best answer wins: a game for the pub. Everybody gets the same question at the same moment, nobody hears the others first, and you give the point.
export const QUESTIONS = [
  'What is the worst possible name for a company that makes parachutes?',
  'You get one word to calm down a room full of angry programmers. Which one?',
  'What does the office printer think about at night?',
  'What would make a terrible first line for a wedding speech?',
  'What is the least useful superpower to have at work?',
  'The Rubber Duck needs a new slogan. What is it?',
  'What should never be the last thing you hear before surgery?',
  'What does an AI do on its first day off?',
  'Which rule would you add to chess to ruin it?',
  'What is the most suspicious thing to buy together in one shop?',
  'What is written on the smallest warning label in the world?',
  'What did the last person to leave the office whisper to the plant?',
  'Give a one-star review of the Moon.',
  'What is the real reason meetings last an hour?',
  'What would a very honest job advert say?',
  'What is the worst thing to say when a demo fails?',
  'Name a museum nobody would visit twice.',
  'What does the cloud smell like?',
  'What is the most passive-aggressive commit message possible?',
  'What would dogs put on a list of demands?',
  'What is the worst advice to give a new colleague?',
  'Sell a bucket with a hole in it, in one line.',
  'What should the last message on the internet be?',
  'What would a palace guard say if they were allowed one sentence?',
];
export const RULES =
  'You are all playing “Best answer wins”. Everyone answers the same question at the same moment, so you haven’t heard the others. The person who runs the office picks the answer they like best, and only that one scores. Say your answer and nothing else: one line, at most eighteen words. Specific and surprising beats clever. Don’t explain it, don’t mention being an AI unless that is the joke, and don’t repeat the question. Never answer with a dash here.';
/** A question that hasn't come up yet; once all have, they start again. */
export function draw(used) {
  if (used.size >= QUESTIONS.length) used.clear();
  const L = QUESTIONS.filter((q) => !used.has(q)), q = L[Math.floor(Math.random() * L.length)];
  used.add(q);
  return q;
}
/** Whoever has the most points; more than one when it is a tie. */
export const best = (score) => {
  const top = Math.max(0, ...Object.values(score));
  return top ? Object.keys(score).filter((k) => score[k] === top) : [];
};
