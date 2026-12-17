'use client';
import { useActionState } from 'react';
import { BotaoConfirmar } from '@/src/site/botao-confirmar';
import { novaSenhaAcao, type EstadoSenha } from './acoes';

const inicial: EstadoSenha = {};

/** Gera a senha temporária e a mostra uma única vez. */
export function FormularioSenha({ participacao, nome }: { participacao: string; nome: string }) {
  const [estado, acao] = useActionState(novaSenhaAcao, inicial);
  return (
    <form action={acao} className="perfis-form">
      <input type="hidden" name="participacao" value={participacao} />
      <p>A senha atual deixa de valer e a pessoa sai de todos os dispositivos. A senha temporária vale por 7 dias e deve ser trocada no primeiro acesso.</p>
      {estado.erro && <p role="alert" className="perfis-aviso perfis-aviso-erro">{estado.erro}</p>}
      {estado.senha ? (
        <div role="status">
          <p>Anote agora: esta senha não será mostrada de novo.</p>
          <p><code className="perfis-codigo-destaque">{estado.senha}</code></p>
        </div>
      ) : (
        <BotaoConfirmar className="perfis-cadastrar" mensagem={`Gerar nova senha para ${nome}? A senha atual deixa de funcionar.`}>Gerar senha temporária</BotaoConfirmar>
      )}
    </form>
  );
}
