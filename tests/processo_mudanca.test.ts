import { describe, expect, it } from 'vitest';
import { montarProcesso, type FatosProcesso } from '../src/servicos/processo_mudanca.js';

const inicio: FatosProcesso = {
  emailVerificado: false,
  verificado: false,
  documentosEnviados: 0,
  conferenciaAdministradora: 'pendente',
  administracao: 'pendente',
  obras: 'pendente',
  autorizacaoEmitida: false,
};
const todos: FatosProcesso = {
  emailVerificado: true,
  verificado: true,
  documentosEnviados: 2,
  conferenciaAdministradora: 'aprovada',
  administracao: 'aprovada',
  obras: 'aprovada',
  autorizacaoEmitida: true,
};

describe('processo de autorização de mudança (fase 1)', () => {
  it('começa na etapa 1, com as seis etapas do pedido', () => {
    const p = montarProcesso(inicio);
    expect(p.etapas.map((e) => e.numero)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(p.etapaAtual).toBe(1);
    expect(p.etapas[0].status).toBe('em_andamento');
    expect(p.situacao).toBe('andamento');
  });

  it('e-mail confirmado sem verificação não conclui a etapa 1', () => {
    const p = montarProcesso({ ...inicio, emailVerificado: true });
    expect(p.etapas[0].status).toBe('em_andamento');
  });

  it('avança somente com a verificação feita e os documentos enviados', () => {
    const semDocs = montarProcesso({ ...inicio, emailVerificado: true, verificado: true });
    expect(semDocs.etapaAtual).toBe(2);
    const comDocs = montarProcesso({ ...inicio, emailVerificado: true, verificado: true, documentosEnviados: 1 });
    expect(comDocs.etapaAtual).toBe(3);
  });

  it('pendência mantém o processo na etapa que a pediu', () => {
    const p = montarProcesso({ ...todos, conferenciaAdministradora: 'pendencia', autorizacaoEmitida: false });
    expect(p.etapas[2].status).toBe('pendencia');
    expect(p.situacao).toBe('pendencia');
    expect(p.etapaAtual).toBe(3);
  });

  it('recusa em qualquer setor encerra o processo como recusado', () => {
    const p = montarProcesso({ ...todos, administracao: 'recusada', autorizacaoEmitida: false });
    expect(p.etapas[3].status).toBe('recusada');
    expect(p.situacao).toBe('recusada');
  });

  it('não permite emissão antes das aprovações obrigatórias', () => {
    const p = montarProcesso({ ...todos, obras: 'pendente' });
    expect(p.podeEmitir).toBe(false);
    expect(p.etapas[5].status).toBe('aguardando');
  });

  it('dispensa do Setor de Obras não bloqueia a emissão', () => {
    const p = montarProcesso({ ...todos, obras: 'dispensada' });
    expect(p.podeEmitir).toBe(true);
    expect(p.etapas[4].status).toBe('concluida');
    expect(p.situacao).toBe('concluida');
  });

  it('todas as aprovações e a emissão concluem o processo', () => {
    const p = montarProcesso(todos);
    expect(p.etapas.every((e) => e.status === 'concluida')).toBe(true);
    expect(p.situacao).toBe('concluida');
    expect(p.etapaAtual).toBe(6);
  });
});
