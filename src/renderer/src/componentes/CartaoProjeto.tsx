import { useEffect, useRef, useState } from 'react';
import type { Projeto, Versao } from '../../../shared/tipos';
import { ehAtual, emOrdem, tagsDaVersao } from '../filtros';
import { useLingua } from '../idioma';
import { obterCapa } from '../modelo/capas';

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

interface Props { projeto: Projeto; aoAbrir: (versao: string) => void; aoEscolherTag: (tag: string) => void }

export function CartaoProjeto({ projeto: p, aoAbrir, aoEscolherTag }: Props) {
  const { t, estado } = useLingua();
  return (
    <section className={p.versoes.length > 1 ? 'varias' : ''}>
      <div className="topo">
        <div>
          <h2>{p.nome}</h2>
          {p.descricao && <p>{p.descricao}</p>}
          {p.dadosComErro && <p className="aviso">{t.dadosComErro}</p>}
        </div>
      </div>
      <div className="versoes">
        {emOrdem(p.versoes).map((v) => {
          const nome = v.pasta || t.arquivos, tags = tagsDaVersao(v);
          return (
            <article key={v.caminho} className={ehAtual(v) ? 'atual' : ''}>
              <div className="capa"><button type="button" className="abrir3d" aria-label={t.abrir(`${p.nome}, ${nome}`)} onClick={() => aoAbrir(v.caminho)}><Capa versao={v} /></button></div>
              <div className="corpo">
                <h3><span>{v.pasta || v.arquivos.find((a) => a.caminho === v.capa)?.nome || nome}</span>{v.estado && <span className="estado">{estado(v.estado)}</span>}</h3>
                {v.resumo && <p>{v.resumo}</p>}
                {tags.length > 0 && <div className="tags">{tags.map((x) => <button key={x} type="button" className="tag" onClick={() => aoEscolherTag(x)}>{x}</button>)}</div>}
              </div>
            </article>
          );
        })}
      </div>
      {p.nota && <p className="nota">{p.nota}</p>}
    </section>
  );
}
