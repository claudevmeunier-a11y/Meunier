import { describe, expect, it } from 'vitest';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/**
 * As Regras de uso são o regulamento do Food Truck (decisão do dono em 25/12/2026). Nas telas do
 * Food Truck e do Administrativo, o que a pessoa lê é "Regras de uso".
 *
 * Os nomes técnicos continuam "regulamento": rota, tabela, coluna, função e componente. Trocá-los
 * é outra obra, e nada disso aparece na tela. Por isso o teste olha só texto visível.
 */
describe('o termo que o usuário lê', () => {
  const pastas = ['app/portal/food-truck', 'app/admin/food-truck', 'app/admin/configuracoes'];

  it('nenhum texto visível diz "regulamento"', () => {
    const linhas = execSync(
      `grep -rniE 'regulamento' ${pastas.join(' ')} --include=*.tsx --include=*.ts || true`,
      { encoding: 'utf8' }).split('\n').filter(Boolean);
    const visiveis = linhas.filter((l) => {
      const txt = l.slice(l.indexOf(':', l.indexOf(':') + 1) + 1).trim();
      if (txt.startsWith('//') || txt.startsWith('*') || txt.startsWith('/**')) return false; // comentário
      // Nomes técnicos, que não aparecem na tela.
      const tecnicos = /regulamento_aceito|regulamentoAceito|regulamentoPendente|regulamentos\.gerenciar|infoRegulamento|exigirRegulamento|aceitarRegulamento|enviarRegulamento|AceiteRegulamento|aceiteRegulamento|salvarRegulamento|\/portal\/regulamento|food-truck\/regulamento|cfg-regulamentos|aceite-regulamento|regulamento-acoes|servicos\.regulamentos/;
      return !tecnicos.test(txt);
    });
    expect(visiveis, 'texto visível ainda diz "regulamento"').toEqual([]);
  });

  it('as mensagens de erro e de e-mail do Food Truck falam em Regras de uso', () => {
    for (const arq of ['src/servicos/regulamentos.ts', 'src/servicos/food_truck.ts',
                       'src/servicos/food_truck_cadastro_email.ts', 'src/servicos/food_truck_primeiro_acesso.ts']) {
      const fonte = readFileSync(arq, 'utf8');
      for (const linha of fonte.split('\n')) {
        const t = linha.trim();
        if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/**')) continue;
        const textos = t.match(/'[^']*regulamento[^']*'/gi) ?? [];
        for (const texto of textos) {
          // Só interessa frase para gente ler: não é SQL nem um identificador.
          const sql = /\b(SELECT|FROM|INSERT|UPDATE|DELETE|WHERE|JOIN|servicos\.)\b/i.test(texto);
          if (/ /.test(texto) && !sql && !/^'[a-z_]+'$/.test(texto)) {
            expect.fail(`${arq}: ${texto}`);
          }
        }
      }
    }
  });
});

describe('tela da Diretoria', () => {
  it('a constelação não repete o título na tela, só na aba', () => {
    const p = readFileSync('app/diretoria/mapa/page.tsx', 'utf8');
    expect(p).toContain('<h1 className="sr-only">Mapa de gestão</h1>');
    expect(p).not.toContain('perfis-titulo');
    // O nome da aba continua, para quem tem várias abertas.
    expect(p).toContain("title: 'Mapa de gestão · Golden Park Ecolazer Residence'");
  });
});


describe('ciência das Regras de uso por reserva, não como situação cadastral', () => {
  it('a ficha administrativa não exibe aceite registrado, pendente ou campo Regulamento', () => {
    const ficha = readFileSync('app/admin/food-truck/fornecedores/[usuarioId]/page.tsx', 'utf8');
    expect(ficha).not.toMatch(/<dt>Regulamento<\/dt>|Aceite não registrado|falta aceitar a versão atual|f\.regulamentoAceitoEm|f\.regulamentoPendente/);
    expect(ficha).toContain('<dt>Última atualização</dt>');
  });

  it('as duas confirmações do fornecedor exigem ciência explícita no formulário e no servidor', () => {
    const agenda = readFileSync('app/portal/food-truck/agendar/page.tsx', 'utf8');
    const aceite = readFileSync('app/portal/food-truck/ciente-regras.tsx', 'utf8');
    const acoes = readFileSync('app/portal/food-truck/acoes.ts', 'utf8');
    expect(aceite).toContain('name="cienteRegras" required');
    expect(aceite).not.toMatch(/defaultChecked|checked=/);
    for (const acao of ['agendarAcao', 'confirmarVagaAcao']) {
      const inicioForm = agenda.indexOf(`<form action={${acao}}`);
      expect(inicioForm).toBeGreaterThan(-1);
      expect(agenda.slice(inicioForm, agenda.indexOf('</form>', inicioForm))).toContain('<CienteRegras />');
      const inicio = acoes.indexOf(`export async function ${acao}(`);
      expect(inicio).toBeGreaterThan(-1);
      const fim = acoes.indexOf('export async function ', inicio + 1);
      const corpo = acoes.slice(inicio, fim === -1 ? undefined : fim);
      expect(corpo).toContain("fd.get('cienteRegras') !== 'on'");
      expect(corpo).toContain('registrarCienciaDoAgendamento');
    }
  });
});
