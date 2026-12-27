import { useEffect, useRef, useState } from 'react';
import type { Projeto, Versao } from '../../../shared/tipos';
import { ehAtual, emOrdem, nomeCurto, tagsDe, ultimaVersao } from '../filtros';
import { guiaDe } from '../guia/guia';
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

interface Props { projeto: Projeto; aoAbrir: (versao: string, guia?: boolean) => void; aoEscolherTag: (tag: string) => void }

/** Um cartão por projeto, com a última versão. As outras ficam na janela que ele abre. */
export function CartaoProjeto({ projeto: p, aoAbrir, aoEscolherTag }: Props) {
  const { t, estado } = useLingua(), v = ultimaVersao(p.versoes);
  if (!v) return null;
  const arquivo = v.arquivos.find((a) => a.caminho === v.capa)?.nome, tags = tagsDe(p);
  // O guia pode ter ficado em uma versão anterior.
  const comGuia = guiaDe(v.arquivos) ? v : emOrdem(p.versoes).findLast((x) => guiaDe(x.arquivos));
  return (
    <section>
      <h2>{p.nome}</h2>
      {p.descricao && <p className="descricao">{p.descricao}</p>}
      {p.dadosComErro && <p className="aviso">{t.dadosComErro}</p>}
      <article className={ehAtual(v) ? 'atual' : ''}>
        <div className="capa"><button type="button" className="abrir3d" aria-label={t.abrir(p.nome)} onClick={() => aoAbrir(v.caminho)}><Capa versao={v} /></button></div>
        <div className="corpo">
          <h3><span>{v.pasta || arquivo || t.arquivos}</span>{v.estado && <span className="estado">{estado(v.estado)}</span>}</h3>
          {v.resumo && <p>{v.resumo}</p>}
          {p.versoes.length > 1 && <p>{t.versoes(p.versoes.length)}</p>}
          {tags.length > 0 && <div className="tags">{tags.map((x) => <button key={x} type="button" className="tag" onClick={() => aoEscolherTag(x)}>{x}</button>)}</div>}
          {comGuia && <div className="acoes"><button type="button" onClick={() => aoAbrir(comGuia.caminho, true)}>{t.comoMontar}{comGuia !== v && ` (${nomeCurto(comGuia)})`}</button></div>}
        </div>
      </article>
    </section>
  );
}
