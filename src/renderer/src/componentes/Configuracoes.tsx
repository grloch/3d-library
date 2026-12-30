import { type FormEvent, Fragment, type ReactNode, useState } from 'react';
import { FABRICANTES, LIMITES, MATERIAIS } from '../../../shared/amostra';
import type { Marca } from '../../../shared/marcas';
import { type Idioma, NOMES, type Textos } from '../../../shared/idiomas';
import { chaveDeTexto } from '../../../shared/tags';
import type { EscolhaDeIdioma, PastaEscolhida } from '../../../shared/tipos';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';
import { BotaoIcone } from './Icone';
import { Janela } from './Janela';
import { ListaDeMarcas } from './Marcas';

export const ASSUNTOS = ['pastas', 'marcas', 'fabricantes', 'materiais', 'idioma', 'copia', 'versao'] as const;
export type Assunto = (typeof ASSUNTOS)[number];
export const nomesDosAssuntos = (t: Textos, versao: string): Record<Assunto, string> => ({ pastas: t.pastas, marcas: t.marcas, fabricantes: t.fabricantesDeFilamento, materiais: t.materiaisDeFilamento, idioma: t.idioma, copia: t.copiaDasTags, versao: t.versao(versao) });

interface Props {
  /** Só esta parte. Sem ela, aparecem todas. */
  assunto?: Assunto;
  pastas: PastaEscolhida[];
  fabricantes: string[];
  aoMudarFabricantes: (f: string[]) => void;
  materiais: string[];
  aoMudarMateriais: (m: string[]) => void;
  temTags: boolean;
  escolha: EscolhaDeIdioma;
  versao: string;
  aoMudarIdioma: (i: EscolhaDeIdioma) => void;
  aoMudarMarcas: (m: Marca[]) => void;
  aoMudar: () => Promise<void>;
  aoFechar: () => void;
}

export function Configuracoes({ assunto, pastas, fabricantes, aoMudarFabricantes, materiais, aoMudarMateriais, temTags, escolha, versao, aoMudarIdioma, aoMudarMarcas, aoMudar, aoFechar }: Props) {
  const { t } = useLingua(), pedir = usePedido();
  const [procurando, setProcurando] = useState(false);
  const importar = async (): Promise<string | void> => {
    const r = await window.api.importarTags(t.importarTags);
    if (r.estado === 'cancelada') return;
    if (r.estado === 'invalida') return t.tagsInvalidas;
    await aoMudar();
    return t.tagsImportadas(r.arquivos);
  };
  const procurar = async (): Promise<string> => {
    setProcurando(true);
    try { return t.procuras[await window.api.procurarAtualizacao()]; } finally { setProcurando(false); }
  };
  const partes: Record<Assunto, ReactNode> = {
    pastas: (
      <>
        <ul>
          {pastas.map((p) => (
            <li key={p.caminho}>
              <span>{p.nome}<small>{p.caminho}</small>{!p.disponivel && <small className="aviso">{t.pastaIndisponivel}</small>}</span>
              <BotaoIcone icone="fechar" titulo={t.removerPasta(p.nome)} aoClicar={() => pedir(async () => { await window.api.removerPasta(p.caminho); await aoMudar(); })} />
            </li>
          ))}
        </ul>
        <div className="acoes"><BotaoPastas aoMudar={aoMudar} /></div>
      </>
    ),
    marcas: (
      <>
        <p>{t.marcasExplicacao}</p>
        <ListaDeMarcas aoMudar={aoMudarMarcas} />
      </>
    ),
    fabricantes: (
      <>
        <p>{t.fabricantesExplicacao(FABRICANTES.length)}</p>
        <ListaDeNomes prontos={FABRICANTES} nomes={fabricantes} maximo={LIMITES.marca} novo={t.novoFabricante} repetido={t.fabricanteRepetido} tirar={t.tirarFabricante} aoMudar={aoMudarFabricantes} />
      </>
    ),
    materiais: (
      <>
        <p>{t.materiaisExplicacao(MATERIAIS.join(', '))}</p>
        <ListaDeNomes prontos={MATERIAIS} nomes={materiais} maximo={LIMITES.material} novo={t.novoMaterial} repetido={t.materialRepetido} tirar={t.tirarFabricante} aoMudar={aoMudarMateriais} />
      </>
    ),
    idioma: (
      <>
        <select aria-label={t.idioma} value={escolha} onChange={(e) => aoMudarIdioma(e.target.value as EscolhaDeIdioma)}>
          <option value="auto">{t.idiomaDoPc}</option>
          {(Object.keys(NOMES) as Idioma[]).map((i) => <option key={i} value={i} lang={i}>{NOMES[i]}</option>)}
        </select>
      </>
    ),
    copia: (
      <>
        <div className="acoes">
          <button type="button" title={t.exportarTags} disabled={!temTags} onClick={() => pedir(async () => { if (await window.api.exportarTags(t.exportarTags)) return t.tagsExportadas; })}>{t.exportar}</button>
          <button type="button" title={t.importarTags} onClick={() => pedir(importar)}>{t.importar}</button>
        </div>
      </>
    ),
    versao: (
      <>
        <div className="acoes"><button type="button" className="comIcone" disabled={procurando} onClick={() => pedir(procurar)}>{procurando && <span className="girando" />}{t.procurarAtualizacao}</button></div>
      </>
    ),
  };
  const nomes = nomesDosAssuntos(t, versao);
  return (
    <Janela titulo={assunto ? nomes[assunto] : t.configuracoes} aoFechar={aoFechar}>
      {assunto ? partes[assunto] : ASSUNTOS.map((a) => <Fragment key={a}><h3>{nomes[a]}</h3>{partes[a]}</Fragment>)}
    </Janela>
  );
}

/** Os que já vêm prontos não aparecem, só servem para não repetir. */
function ListaDeNomes({ prontos, nomes, maximo, novo, repetido, tirar, aoMudar }: { prontos: readonly string[]; nomes: string[]; maximo: number; novo: string; repetido: string; tirar: (nome: string) => string; aoMudar: (n: string[]) => void }) {
  const { t } = useLingua(), [nome, setNome] = useState('');
  const jaTem = [...prontos, ...nomes].some((x) => chaveDeTexto(x) === chaveDeTexto(nome.trim()));
  const criar = (e: FormEvent): void => { e.preventDefault(); aoMudar([...nomes, nome]); setNome(''); };
  return (
    <>
      {nomes.length > 0 && <ul>{nomes.map((x) => <li key={x}><span>{x}</span><BotaoIcone icone="fechar" titulo={tirar(x)} aoClicar={() => aoMudar(nomes.filter((y) => y !== x))} /></li>)}</ul>}
      <form className="linha" onSubmit={criar}>
        <input value={nome} maxLength={maximo} placeholder={novo} aria-label={novo} onChange={(e) => setNome(e.target.value)} />
        <button type="submit" disabled={!nome.trim() || jaTem}>{t.adicionar}</button>
      </form>
      {jaTem && <p role="status">{repetido}</p>}
    </>
  );
}

export function BotaoPastas({ aoMudar, forte }: { aoMudar: () => Promise<void>; forte?: boolean }) {
  const { t } = useLingua(), pedir = usePedido();
  return <button type="button" className={forte ? 'forte' : ''} onClick={() => pedir(async () => { await window.api.escolherPastas(t.escolherPastas); await aoMudar(); })}>{t.adicionarPastas}</button>;
}
