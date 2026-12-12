import { describe, expect, it } from 'vitest';
import { montarAcompanhamento } from '../src/servicos/acompanhamento.js';

const status = (r: ReturnType<typeof montarAcompanhamento>) => r.etapas.map((e) => e.status);

describe('acompanhamento do pedido de moradia', () => {
  it('sem e-mail confirmado, só a primeira etapa está em andamento', () => {
    const r = montarAcompanhamento({ emailVerificado: false, estado: 'aberta', documentosEnviados: 0 });
    expect(r.situacao).toBe('andamento');
    expect(status(r)[0]).toBe('em_andamento');
    expect(status(r).slice(1).every((s) => s === 'aguardando')).toBe(true);
  });

  it('com e-mail confirmado e documentos enviados, a verificação pela IA fica em andamento', () => {
    const r = montarAcompanhamento({ emailVerificado: true, estado: 'aberta', documentosEnviados: 2 });
    expect(status(r).slice(0, 3)).toEqual(['concluido', 'concluido', 'em_andamento']);
    expect(r.situacao).toBe('andamento');
  });

  it('recusada na análise mostra pendência na etapa da administradora', () => {
    const r = montarAcompanhamento({ emailVerificado: true, estado: 'recusada', documentosEnviados: 2 });
    expect(r.situacao).toBe('pendencia');
    expect(status(r)[3]).toBe('pendencia');
  });

  it('aprovada conclui todas as etapas', () => {
    const r = montarAcompanhamento({ emailVerificado: true, estado: 'aprovada', documentosEnviados: 3 });
    expect(r.situacao).toBe('concluido');
    expect(status(r).every((s) => s === 'concluido')).toBe(true);
  });

  it('nunca mostra a administradora como concluída sem decisão registrada', () => {
    const r = montarAcompanhamento({ emailVerificado: true, estado: 'aberta', documentosEnviados: 3 });
    expect(status(r)[3]).toBe('aguardando');
  });
});
