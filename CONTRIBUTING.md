# Working on Open Plan

You need Node 22 or newer and git 2.38 or newer. There is nothing to install and no build step.

    node bin/open-plan.mjs      # opens the office
    npm test                    # about ten seconds, no accounts, uses nobody's allowance

Changes in `web/` show when you reload the page. Changes in `office/` or `office.mjs` need a restart. To try things without touching your own agents, give the office other notes and another port:

    OFFICE_HOME=/tmp/plan node bin/open-plan.mjs --port 4200

## The tests

- `use.test.mjs`: counting and limits.
- `limits.test.mjs`, `door.test.mjs`: a whole office with stand-in agents (`test/agent.mjs`).
- `copies.test.mjs`, `moments.test.mjs`: own copies of a project.
- `jobs.test.mjs`: jobs handed out in a meeting.
- `game.test.mjs`: the game in the pub.
- `real/agents.mjs`: starts your real Claude Code, Codex and Grok in an office of its own and checks that they answer, ask before they write, take no for an answer, stop, remember after a restart, ask each other, meet, and work several at once. `npm run test:real` runs it. It takes about a minute and uses a little of your allowance, so `npm test` leaves it out. `REAL=claude,codex` picks who, `CROWD=6` how many work at once. Whoever is at a usage limit is skipped, and the reason is shown.

They don't cover how the room looks, the real agent programs, or voices. Try those by hand, and say in your pull request what you tried and on which system.

## What to keep to

- **No dependencies** in the program. It runs commands on people's computers, so everybody should be able to read all of it.
- **Own copies never repair or tidy up.** One `git merge --ff-only` is the only step that changes somebody's project. If anything is unclear, refuse and say why. A change in `office/copies.mjs` needs a test.
- **Nothing is hidden.** A question for permission shows the exact command. Only a plain yes is a yes.
- **Agents run as the owner's own program with the owner's own sign-in.** The office never asks for, reads or passes on a sign-in.
- **Everyday words** in everything people read. Say what happened and what they can do now.

## Adding a kind of agent

If the program speaks the [Agent Client Protocol](https://agentclientprotocol.com), one line in `office/kinds.mjs` is enough: its name, the program, the options that start it, and how to install it and sign in. `test/acp-agent.mjs` is a stand-in for trying things out. Say in your pull request whether you tried it with the real program.

Anything else needs a connection of its own. A class in `office/agents.mjs` offers `turn`, `steer`, `answer`, `interrupt`, `stopTask` and `stop`, and tells the office what happens through `on(kind, value)`. The top of that file describes both. If the program says what it used, pass that on with `on('use', { n })`, in new tokens, or limits won't work for it.

## Pictures, people and sounds

Only add what may be shared under an open licence, and add its source and licence to `web/CREDITS.txt`.

What the practice agents say on the public page is recorded once, in `web/data/said`. If you change one of their lines, run `node site/record.mjs` with the folder of Kokoro's files. A line that isn't recorded is shown, but not heard.
