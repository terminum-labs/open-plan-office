# Security

Open Plan starts agents that can run commands and change files on your computer, so faults here matter.

## Reporting a problem

Please don't open a public issue. Use "Report a vulnerability" under the Security tab of the repository, with the steps to make it happen.

## What the office promises

- It listens only on your own computer. Requests need a key that is new at every start and comes only with the link the program opens. Other sites, other accounts on the computer, and programs without that link are refused.
- Nothing an agent, a coworker or a file says can run in the page.
- It never sees your sign-ins. Agents are the programs you installed, under your own accounts.
- A question about permission shows everything that would happen: signs you couldn't see are named, and you can allow something long only after scrolling to its end.
- An agent that has to ask you can't get something done by handing it to one that doesn't. You are asked first.
- “Edits files” still asks before anything outside the folder, and before files that decide what programs do, such as `.git` or `.claude`.
- Looking at a project runs nothing that is in it. The office never runs a project's git checks, because they, or what they call, may be what an agent just changed. It tells you when a project has some.
- Conversations and the voice keys you enter are kept in files only you can read.
- Sharing the office is off until you turn it on. Coworkers see names, whether an agent is busy and, if you allow it, job titles. They can't give your agents work, read their files or go by your name.

## What it can't promise

- An agent you allow to act alone can do whatever you could do in its folder, and commands can reach beyond that folder. "Own copy" keeps agents out of each other's way. It is not a locked room.
- An agent can be misled by what it reads, such as a web page or somebody else's code. Keep "Ask first" for work with things you don't trust.
- Close the office's tabs when you stop it, if other people have accounts on the same computer. While it is closed, a program of theirs could answer at its address and wait for you there.
- A program running under your own account can read what you can read, the office's files included.
- Invite only people you trust: whoever has the invite is in the room and sees what everyone else there shares.
- The free voice runs a library from cdn.jsdelivr.net in your browser, without access to the office. Its voice files are checked against known fingerprints.
- The office is made for one person on their own computer. Never put it on a server or open it to a network. The demo in `site/` is what belongs on the web.
- Limits are counted from what each program reports. An agent can go somewhat over one before it stops, and Grok reports only after an answer.
