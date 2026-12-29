// The people on the sample page and the work on their screens. Everything here is made up.
const w = (path, text, d, s) => ({ k: 'write', path, diff: text.split('\n').map((l) => '+' + l).join('\n'), d, s }),
  e = (path, diff, d, s) => ({ k: 'edit', path, diff, d, s }),
  r = (path, text, d, s) => ({ k: 'read', path, text, d, s }),
  sh = (cmd, out, d, s, bad) => ({ k: 'run', cmd, t: '', out, d, s, ...(bad && { bad }) }),
  q = (q, out, d, s) => ({ k: 'search', q, out, d, s }),
  p = (url, t, out, d, s) => ({ k: 'page', url, t, out, d, s });
const TEST = `import { total } from './cart.js';

test('adds tax once, on the sum', () => {
  const cart = [
    { price: 9.99, qty: 3 },
    { price: 4.25, qty: 2 },
  ];
  expect(total(cart, 0.2)).toBe(46.16);
});`;
export const SAMPLES = [
  {
    name: 'Nora',
    as: 'claude',
    title: 'Answer the support inbox',
    st: 'work',
    from: 3,
    steps: ['Read the new messages', 'Group them by topic', 'Draft replies', 'Check the tone'],
    end: 'Thirty-one replies are drafted.',
    work: [
      r(
        'inbox/monday.md',
        '# Monday, 38 new\n\n**Ruth** The blue one arrived, but I ordered green. Can I swap it?\n\n**Dan** Is there a way to change the address on order 2291?\n\n**Mei** It has been 45 days, and I would still like a refund. It never fitted.\n\n**Olu** Great service last week, thank you!\n\n**Pat** The code WINTER does not work at checkout.',
        14,
        0,
      ),
      w(
        'inbox/topics.csv',
        'Topic,Messages,Oldest,Reply\nWrong item,9,2 days,Swap for free\nChange address,7,1 day,Do it and confirm\nRefund,6,45 days,Check the policy\nDiscount code,8,3 days,Send a new code\nThanks,8,1 day,Say thank you',
        16,
        1,
      ),
      r(
        'policy/refunds.md',
        '# Refunds\n\nWe refund within **30 days**, no questions asked.\n\nAfter that, offer store credit, or ask the person who runs the shop.',
        11,
        2,
      ),
      w(
        'replies/ruth.md',
        'Hi Ruth,\n\nSorry about the mix-up. A green one is on its way today, and you can keep the blue one or send it back with the label in the box. Either is fine.\n\nIt should be with you by Thursday.\n\nBest,\nNora',
        17,
        2,
      ),
      {
        ask: 'A customer wants a refund after 45 days. The policy says 30. What should I do?',
        o: ['Refund it anyway', 'Offer store credit', 'Keep to the policy'],
      },
      w(
        'replies/mei.md',
        'Hi Mei,\n\nThank you for writing, and I am sorry it never fitted.\n\nI checked with the person who runs the shop, and here is what we can do for you.\n\nBest,\nNora',
        16,
        2,
      ),
      e(
        'replies/pat.md',
        ' Hi Pat,\n \n-The code expired.\n+You are right, that code stopped working on Friday. Here is a new one that works until the end of the month: SPRING10.\n \n Best,',
        12,
        3,
      ),
    ],
  },
  {
    name: 'Theo',
    as: 'grok',
    title: 'Find a venue for the spring offsite',
    st: 'done',
    from: 99,
    steps: ['List venues within two hours', 'Check dates for 24 people', 'Compare prices'],
    end: 'Three places fit, all under budget.',
    work: [
      q(
        'group venues two hours from London 24 people',
        'Millbrook Farm, Kent\nBarn for 30, rooms for 26, two meeting rooms, from £95 a person\nThe Old Boathouse, Oxfordshire\nOn the river, sleeps 24, one large room, from £110 a person\nHarrow Hill House, Sussex\nCountry house for groups of 20 to 40, from £88 a person',
        12,
        0,
      ),
      w(
        'offsite/venues.csv',
        'Venue,Travel,Sleeps,12 to 13 May,Per person,Total\nMillbrook Farm,1h 20,26,Free,£95,"£2,280"\nThe Old Boathouse,1h 35,24,Free,£110,"£2,640"\nHarrow Hill House,1h 50,40,Free,£88,"£2,112"',
        14,
        2,
      ),
    ],
  },
  {
    name: 'Priya',
    as: 'grok',
    title: 'Compare what competitors charge',
    st: 'work',
    from: 2,
    steps: ['Collect public price pages', 'Put them in one table', 'Write what stands out'],
    end: 'The table and a half-page summary are ready.',
    work: [
      q(
        'team planning tools pricing',
        'Tidewell: Plans and pricing\nFree for 3 people, then £9 a person a month\nMarlow Boards: Pricing\nFrom £12 a person a month, yearly billing only\nPebble: What it costs\nOne price, £49 a month for any team size',
        13,
        0,
      ),
      p(
        'https://tidewell.example/pricing',
        'Tidewell: Plans',
        'Free\nUp to 3 people, 5 boards, 30 days of history.\nTeam, £9 a person a month\nUnlimited boards, a year of history, guests.\nBusiness, £19 a person a month\nSign-in with your company account, audit log, priority help.',
        15,
        0,
      ),
      p(
        'https://marlow.example/pricing',
        'Marlow Boards: Pricing',
        'Every plan is billed yearly.\nStarter, £12 a person a month\nPlus, £18 a person a month\nYou can try Plus for 14 days without a card.',
        15,
        0,
      ),
      w(
        'pricing/compare.csv',
        'Tool,Free plan,Lowest price,Billing,10 people a year\nTidewell,3 people,£9,Monthly,"£1,080"\nMarlow Boards,None,£12,Yearly,"£1,440"\nPebble,None,£49 flat,Monthly,£588\nUs,5 people,£8,Monthly,£960',
        20,
        1,
      ),
      w(
        'pricing/summary.md',
        '# What stands out\n\nWe are the cheapest per person, but **Pebble** beats everyone for teams of ten or more, because it charges one price for the whole team.\n\n- Two of three have no free plan. Ours is a reason to choose us.\n- Only Marlow makes people pay for a year up front.\n- Nobody shows a price for teams above 100.\n\n## Worth trying\n\nA flat price for small teams, next to the one per person.',
        26,
        2,
      ),
    ],
  },
  {
    name: 'Sam',
    as: 'codex',
    title: 'Fix the failing checkout test',
    st: 'work',
    from: 2,
    steps: ['Reproduce the failure', 'Find the cause', 'Write the fix', 'Run every test again'],
    end: 'Checkout passes again.',
    work: [
      sh(
        'npm test -- checkout',
        '> shop@4.2.0 test\n> vitest run checkout\n\n checkout.test.js\n   ✓ empties the cart after paying\n   ✓ keeps the voucher code\n   ✗ adds tax once, on the sum\n     expected 46.17 to be 46.16\n\n Tests  1 failed, 2 passed\n Time   1.84s',
        13,
        0,
        1,
      ),
      r('src/checkout.test.js', TEST, 9, 1),
      r(
        'src/cart.js',
        'const round = (n) => Math.round(n * 100) / 100;\n\n// tax is a fraction: 0.2 is 20%\nexport function total(cart, tax) {\n  let sum = 0;\n  for (const line of cart) {\n    sum += round(line.price * line.qty * (1 + tax));\n  }\n  return round(sum);\n}',
        11,
        1,
      ),
      {
        ask: 'The test fails because tax is rounded on every line. Change the test, or round once at the end?',
        o: ['Round once at the end', 'Change the test'],
      },
      e(
        'src/cart.js',
        ' export function total(cart, tax) {\n   let sum = 0;\n   for (const line of cart) {\n-    sum += round(line.price * line.qty * (1 + tax));\n+    sum += line.price * line.qty;\n   }\n-  return round(sum);\n+  return round(sum * (1 + tax));\n }',
        15,
        2,
      ),
      sh(
        'npm test',
        '> shop@4.2.0 test\n> vitest run\n\n   ✓ cart.test.js (9)\n   ✓ checkout.test.js (3)\n   ✓ vouchers.test.js (6)\n   ✓ shipping.test.js (11)\n\n Tests  29 passed\n Time   3.12s',
        14,
        3,
      ),
    ],
  },
  {
    name: 'Ines',
    as: 'claude',
    title: 'Turn the board notes into actions',
    st: 'work',
    from: 1,
    steps: ['Read the notes', 'Pull out decisions', 'Assign owners'],
    end: 'Eleven actions, each with an owner.',
    work: [
      r(
        'board/december.md',
        '# Board, 14 December\n\nHiring stays paused until March, except for support.\n\nThe new site goes live in January. Kim wants to see it a week before.\n\nWe agreed to try a smaller price for schools. Someone should talk to three of them first.\n\nThe lease on the second floor ends in June.',
        15,
        0,
      ),
      w(
        'board/actions.md',
        '# Actions from the December board\n\n## Decided\n\n- Hiring is paused until March, except for support.\n- The new site goes live in January.\n- We try a lower price for schools.\n\n## Who does what\n\n1. **Kim** reviews the site a week before it goes live.\n2. **Jo** talks to three schools by 20 January.\n3. **Ari** asks for two quotes for the second floor.\n4. **Kim** posts the support role this week.',
        30,
        1,
      ),
      w(
        'board/actions.csv',
        'Action,Owner,By\nReview the new site,Kim,8 January\nTalk to three schools,Jo,20 January\nTwo quotes for the floor,Ari,31 January\nPost the support role,Kim,Friday',
        18,
        2,
      ),
    ],
  },
  {
    name: 'Leo',
    as: 'codex',
    title: 'Match invoices to payments',
    st: 'work',
    from: 1,
    steps: ['Load March invoices', 'Match by amount and date', 'List what’s left'],
    end: 'Only four invoices are unmatched.',
    work: [
      r(
        'finance/march.csv',
        'Invoice,Customer,Date,Amount\n1041,Alder & Co,02 Mar,"1,250.00"\n1042,Finch Studio,03 Mar,480.00\n1043,Bay Clinic,03 Mar,"2,100.00"\n1044,Rowan Ltd,05 Mar,96.50\n1045,Finch Studio,09 Mar,480.00\n1046,Moss Garden,11 Mar,315.00\n1047,Tern Shipping,12 Mar,"5,400.00"\n1048,Alder & Co,16 Mar,"1,250.00"',
        13,
        0,
      ),
      w(
        'finance/match.py',
        "import csv\nfrom collections import defaultdict\n\npaid = defaultdict(list)\nfor row in csv.DictReader(open('payments.csv')):\n    paid[row['Amount']].append(row)\n\nleft = []\nfor inv in csv.DictReader(open('march.csv')):\n    # the same amount within ten days counts as paid\n    match = [p for p in paid[inv['Amount']] if near(p, inv)]\n    if match:\n        paid[inv['Amount']].remove(match[0])\n    else:\n        left.append(inv)\n\nprint(len(left), 'left')",
        24,
        1,
      ),
      sh('python3 finance/match.py', '61 invoices, 57 matched\n4 left', 9, 1),
      w(
        'finance/unmatched.csv',
        'Invoice,Customer,Date,Amount,Why\n1044,Rowan Ltd,05 Mar,96.50,No payment yet\n1059,Bay Clinic,21 Mar,"2,100.00",Paid 1 pound less\n1071,Wren Books,28 Mar,64.00,No payment yet\n1077,Moss Garden,30 Mar,315.00,Two invoices the same',
        18,
        2,
      ),
    ],
  },
  { name: 'Ada', as: 'claude', st: 'free' },
  { name: 'Omar', as: 'bot', st: 'free' },
];
/** What a practice agent does with a job you give it: it shows the way of working and never pretends to have a result. */
export const practice = (job) => [
  w(
    'job.md',
    `# ${
      job.split('\n')[0].slice(0, 90)
    }\n\nThis is a practice run. Nothing here reaches your files.\n\n- Read the request\n- Work out what is needed\n- Do the work\n- Check it`,
    14,
    0,
  ),
  sh('ls', 'job.md  notes  drafts', 7, 1),
  { maybe: 1 },
  w(
    'drafts/first.md',
    `# First draft\n\nWith a real agent, this is where the work on “${
      job.split('\n')[0].slice(0, 70)
    }” would appear as it is written.\n\nRun the office on your own computer to bring one in.`,
    16,
    2,
  ),
  sh('wc -w drafts/first.md', '      34 drafts/first.md', 7, 3),
];
