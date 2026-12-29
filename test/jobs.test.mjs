// Jobs from a meeting: who waits for whom, for what, and what happens when it goes wrong
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
const HERE = import.meta.dirname,
  CASES =
    'queue two mates lost haltme fired bot botq bg chatbg chatbg2 twobg renew upgrade empty fresh chain chainlost restart nowake crash steer stuck signal stream chain3 freshbg answered qbg twice hops bobbg botchat slash names tick'
      .split(' ');
test('jobs from a meeting', { concurrency: 8 }, async (t) => {
  await Promise.all(CASES.map((k) =>
    t.test(k, async () => {
      const home = mkdtempSync(path.join(os.tmpdir(), 'openplan-jobs-'));
      cpSync(path.join(HERE, '../office'), home + '/office', { recursive: true });
      cpSync(path.join(HERE, 'jobs/agents.mjs'), home + '/office/agents.mjs');
      let said = '';
      const code = await new Promise((ok) => {
        const p = spawn(process.execPath, [path.join(HERE, 'jobs/case.mjs'), k], { env: { ...process.env, OFFICE_HOME: home, OFFICE_WAKE: '300' } });
        for (const s of [p.stdout, p.stderr]) s.on('data', (d) => said += d);
        p.on('close', ok);
      });
      rmSync(home, { recursive: true, force: true });
      assert.equal(code, 0, said.slice(0, 1500));
    })
  ));
});
