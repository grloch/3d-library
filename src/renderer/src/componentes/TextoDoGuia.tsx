import { useEffect, useState } from 'react';
import { type Bloco, lerTrechos, type Trecho } from '../guia/markdown';
import { usePedido } from '../recado';

function Trechos({ de }: { de: Trecho[] }) {
  const pedir = usePedido();
  return de.map((x, i) => {
    if (x.tipo === 'texto') return x.texto;
    if (x.tipo === 'codigo') return <code key={i}>{x.texto}</code>;
    if (x.tipo === 'negrito') return <b key={i}><Trechos de={x.dentro} /></b>;
    if (x.tipo === 'italico') return <i key={i}><Trechos de={x.dentro} /></i>;
    // Só endereços da internet abrem, no navegador. Os outros ficam como texto.
    if (!/^https?:\/\//i.test(x.endereco)) return <Trechos key={i} de={x.dentro} />;
    return <button key={i} type="button" className="peca" title={x.endereco} onClick={() => pedir(() => window.api.abrirLink(x.endereco))}><Trechos de={x.dentro} /></button>;
  });
}

const Texto = ({ de }: { de: string }) => <Trechos de={lerTrechos(de)} />;

function Imagem({ guia, endereco, alt }: { guia: string; endereco: string; alt: string }) {
  const [fonte, setFonte] = useState<string | null>(null);
  useEffect(() => {
    let vale = true, url: string | null = null;
    window.api.lerImagemDoGuia(guia, endereco).then((r) => {
      if (vale) setFonte((url = URL.createObjectURL(new Blob([r.bytes], { type: r.tipo }))));
    }, () => { if (vale) setFonte(null); });
    return () => { vale = false; if (url) URL.revokeObjectURL(url); };
  }, [guia, endereco]);
  return fonte ? <img src={fonte} alt={alt} /> : <p className="semImagem">{alt}</p>;
}

interface Props { bloco: Bloco; guia: string; marcados: ReadonlySet<string>; aoMarcar: (chave: string, sim: boolean) => void }

export function BlocoDoGuia({ bloco: b, guia, marcados, aoMarcar }: Props) {
  if (b.tipo === 'titulo') {
    const Titulo = b.nivel <= 1 ? 'h2' : b.nivel === 2 ? 'h3' : 'h4';
    return <Titulo><Texto de={b.texto} /></Titulo>;
  }
  if (b.tipo === 'imagem') return <Imagem guia={guia} endereco={b.endereco} alt={b.alt} />;
  if (b.tipo === 'citacao') return <blockquote><Texto de={b.texto} /></blockquote>;
  if (b.tipo === 'codigo') return <pre>{b.texto}</pre>;
  if (b.tipo === 'linha') return <hr />;
  if (b.tipo === 'comentario') return null;
  if (b.tipo === 'paragrafo') return <p><Texto de={b.texto} /></p>;
  const Lista = b.ordenada ? 'ol' : 'ul';
  return (
    <Lista>
      {b.itens.map((x, i) => (x.marcado === null
        ? <li key={i}><Texto de={x.texto} /></li>
        : <li key={i} className="marcar"><input type="checkbox" aria-label={x.texto.replace(/\*\*|\]\([^)]*\)|\[/g, '')} checked={marcados.has(x.texto) || x.marcado} onChange={(e) => aoMarcar(x.texto, e.target.checked)} /><span><Texto de={x.texto} /></span></li>))}
    </Lista>
  );
}
