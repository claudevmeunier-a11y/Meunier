import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const PERMITIDAS = ['Read', 'Grep', 'Glob', 'Edit', 'Write', 'WebFetch', 'WebSearch'];

describe('ferramentas dos subagentes', () => {
  it.each(readdirSync('.claude/agents'))('%s não tem terminal nem conector', (arquivo) => {
    const texto = readFileSync(`.claude/agents/${arquivo}`, 'utf8');
    const ferramentas = /^tools: (.+)$/m.exec(texto)?.[1].split(', ') ?? [];
    expect(ferramentas.length).toBeGreaterThan(0);
    expect(ferramentas.filter((f) => !PERMITIDAS.includes(f))).toEqual([]);
    expect(texto).not.toMatch(/^(mcpServers|permissionMode|hooks):/m);
  });
});
