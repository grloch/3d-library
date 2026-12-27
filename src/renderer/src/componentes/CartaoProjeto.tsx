import type { Projeto, Versao } from '../../../shared/tipos';
import { acharManual, ehAtual, emOrdem, nomeCurto, tagsDe, ultimaVersao } from '../filtros';
import { guiaDe } from '../guia/guia';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';
import { Capa } from './Capa';
import { arrastarVersao } from './Fila';
import { BotaoIcone } from './Icone';
import { Selos } from './Marcas';

interface Props { projeto: Projeto; aoAbrir: (versao: string, guia?: boolean) => void; aoEscolherTag: (tag: string) => void; fila: string[]; aoAlternarFila: (versao: string) => void; aoArrastar: (sim: boolean) => void }

/** Um cartão por projeto, com a última versão. As outras ficam na janela que ele abre. */
export function CartaoProjeto({ projeto: p, aoAbrir, aoEscolherTag, fila, aoAlternarFila, aoArrastar }: Props) {
  const { t } = useLingua(), pedir = usePedido(), v = ultimaVersao(p.versoes);
  if (!v) return null;
  const tags = tagsDe(p), achado = acharManual(p, v), descricao = p.descricao || v.resumo;
  // O guia pode ter ficado em uma versão anterior.
  const comGuia = guiaDe(v.arquivos) ? v : emOrdem(p.versoes).findLast((x) => guiaDe(x.arquivos));
  const de = (x: Versao): string => (x === v ? '' : ` (${nomeCurto(x)})`);
  return (
    <section draggable onDragStart={(e) => { arrastarVersao(e, v.caminho); setTimeout(() => aoArrastar(true)); }} onDragEnd={() => aoArrastar(false)}>
      <article className={ehAtual(v) ? 'atual' : ''}>
        <div className="capa"><button type="button" className="abrir3d" aria-label={t.abrir(p.nome)} onClick={() => aoAbrir(v.caminho)}><Capa versao={v} /></button></div>
        <div className="corpo">
          <h2 title={p.nome}>{p.nome}</h2>
          <p className={p.dadosComErro ? 'aviso resumo' : 'resumo'} title={descricao}>{p.dadosComErro ? t.dadosComErro : descricao}</p>
          <div className="selos">
            {v.pasta && <span title={v.pasta}>{nomeCurto(v)}</span>}
            <Selos versao={v} />
            {p.versoes.length > 1 && <span>{t.versoes(p.versoes.length)}</span>}
          </div>
          <div className="rodape">
            <div className="tags">{tags.map((x) => <button key={x} type="button" className="tag" onClick={() => aoEscolherTag(x)}>{x}</button>)}</div>
            <BotaoIcone icone="fila" titulo={fila.includes(v.caminho) ? t.tirarDaFila(p.nome) : t.porNaFila} ligado={fila.includes(v.caminho)} aoClicar={() => aoAlternarFila(v.caminho)} />
            {comGuia && <BotaoIcone icone="montar" titulo={t.comoMontar + de(comGuia)} aoClicar={() => aoAbrir(comGuia.caminho, true)} />}
            {achado && <BotaoIcone icone="manual" titulo={t.manual + de(achado.versao)} aoClicar={() => pedir(() => window.api.abrirDocumento(achado.manual.caminho))} />}
            {p.link && <BotaoIcone icone="link" titulo={t.verOriginal} aoClicar={() => pedir(() => window.api.abrirLink(p.link))} />}
          </div>
        </div>
      </article>
    </section>
  );
}
