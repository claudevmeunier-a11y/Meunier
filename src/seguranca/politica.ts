/**
 * Políticas temporárias do produto. Para reativar uma regra, basta mudar o valor e rodar os testes.
 *
 * MFA_ATIVO: verificação em duas etapas. Desligada por decisão da administração para ganhar tempo.
 *   Enquanto estiver false, o login não pede código e a área administrativa não exige MFA.
 *   Antes de publicar com dados reais, reavaliar (ver SEGURANCA.md).
 *
 * APROVACAO_EM_DUPLA: quem escreveu ou enviou um conteúdo não pode publicá-lo.
 *   Desligada por decisão da administração para ganhar tempo.
 */
export const MFA_ATIVO = false;
export const APROVACAO_EM_DUPLA = false;

/** Verdadeiro quando o publicador não pode ser o autor do conteúdo. */
export function bloqueiaAutoPublicacao(autorId: string, publicadorId: string): boolean {
  return APROVACAO_EM_DUPLA && autorId === publicadorId;
}
