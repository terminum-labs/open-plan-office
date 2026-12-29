# Open Plan

![The office, with agents at their desks](stills/1-meeting-golden-hour.jpg)

An office you walk around in, where the people are your AI agents. Talk to them, give them work, call a meeting, take them to the pub. They come over when they are done and when they need a decision, and they ask each other for help.

Walk around it in your browser, with practice agents: [openplan.terminum.ai](https://openplan.terminum.ai)

## Start

If you got a line to paste from the Open Plan page, that is all you need. From this folder:

    npm install -g .     # once
    open-plan            # opens the office and shows it in your browser
    open-plan check      # what is ready on this computer, and what to do about the rest

It needs Node 22 or newer and downloads no other packages. `node office.mjs` works without installing; then open the link it prints yourself. The link has a key in it that is new at every start, so that nobody else on the computer can get in. `open-plan --help` lists the rest. So far it has been tried on a Mac only. Linux is untested, and on Windows it probably doesn't find the agent programs yet. Without any agent program the people only practise: they move, talk and ask, but do no real work.

## Who can work here

| Runs on | What you need | How it connects |
|---|---|---|
| Claude Code | `claude`, signed in | started by the office in the folder you choose |
| Codex | `codex`, signed in (the ChatGPT app for Mac includes it) | the same |
| Grok | `grok`, signed in with `grok login` | the same |
| Gemini CLI, GitHub Copilot | the program, signed in | the same |
| Devin | `devin`, signed in with `devin auth login` | the same. Devin Cloud works on a computer of its own, not in your folder |
| Your own | any program that speaks the [Agent Client Protocol](https://agentclientprotocol.com) | its command, under Connect, More agents |
| Grok bot | a bot you already have in the Grok app | a routine with a webhook, see below |

Every person carries a label with what they run on. Connect shows what is ready. A new agent can start fresh or from a conversation you already had in Claude Code, Codex or Grok on this computer. Agents run under your own accounts, settings and limits. You choose what each may do alone when you bring them in, and can change it in their conversation: ask first, edit files, or decide alone.

The programs below Grok in the table share one connection. It has been tested with a stand-in, not yet with the real programs. What they ask before doing is up to their own settings; the office passes the question on. Some may go ahead without asking. Some don't report what they use, and then a limit can't stop them. goose, Qwen Code, Kimi, Kiro, Mistral Vibe, Auggie, Cline and Kilo show up too when they are installed.

## Work

- Their screen shows the real thing: a terminal while a command runs, the file as it is written with what changed, a document, a table, a web page. Walk up and press R to read it.
- Give somebody a job and stay: they go to their desk and get on with it while you watch over their shoulder, and turn to you when they have something to say.
- Word, Excel, PowerPoint and PDF files they make, also with a script, are listed under the job and open in the office. Layout and pictures of Word and PowerPoint files are not shown, only the text and tables.
- In the conversation the same steps are folded away under each answer. The files a job made or changed are listed under it, with how many lines came and went. They open there, and "What changed" shows just the changes.
- When they ask for permission you see the exact command. Answer with a button, or say what you want instead ("no, use npm"): anything other than a plain yes is never taken as permission. For longer jobs there is "Allow commands until this job is done" (or file changes): it covers that kind of question and that one job, and ends with Stop or when you change what they may do.
- Say something while they work and they take it in. Or press Next job to line it up, take it back, or have it done now.
- Several on one project: with "Own copy" each of them works in a git worktree on a branch of its own, so nobody writes over anybody. It is on by itself when somebody else is already in that project or you bring in more than one. "See what changed" shows every difference first. When a job is done, "Bring into …" saves the work as a commit and merges it into the branch you are on.
  - It is tried out first without touching your project. If two changed the same thing, your project stays as it was and they can sort it out in their copy.
  - It stops, and says why, when something of yours is in the way: changes you haven't committed in the same files, a file that git ignores (such as `.env`) with the same name, results in a notebook that a filter of the project keeps out of git, or a merge you haven't finished. If you are on a branch without the commits the copy started from, it asks before bringing those in too.
  - Letting somebody go clears their copy away only if everything in it has reached the project. Otherwise it stays, and the office tells you on which branch. Copies live in `~/.open-plan/copies`.
  - The merge is made off to the side, and your project then moves on to it in one step that git takes or refuses, and the office itself never repairs or writes over a file of yours. If the disk is full or a file is locked, git may stop partway: then you are told which files changed. Hooks that check merges (`pre-merge-commit`, `commit-msg`) are therefore not asked; `pre-commit` is, when the work is saved in the copy.
  - If a commit would be left without a branch, the project keeps a pointer to it: `git for-each-ref refs/open-plan` lists them.
  - It needs git 2.38 or later.
- Stop one, stop a single thing they left running, or stop everyone. Stopping also ends the commands they started, and jobs you had lined up wait until you press Start or Carry on. A stopped job can be carried on, also after a restart, and jobs you had lined up are still there.
- Search looks through everything that was said and takes you to the line. The pencil under one of your own messages puts it back in the box, to change and send again.
- Press the microphone and talk. It waits through short pauses and sends your words when you stop; press it again to send at once. Agents stay quiet while you speak and are told that your words were spoken. If the browser wasn't sure, or an agent is waiting for your permission, the text stays in the box for you to check. Choose your language under Voices. Your browser turns the speech into text and may send it to its maker; Chrome and Safari can do this, some others can't. In the chat for everyone, say a name or "everyone".
- Type / for what an agent's own program can do: your Claude Code commands and skills (/code-review, /compact, your own), Grok's commands, or $ for Codex skills. Type @ for a person. /clear is a fresh start.
- Attach files and pictures with +, by pasting, or by dropping them in.
- Regular jobs, under the three dots: the same job every weekday, every day, every hour or every 30 minutes. They run only while the office is running, one at a time, and use your allowance each time. One that comes up more than 12 hours late is skipped.
- Come back after 20 minutes or more and you see what happened while you were away: who needs you, what is finished, what isn't.
- The three dots: model, effort, voice, earlier jobs, and a fresh start that forgets the conversation.

Some agents think for a while before they answer, depending on their effort setting. You see it: they look away, and the line under their name counts "Thinking, 12 s".

"Above" shows the whole office at once, cut open so that no beams or lamps are in the way: everybody's name, what they are on right now and who needs you. Click a name to talk to them.

Agents tell the office when a job from a meeting is finished or still waiting for something, with a line you don't see. The tick next to a job marks it as done yourself, and lets whoever waited for it start.

The whiteboard by the bookshelves shows what the last meeting decided and who has done their part, or else what is on this week.

## Talking

- To one: walk up and type, or use the microphone where the browser has one (some browsers send the sound to their maker to turn it into text).
- To the room: "Everyone" at the top of the list. `@name` asks one, `@everyone` asks up to eight.
- To a few: Meeting. Up to seven come to the glass meeting room and sit down with you. Everyone answers at once; name someone to ask only them. Or give them a topic: they discuss it among themselves, you can step in or stop them, and at the end one of them writes down what was decided and who does what. One press hands the jobs out. A job that builds on somebody else's waits for it, then starts by itself with what came out of it; you can also start it straight away. Earlier meetings are kept.
- Off work: Pub (or P at the office door). Up to five walk over to The Rubber Duck with you. They are told to relax and not to do any work there, they answer one after another, and they hear each other. Someone in the middle of a job can't come.
- To each other: ask one to ask another. They write `@name` on a line of its own and the office carries it over, at most four times back and forth. Claude Code's own tools for messaging your other sessions, notifying your phone, starting jobs in the cloud or setting timers are switched off for people in the office.

Starting `office.mjs` a second time points you to the one already open. Ctrl+C closes the office and everyone's program with it. A page that is still open says the office has stopped and comes back by itself when you start it again, with the conversation you had open and what you were typing.

At most eight work at once (`OFFICE_AT_ONCE=12 open-plan` for more); the rest are listed under Up next. Anyone waiting for your answer doesn't take up a place. Agents and conversations are kept in `~/.open-plan` (or `~/.london-office`, if you had it before it was called Open Plan) and are there after a restart.

## What they use, and limits

Connect shows what Claude Code, Codex and Grok used here today, and for Claude Code and Codex how much of your plan is gone. The three dots in a conversation show it for one agent. There are three limits, all off until you set them:

- one agent, a day
- everybody together, a day
- a share of a plan, for example "stop at 80%". This counts everything on that plan, also what you did outside the office.

Whoever reaches a limit stops where they are and says so. "Allow more today" lets them go on. Otherwise what was waiting starts the next day, or when the plan starts again; a job that was stopped waits for Carry on. Regular jobs are left out while a limit holds, and a meeting goes on without them.

Counted are new tokens: what an agent reads for the first time and what it writes. Text it reads again costs its provider's plan much less and is left out. The dollar figure for Claude Code is its own estimate at API prices, not what you are charged on a plan. A step that is already under way is finished first, so an agent can end somewhat over a limit. Grok reports only after an answer, so it stops there, and it doesn't say how much of a plan is left.

## For fun

- When somebody finishes a job they cheer, and the people nearby look round and clap. Turn it off under You.
- **Party** turns the lights down and brings everybody to the dance floor. Their jobs carry on meanwhile, and the names still show who is working. Whoever needs a decision still comes to you.
- **Best answer wins**, in the pub with two or more: everybody gets the same question at the same moment without hearing the others, and you pick the best answer. Three questions make a game. Between questions you can type your own. Each answer is an ordinary turn for the agent and uses a little of your allowance.
- **Toss** (or T, next to a bin) is paper in the bin. Hold, let go, and take a step back after every hit. Colleagues have opinions. A small robot called the Intern picks up what you miss.
- **Photo** lines everybody up for a team photo with their names on it, to save or post.
- **Film** records up to a minute of what you see, with names, captions and sound, as a video to save and post. Nothing is uploaded. With "Hide real work" on, screens, the wall and the boards show made-up work. Names and everything said aloud are still in the clip, so watch it before you post it.

## Colleagues

Off until you turn it on, and off again after every restart. Connect, "Share the office", "Start sharing" gives you an invite. Somebody running Open Plan on their own computer pastes it in the same place. They must be able to reach your computer, so the same network or a VPN.

You then see each other walk around, each other's agents at their desks, and a chat between people. Everybody keeps their own agents on their own computer and subscription: colleagues see an agent's name, what it runs on, whether it is busy and, if you leave the box ticked, the title of its job. They can't give it work or read its files, conversation or screen.

## Bringing in a Grok bot

New agent, Grok bot, "Copy the message", and send that to your bot. It makes a routine with a webhook and tells you an address and a key; paste both. What you say goes to the webhook. The bot answers by running `office/reply.mjs` on this computer, so it needs permission to run commands here, which Grok asks you for. Grok allows 200 runs an hour for each routine. Bots can't be made from outside the Grok app.

## Voices and sounds

Kokoro is the standard voice: free, and it runs on this computer. Its files (about 340 MB, or 100 MB where the browser can't use the graphics chip) come from huggingface.co when you press the button under Voices, and are kept in `~/.open-plan/kokoro`. Until then people only show text. The code that runs it loads from jsdelivr.net each time. ElevenLabs or Grok's voices work with your own API key, and the computer's own voices are there too. Keys can also come from `ELEVENLABS_API_KEY` and `XAI_API_KEY`. Each person has a voice of their own, changed under the three dots in their conversation. Keys, footsteps, the coffee machine and the pub fire are made in the browser, not recorded; turn them off under Voices.

## Safety

`office.mjs` listens only on this computer and refuses requests from other sites. Nothing an agent or a colleague writes can run in the page, and no other site can show the office inside itself. While you share, one extra port (4181, or the next free one) is open to your network. It answers only messages sealed with the key inside the invite (AES-256-GCM), so treat an invite like a password; stopping makes it worthless. `OFFICE_SHARE_PORT` and `OFFICE_SHARE_HOST` choose the port and address. It never sees your sign-ins. Keys and conversations are stored in a file only you can read.

## Putting the demo on the web

The page can also go online, with practice agents only. Nothing in it can reach a computer, an account or a real agent.

```bash
node site/build.mjs && node site/serve.mjs
```

This makes the public copy in `site/dist` and opens it on port 8080. The `Dockerfile` does the same for a host. It never runs the program that runs agents; that goes along only packed, for people to install. **Never put `office.mjs` itself on the internet:** whoever can open it can run commands on that computer.

| Setting, when it starts | What it does |
|---|---|
| `SITE_URL` | The address it will have, for the picture and title that posts show |
| `SITE_SOURCE` | Where people can get Open Plan. Without it, the page says the download isn't public yet |
| `SITE_DOWNLOAD` | `yes`: the page asks for an email and then shows how to install Open Plan, which this server hands out as `open-plan.tgz`. Whoever has it has the code. The email isn't checked, and somebody who knows the address can skip the form |
| `SITE_SIGNUP` | `waitlist` (an email form that goes to Terminum) or `open` (straight to Terminum's sign-in) |
| `SITE_OFFER` | One sentence about free credit. Set it only when the credit is really given |

The badge and the sign-up are in `web/host.js`, and show only in this copy. The server writes totals to its log once a minute, such as how many people opened the office or gave somebody a job. It uses no cookies and keeps nothing about visitors. Everything it shows comes from its own server. In some browsers, using the microphone sends the sound to the browser's maker to be turned into text; the page says so.

## Files

- `office.mjs`: the program. `office/agents.mjs` speaks to the agents' programs; `kinds.mjs` lists them; `room.mjs` who is here and who says what to whom; `work.mjs` what counts as one step of work; `voices.mjs` speech; `reply.mjs` how a Grok bot answers.
- `office/copies.mjs`: own copies of a project (git worktrees). `office/use.mjs`: counting and limits. `bin/open-plan.mjs`: the command; `office/doctor.mjs`: `open-plan check`.
- `test/`: the tests, with stand-in agents; `npm run test:real` runs `test/real/agents.mjs` with your real ones. See `CONTRIBUTING.md`.
- `web/`: the page, no build step. `play.js` the paper toss, the robot, the team photo and the first day on the public page; `app.js` agents, talking, launching, meetings; `desk.js` what is on their screens; `text.js` how answers and steps are drawn; `samples.js` the practice jobs; `sound.js` the sounds of the room; `voice.js` and `kokoro.js` speech; `world.js` the office, the pub and walking; `people.js` the people; `film.js` the camera look; `fun.js` cheering, the party and the pub game; `party.js` its lights and music; `clips.js` filming; `walk.js` finding a way; `link.js` the line to `office.mjs`; `mates.js` colleagues, with `office/shared.mjs` behind it.
- `room/`: how the room, light and people were made, with Blender 5. `get.py` fetches the source models (1.6 GB); then `office.py`, `bake2.py -- <two|gold|dusk> 512 768 2048`, `export2.py`, `probe.py`, `pack_room.py`, `grain.py`, `seams.py`, `smooth.py`, `air.py`. After changing one end of the office, bake and export only that part (`bake2.py -- two 512 768 2048 LA,LB`) and run `part.py <data folder> L` instead of the three packing steps before `seams.py`; for furniture alone, `partb.py <data folder> LB,MB,RB`; `person.py` and `pack_people.py` for the people. The pub: `pub.py`, then `run_pub.sh <data folder>`. `pano.sh` renders the view inside a copy of Boris Bikes. The scripts still expect the folders they were written in.
- `stills/`: pictures of it running. `web/CREDITS.txt`: whose work is in here.

## Licence

The code is under the MIT licence, see `LICENSE`. The people, furniture, view and voices come from others and keep their own licences. They are listed in `web/CREDITS.txt`.
