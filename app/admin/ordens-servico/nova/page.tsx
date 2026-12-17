import Link from 'next/link';
import { exigirAdministracao } from '@/src/site/sessao';
import { comOrganizacao } from '@/src/nucleo/db';
import { permissoesEfetivas } from '@/src/autorizacao/permissoes';
import { obterPool } from '@/src/nucleo/pool';
import { LIMITE_FOTOS_OS, PRIORIDADES_OS, SETORES_OS } from '@/src/ordens_servico/servico';
import { hojeSaoPaulo } from '@/src/painel/datas';
import { abrirAcao } from '../acoes';
import { FormularioOs } from '../formulario';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nova ordem de serviço · Administração' };

export default async function Pagina() {
  const { ctx } = await exigirAdministracao();
  const permissoes = await comOrganizacao(obterPool(), ctx.organizacaoId, (c) => permissoesEfetivas(c, ctx));
  if (!permissoes.has('ordens_servico.gerenciar')) return <p role="alert" className="perfis-aviso perfis-aviso-erro">Sua conta não tem permissão para abrir ordens de serviço.</p>;
  return (
    <div className="perfis-tela">
      <p><Link href="/admin/ordens-servico">‹ Ordens de serviço</Link></p>
      <section className="perfis-bloco" aria-labelledby="os-nova">
        <header className="perfis-faixa"><h1 id="os-nova">Nova ordem de serviço</h1></header>
        <FormularioOs acao={abrirAcao} rotulo="Abrir ordem">
          <label>Setor
            <select name="setor" required defaultValue=""><option value="" disabled>Escolha</option>
              {Object.entries(SETORES_OS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></label>
          <label>Título<input name="titulo" required maxLength={200} /></label>
          <label>Descrição do serviço<textarea name="descricao" required maxLength={3000} rows={4} aria-describedby="os-dica" /></label>
          <p id="os-dica"><small>Escreva só o necessário para executar o serviço. Evite dados pessoais de moradores.</small></p>
          <label>Local ou unidade<input name="local" required maxLength={200} /></label>
          <label>Prioridade
            <select name="prioridade" defaultValue="normal">{Object.entries(PRIORIDADES_OS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></label>
          <label>Responsável (opcional)<input name="responsavel" maxLength={200} /></label>
          <label>Prazo (opcional)<input type="date" name="prazo" min={hojeSaoPaulo()} /></label>
          <label>Nº da ocorrência no Sentinel (opcional)<input name="ocorrencia" inputMode="numeric" maxLength={11} /></label>
          <label>Fotos (opcional, até {LIMITE_FOTOS_OS}, 5 MB cada)<input type="file" name="fotos" accept="image/jpeg,image/png,image/webp" multiple /></label>
        </FormularioOs>
      </section>
    </div>
  );
}
