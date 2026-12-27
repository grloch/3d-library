import { useEffect, useRef, useState } from 'react';
import type { Versao } from '../../../shared/tipos';
import { useLingua } from '../idioma';
import { obterCapa } from '../modelo/capas';

/** Começa a desenhar a capa um pouco antes de ela aparecer na tela. */
const ANTECEDENCIA = '400px';

export function Capa({ versao }: { versao: Versao }) {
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
  return <span ref={onde} className="imagem">{caminho && imagem ? <img src={imagem} alt="" draggable={false} /> : caminho && !falhou ? t.desenhando : t.semImagem}</span>;
}
