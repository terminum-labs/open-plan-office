// Where the office keeps its notes: agents, conversations, keys, copies of projects, the voice's files.
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const OLD = path.join(os.homedir(), '.london-office'); // its name before it was called Open Plan; whoever has it keeps it
export const DATA = process.env.OFFICE_HOME || (existsSync(OLD) ? OLD : path.join(os.homedir(), '.open-plan'));
