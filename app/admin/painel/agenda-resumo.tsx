'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { ItemAgenda } from '@/src/painel/agenda';
import { dataPorExtenso } from '@/src/painel/datas';
import { Icone } from '@/src/site/icones';
import styles from './agenda-resumo.module.css';

const rotulos = { associacao: 'Associação', restaurante: 'Restaurante', food_truck: 'Food truck' };
const semEmoji = (s: string) => s.replace(/^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\uFE0F|\u200D|\s)+/u, '').trim() || s;
function Tema({ item }: { item: ItemAgenda }) {
  const t = semEmoji(item.titulo).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const desenho = item.calendario === 'food_truck' ? <><path d="M3 5h12v12H3zM15 9h4l3 4v4h-7"/><circle cx="7" cy="19" r="2"/><circle cx="18" cy="19" r="2"/></> :
    item.calendario === 'restaurante' ? <><path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M19 3c-4 3-5 7-5 10h5m0-10v18"/></> :
    /assembleia|reuniao/.test(t) ? <><circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5v2"/></> :
    /tenis|esport|torneio|campeonato|futebol/.test(t) ? <><path d="M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4M12 15v6m-5 0h10"/></> :
    /ambient|arvore|represa|plantio/.test(t) ? <><path d="M20 3C7 3 3 9 5 15c3 8 16 5 15-12ZM4 21 15 10"/></> :
    /manutencao|obra|reparo/.test(t) ? <><path d="m14 6 4 4 4-4a7 7 0 0 1-9 9l-7 7-4-4 7-7a7 7 0 0 1 9-9z"/></> :
    /musica|show|concerto/.test(t) ? <><path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="16" rx="3" ry="2"/></> :
    (item.tipo && item.tipo !== 'outro') || /festa|natal|aniversario/.test(t) ? <><path d="m3 21 4-13 9 9zM14 3v4m7 2-4 2m1-8 3 3M10 4l1 2"/></> : null;
  return desenho ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{desenho}</svg> : <Icone chave="calendario" />;
}
function Avatar({ item }: { item: ItemAgenda }) {
  const [falhou, setFalhou] = useState(false);
  return <span className={`${styles.avatar} ${item.calendario === 'food_truck' ? styles.circular : item.imagemUrl && !falhou ? styles.story : ''}`} aria-hidden="true">{item.imagemUrl && !falhou ? <img src={item.imagemUrl} alt="" loading="lazy" onError={() => setFalhou(true)} /> : <Tema item={item} />}</span>;
}
export function AgendaResumo({ hoje, amanha, itens, googleIndisponivel = false, compacta = false }: { hoje: string; amanha: string; itens: ItemAgenda[] | null; googleIndisponivel?: boolean; compacta?: boolean }) {
  return <section aria-labelledby="hoje-amanha-titulo" className={`${styles.agenda}${compacta ? ` ${styles.compacta} admin-inicio-agenda` : ''}`}>
    <header className={styles.cabecalho}><h2 id="hoje-amanha-titulo"><Icone chave="calendario" /> Agenda</h2><Link href={`/admin/agenda?modo=lista&data=${hoje}`}>Ver agenda completa ›</Link></header>
    {itens === null ? <p className="perfis-aviso perfis-aviso-erro" role="alert">Não foi possível carregar a agenda. Atualize a página.</p> : <>
    {googleIndisponivel && <p className="perfis-aviso" role="status">Os eventos lançados direto no Google Agenda não puderam ser lidos agora. Abaixo está só o que foi criado no sistema.</p>}
    <div className={styles.lista}>
      {[{ titulo: 'Hoje', data: hoje }, { titulo: 'Amanhã', data: amanha }].map(({ titulo, data }) => {
        const eventos = itens.filter(i => i.data === data);
        return <section key={data} className={styles.colunaDia} aria-labelledby={`dia-${data}`}><h3 className={styles.dia} id={`dia-${data}`}><span>{titulo}</span><time dateTime={data}>{dataPorExtenso(data)}</time></h3>
          {eventos.length === 0 ? <p className={styles.vazio}>Nenhum evento agendado.</p> : <ul className={styles.eventos}>{eventos.map(item => <li key={`${item.origem}-${item.id}`}><Link className={styles.evento} href={`/admin/agenda?${new URLSearchParams({ modo: 'dia', data, evento: item.id })}`}>
            <Avatar key={item.imagemUrl ?? item.id} item={item} /><span className={styles.texto}><strong>{semEmoji(item.titulo)}</strong><small>{rotulos[item.calendario]}{item.local ? ` · ${item.local}` : ''}</small><span className={styles.hora}>{item.horaInicio ? `${item.horaInicio.slice(0, 5)}${item.horaFim ? ` – ${item.horaFim.slice(0, 5)}` : ''}` : 'Dia todo'}</span></span><span className={styles.seta} aria-hidden="true">›</span>
          </Link></li>)}</ul>}
        </section>;
      })}
    </div></>}
  </section>;
}
