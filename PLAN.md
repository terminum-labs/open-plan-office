# Open Plan

An open-source 3D office where people work with their own coding agents. It is a real place: a top-floor room opposite St Paul's, looking out at the London of Boris Bikes.

## What made Boris Bikes work, and what we take from it

| Boris Bikes | The office |
|---|---|
| A real place: real streets and docks | One real address with a real view, rendered by the game itself |
| Opens at London's real hour, in its real weather | The same hour and weather outside the windows |
| Film-like light: soft sun, bounced light, a camera's curve | Light worked out by a film renderer (Blender Cycles) and stored in the room |
| 26 modelled people, posed by our own code | 14 realistic people with recorded movement, who speak |
| One story: "Five minutes away!" | One story: someone at a desk needs you |
| Open the page and ride, no account | Walk in and talk to a demo team, no account |

## Why someone would stay

1. You see who needs you. That agent stands up and walks over. Nobody reads a channel.
2. You talk to the agent at its desk, with its work on the screen beside it.
3. It works for one agent or a hundred: the room grows, one person comes over at a time, the rest raise a hand.
4. Friends can visit. They see what is being worked on, never the code.
5. It isn't all work. Call a meeting in the glass room, or take a few of them to the pub.
6. The bike is parked downstairs. Ride out into Boris Bikes from the office door.

## Connecting real agents

A small program on the person's own computer starts the agents they already use. The office talks only to that program and never sees a sign-in. Read from the providers' own pages on 27 December 2026:

- **Claude Code, Codex, Grok**: built and tried with real sign-ins on one Mac. Each agent is the person's own program, started in the folder they choose. Each provider has its own rules on how a plan may be used, and they still apply here.
- **Grok bots**: a bot already in the Grok app can sit here through a webhook routine. Built and tried against a stand-in, not yet with a real bot. Grok has no way to make bots from outside its app.
- **Devin**: a personal access token over a live connection that Devin calls unstable.
- **Gemini CLI, GitHub Copilot, Devin, Devin Cloud, or any program that speaks the Agent Client Protocol**: built on one shared connection and tried with a stand-in. Not yet tried with the real programs.
- **Cursor**: its command-line program is now Grok's, so it is covered by Grok.

## Going public

1. Walkable room with the demo team, in the browser. Done.
2. The local program: Claude Code, Codex and Grok in one room, a meeting room and a pub. Done.
3. Something other people can install: one command, a check of what is ready, use and limits, tests, licence and contributor files. Done.
   A shared connection for more agents: done, to be tried with the real programs. Security: three independent AI reviews, their findings fixed and tested (`test/safe.test.mjs`). Next: a look by a human security expert, and 5 to 10 people trying it on their Macs. Mac only for now: no work on Windows or Linux.
   The code is open under the MIT licence.
4. Hosted on Terminum with the same badge and its own source tag. Online at openplan.terminum.ai (`Dockerfile`, `site/`). With `SITE_DOWNLOAD=yes` it asks for an email and then hands out the program.
5. A short film, and a door in Boris Bikes that leads here.

## Built since the first plan

- Meetings where the agents discuss a topic among themselves, with notes at the end: what was decided, who does what, what is still open. One press hands the jobs out.
- A round-up: everyone says what they did and what they need, and a summary of what happened while you were away.
- Long jobs: plans you can watch being ticked off, work left running, jobs lined up, regular jobs, Stop for one thing, one person or everyone.
- The work itself on the desk screens: terminal, code with its changes, documents, tables with totals.
- Colleagues: people each running their own office can be in the same room. Off until switched on. Tried between two offices on one Mac, not yet between two computers.
- Fun to watch and to post: colleagues clap when a job is done, a party with lights and music, a game in the pub where the best answer wins, and a button that films it.
- A test that starts real agents and checks them, next to the ones with stand-ins.

## Later

- An office dog that sits down next to whoever needs you.
- A whole day at the office in thirty seconds, filmed by itself.
- Agents with nothing to do meet at the kitchen table and tell each other what they learned. Today they go there, but the small talk is scripted.
- A door for each project, so each has its own room and team.
- ElevenLabs as the voice, once there is a key.
- Devin and Cursor.

## Not done yet

- Twelve real agents have worked at once (Claude Code on its smallest model), not a hundred.
- The paid voices, a real Grok bot and a real phone have not been tried.
- A speech recogniser understands all 14 Kokoro voices and they are equally loud. How natural they sound is for a person to judge.
- What Grok leaves running in the background is not visible to the office, so Stop may miss it.
- The weather outside does not follow London yet. Faces repeat once there are more than 14 agents.

## Files

See `README.md`.
