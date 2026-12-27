import { useEffect, useRef, useState } from 'react';
import type { Projeto, Versao } from '../../../shared/tipos';
import { acharManual, ehAtual, emOrdem, nomeCurto, tagsDe, ultimaVersao } from '../filtros';
import { guiaDe } from '../guia/guia';
import { useLingua } from '../idioma';
import { obterCapa } from '../modelo/capas';
import { usePedido } from '../recado';
import { BotaoIcone } from './Icone';

/** Começa a desenhar a capa um pouco antes de ela aparecer na tela. */
const ANTECEDENCIA = '400px';

function Capa({ versao }: { versao: Versao }) {
  const { t } = useLingua(), onde = useRef<HTMLSpanElement>(null);
  const [visivel, setVisivel] = useState(false), [imagem, setImagem] = useState<string | null>(null), [falhou, setFalhou] = useState(false);
  const modificado = versao.arquivos.find((a) => a.caminho === versao.capa)?.modificado ?? 0, caminho = versao.capa;
  useEffect(() => {
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setVisivel(true); o.disconnect(); } }, { rootMargin: ANTECEDENCIA });
    o.observe(onde.current!);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!caminho || !visivel) return;
    let vale = true;
    obterCapa(caminho, modificado).then((i) => { if (vale) { setImagem(i); setFalhou(false); } }, () => { if (vale) { setImagem(null); setFalhou(true); } });
    return () => { vale = false; };
  }, [caminho, modificado, visivel]);
  return <span ref={onde} className="imagem">{caminho && imagem ? <img src={imagem} alt="" /> : caminho && !falhou ? t.desenhando : t.semImagem}</span>;
}

interface Props { projeto: Projeto; aoAbrir: (versao: string, guia?: boolean) => void; aoEscolherTag: (tag: string) => void }

/** Um cartão por projeto, com a última versão. As outras ficam na janela que ele abre. */
export function CartaoProjeto({ projeto: p, aoAbrir, aoEscolherTag }: Props) {
  const { t, estado } = useLingua(), pedir = usePedido(), v = ultimaVersao(p.versoes);
  if (!v) return null;
  const tags = tagsDe(p), achado = acharManual(p, v), descricao = p.descricao || v.resumo;
  // O guia pode ter ficado em uma versão anterior.
  const comGuia = guiaDe(v.arquivos) ? v : emOrdem(p.versoes).findLast((x) => guiaDe(x.arquivos));
  const de = (x: Versao): string => (x === v ? '' : ` (${nomeCurto(x)})`);
  return (
    <section>
      <article className={ehAtual(v) ? 'atual' : ''}>
        <div className="capa"><button type="button" className="abrir3d" aria-label={t.abrir(p.nome)} onClick={() => aoAbrir(v.caminho)}><Capa versao={v} /></button></div>
        <div className="corpo">
          <h2 title={p.nome}>{p.nome}</h2>
          <p className={p.dadosComErro ? 'aviso resumo' : 'resumo'} title={descricao}>{p.dadosComErro ? t.dadosComErro : descricao}</p>
          <div className="selos">
            {v.pasta && <span title={v.pasta}>{nomeCurto(v)}</span>}
            {v.estado && <span className="estado">{estado(v.estado)}</span>}{v.remix && <span className="estado remix">{t.remix}</span>}
            {p.versoes.length > 1 && <span>{t.versoes(p.versoes.length)}</span>}
          </div>
          <div className="rodape">
            <div className="tags">{tags.map((x) => <button key={x} type="button" className="tag" onClick={() => aoEscolherTag(x)}>{x}</button>)}</div>
            {comGuia && <BotaoIcone icone="montar" titulo={t.comoMontar + de(comGuia)} aoClicar={() => aoAbrir(comGuia.caminho, true)} />}
            {achado && <BotaoIcone icone="manual" titulo={t.manual + de(achado.versao)} aoClicar={() => pedir(() => window.api.abrirDocumento(achado.manual.caminho))} />}
            {p.link && <BotaoIcone icone="link" titulo={t.verOriginal} aoClicar={() => pedir(() => window.api.abrirLink(p.link))} />}
          </div>
        </div>
      </article>
    </section>
  );
}
