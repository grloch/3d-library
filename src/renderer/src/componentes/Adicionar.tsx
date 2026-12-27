import { useEffect, useRef, useState } from 'react';
import { ehLink, nomeDoLink } from '../../../shared/nomes';
import type { Fonte, PastaDaBiblioteca } from '../../../shared/tipos';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';
import { type Destino, EscolherDestino } from './Destino';
import { CopiarOuRecortar, ListaDeFontes, SoltarFontes } from './Fontes';
import { Janela } from './Janela';

const DIRETO = /\.(stl|3mf|zip)$/i;
const PROCURA_MS = 2000;

interface Item extends Fonte { titulo: string; descricao: string; link: string }
interface Props { arvore: PastaDaBiblioteca[]; pasta: string | null; soltos: File[]; aoMudar: () => Promise<void>; aoFechar: () => void }

/** Três passos: de onde vem, como se chama e onde fica. */
export function Adicionar({ arvore, pasta, soltos, aoMudar, aoFechar }: Props) {
  const { t } = useLingua(), pedir = usePedido();
  const [passo, setPasso] = useState(1), [itens, setItens] = useState<Item[]>([]), [link, setLink] = useState(''), [esperando, setEsperando] = useState<{ link: string; desde: number } | null>(null);
  const [destino, setDestino] = useState<Destino>({ caminho: pasta ?? arvore[0]?.caminho ?? '', nova: '' }), [mover, setMover] = useState(false), [indo, setIndo] = useState(false), [erro, setErro] = useState('');
  const recebidos = useRef(false);

  const juntar = (fontes: Fonte[], de = ''): void => setItens((antes) => {
    const novas = fontes.filter((f) => !antes.some((x) => x.id === f.id));
    return novas.length ? [...antes, ...novas.map((f) => ({ ...f, titulo: (novas.length === 1 && nomeDoLink(de)) || f.sugestao, descricao: '', link: de }))] : antes;
  });
  const pegar = (pedido: Promise<Fonte[]>, de = ''): void => pedir(async () => {
    setIndo(true);
    try { juntar(await pedido, de); } finally { setIndo(false); }
  });
  const receber = (arquivos: File[]): void => pegar(window.api.receberFontes(arquivos).then((f) => { setErro(f.length ? '' : t.nadaParaAdicionar); return f; }));
  useEffect(() => {
    if (recebidos.current || !soltos.length) return;
    recebidos.current = true;
    receber(soltos);
  });
  // O site só entrega o arquivo ao navegador. Quando ele chega em Downloads, entra na lista.
  useEffect(() => {
    if (!esperando) return;
    let vale = true, ocupado = false;
    const relogio = setInterval(() => {
      if (ocupado) return;
      ocupado = true;
      window.api.novosDownloads(esperando.desde).then((f) => { if (vale && f.length) { juntar(f, esperando.link); setEsperando(null); } }, console.error).finally(() => { ocupado = false; });
    }, PROCURA_MS);
    return () => { vale = false; clearInterval(relogio); };
  }, [esperando]);

  const buscarLink = (): void => {
    const endereco = link.trim();
    if (!ehLink(endereco) || !URL.canParse(endereco)) { setErro(t.linkInvalido); return; }
    setErro('');
    if (DIRETO.test(new URL(endereco).pathname)) { pegar(window.api.baixarLink(endereco).then((f) => [f]), endereco); return; }
    setEsperando({ link: endereco, desde: Date.now() });
    pedir(() => window.api.abrirLink(endereco));
  };
  const mudar = (id: string, m: Partial<Item>): void => setItens((antes) => antes.map((x) => (x.id === id ? { ...x, ...m } : x)));
  const adicionar = async (): Promise<string | void> => {
    setIndo(true);
    try {
      const r = await window.api.adicionar({ itens: itens.map((x) => ({ id: x.id, nome: x.titulo, descricao: x.descricao, link: x.link })), destino: destino.caminho, novaPasta: destino.nova, mover });
      await aoMudar();
      const falhas = new Set(r.filter((x) => 'erro' in x).map((x) => x.id)), quantos = r.length - falhas.size;
      if (falhas.size) { setErro(t.naoAdicionados(itens.filter((x) => falhas.has(x.id)).map((x) => x.titulo).join(', '))); setItens(itens.filter((x) => falhas.has(x.id))); }
      else aoFechar();
      if (quantos) return t.adicionados(quantos);
    } finally { setIndo(false); }
  };
  const linkErrado = itens.some((x) => x.link.trim() !== '' && !ehLink(x.link.trim()));

  return (
    <Janela titulo={t.adicionarModelos} larga firme aoFechar={aoFechar}>
      <ol className="etapas">{t.passosDeAdicionar.map((x, i) => <li key={x} aria-current={passo === i + 1 ? 'step' : undefined}>{x}</li>)}</ol>
      {passo === 1 && <>
        <SoltarFontes aoReceber={receber} aoPegar={pegar} />
        <form className="campos" onSubmit={(e) => { e.preventDefault(); buscarLink(); }}>
          <label className="escolha">{t.coleOLink}<span className="linha"><input type="url" value={link} placeholder="https://makerworld.com/…" onChange={(e) => setLink(e.target.value)} /><button type="submit" disabled={!link.trim() || indo}>{t.buscarLink}</button></span></label>
          <p>{t.linkDica}</p>
        </form>
        {esperando && <div className="espera" role="status"><p>{t.esperandoDownload}</p><button type="button" onClick={() => setEsperando(null)}>{t.cancelar}</button></div>}
      </>}
      {passo === 1 && <ListaDeFontes fontes={itens} aoTirar={(id) => setItens(itens.filter((x) => x.id !== id))} />}
      {passo === 2 && <>
        <p>{t.nomeDica}</p>
        {itens.map((x) => (
          <fieldset key={x.id} className="campos">
            <legend>{x.nome}</legend>
            <label className="escolha">{t.nome}<input value={x.titulo} placeholder={x.sugestao} onChange={(e) => mudar(x.id, { titulo: e.target.value })} /></label>
            <label className="escolha">{t.descricao}<textarea rows={2} value={x.descricao} placeholder={t.opcional} onChange={(e) => mudar(x.id, { descricao: e.target.value })} /></label>
            <label className="escolha">{t.linkDoOriginal}<input value={x.link} placeholder={t.opcional} onChange={(e) => mudar(x.id, { link: e.target.value })} /></label>
          </fieldset>
        ))}
        {linkErrado && <p className="aviso">{t.linkInvalido}</p>}
      </>}
      {passo === 3 && <>
        <EscolherDestino arvore={arvore} destino={destino} aoMudar={setDestino} />
        <CopiarOuRecortar mover={mover} aoMudar={setMover} />
      </>}
      {erro && <p className="aviso" role="alert">{erro}</p>}
      <div className="acoes fim">
        {passo > 1 && <button type="button" onClick={() => setPasso(passo - 1)}>{t.voltar}</button>}
        {passo < 3 ? <button type="button" className="forte" disabled={!itens.length || indo || linkErrado} onClick={() => { setEsperando(null); setErro(''); setPasso(passo + 1); }}>{t.continuar}</button>
          : <button type="button" className="forte" disabled={!itens.length || indo || !destino.caminho} onClick={() => pedir(adicionar)}>{indo ? t.adicionando : t.adicionarQuantos(itens.length)}</button>}
      </div>
    </Janela>
  );
}
