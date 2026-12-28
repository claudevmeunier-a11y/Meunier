import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const rodar = (command: string) =>
  spawnSync('bash', ['.claude/hooks/guarda-subagente.sh'], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }),
  }).status;

describe('trava dos subagentes', () => {
  it.each([
    'git push origin main',
    'git -C . push',
    'cd x && git commit -m "a"',
    'git merge main',
    'git -C "/tmp/meu repo" push origin main',
    'git push>/dev/null',
    'vercel',
    'gh pr merge 1',
    'gh api -X PUT repos/a/b/pulls/1/merge',
    'vercel deploy --prod',
    'psql "postgres://u@ep-x.neon.tech/db"',
  ])('recusa %s', (c) => expect(rodar(c)).toBe(2));

  it.each(['git status', 'git diff main...HEAD', 'git log --merges', 'git merge-base main HEAD', 'npm test', 'cat vercel.json'])(
    'libera %s',
    (c) => expect(rodar(c)).toBe(0),
  );

  it('está ligada em todos os subagentes', () => {
    for (const f of readdirSync('.claude/agents')) {
      expect(readFileSync(`.claude/agents/${f}`, 'utf8')).toContain('guarda-subagente.sh');
    }
  });
});
