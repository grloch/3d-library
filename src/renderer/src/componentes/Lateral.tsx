import { type EscolhaDeIdioma, type Ordem, ORDENS, type PastaEscolhida } from '../../../shared/tipos';
import { type Idioma, NOMES } from '../../../shared/idiomas';
import { chaveDeTexto } from '../../../shared/tags';
import { type Contagem, type Filtros, nomeDoGrupo } from '../filtros';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';

interface Props {
  filtros: Filtros;
  aoFiltrar: (f: Partial<Filtros>) => void;
  total: number;
  grupos: Contagem[];
  tags: Contagem[];
  pastas: PastaEscolhida[];
  aoMudarPastas: () => Promise<void>;
  ordem: Ordem;
  aoMudarOrdem: (o: Ordem) => void;
  versao: string;
  escolha: EscolhaDeIdioma;
  aoMudarIdioma: (i: EscolhaDeIdioma) => void;
}

export function Lateral({ filtros, aoFiltrar, total, grupos, tags, pastas, aoMudarPastas, ordem, aoMudarOrdem, versao, escolha, aoMudarIdioma }: Props) {
  const { t } = useLingua(), pedir = usePedido();
  const marcada = (nome: string): boolean => filtros.tags.some((x) => chaveDeTexto(x) === chaveDeTexto(nome));
  return (
    <header>
      <h1>{t.app}</h1>
      <input type="search" placeholder={t.buscar} aria-label={t.buscarDica} title={t.buscarDica} value={filtros.busca} onChange={(e) => aoFiltrar({ busca: e.target.value })} />
      {total > 0 && (
        <label className="bloco escolha">
          {t.ordenar}
          <select value={ordem} onChange={(e) => aoMudarOrdem(e.target.value as Ordem)}>
            {ORDENS.map((o) => <option key={o} value={o}>{t.ordens[o]}</option>)}
          </select>
        </label>
      )}
      {grupos.length > 0 && (
        <nav aria-label={t.grupos}>
          <button type="button" aria-pressed={filtros.grupo === null} onClick={() => aoFiltrar({ grupo: null })}>{t.todos}<span>{total}</span></button>
          {grupos.map((g) => <button key={g.nome} type="button" aria-pressed={filtros.grupo === g.nome} onClick={() => aoFiltrar({ grupo: g.nome })}>{nomeDoGrupo(g.nome)}<span>{g.quantos}</span></button>)}
        </nav>
      )}
      {tags.length > 0 && (
        <div className="bloco" role="group" aria-labelledby="tituloTags">
          <h2 id="tituloTags">{t.tags}</h2>
          <div className="tags">
            {tags.map((x) => <button key={x.nome} type="button" className="tag" aria-pressed={marcada(x.nome)} onClick={() => aoFiltrar({ tags: marcada(x.nome) ? filtros.tags.filter((y) => chaveDeTexto(y) !== chaveDeTexto(x.nome)) : [...filtros.tags, x.nome] })}>{x.nome}<span>{x.quantos}</span></button>)}
          </div>
        </div>
      )}
      {pastas.length > 0 && (
        <div className="bloco" role="group" aria-labelledby="tituloPastas">
          <h2 id="tituloPastas">{t.pastas}</h2>
          <ul>
            {pastas.map((p) => (
              <li key={p.caminho} title={p.caminho}>
                <span>{p.nome}{!p.disponivel && <small className="aviso">{t.pastaIndisponivel}</small>}</span>
                <button type="button" className="tirar" aria-label={t.removerPasta(p.nome)} title={t.removerPasta(p.nome)} onClick={() => pedir(async () => { await window.api.removerPasta(p.caminho); await aoMudarPastas(); })}>×</button>
              </li>
            ))}
          </ul>
          <BotaoPastas aoMudar={aoMudarPastas} />
        </div>
      )}
      {pastas.length > 0 && <CopiaDasTags temTags={tags.length > 0} aoMudar={aoMudarPastas} />}
      <label className="bloco escolha">
        {t.idioma}
        <select value={escolha} onChange={(e) => aoMudarIdioma(e.target.value as EscolhaDeIdioma)}>
          <option value="auto">{t.idiomaDoPc}</option>
          {(Object.keys(NOMES) as Idioma[]).map((i) => <option key={i} value={i} lang={i}>{NOMES[i]}</option>)}
        </select>
      </label>
      <p className="versao">{t.versao(versao)}</p>
    </header>
  );
}

function CopiaDasTags({ temTags, aoMudar }: { temTags: boolean; aoMudar: () => Promise<void> }) {
  const { t } = useLingua(), pedir = usePedido();
  const importar = async (): Promise<string | void> => {
    const r = await window.api.importarTags(t.importarTags);
    if (r.estado === 'cancelada') return;
    if (r.estado === 'invalida') return t.tagsInvalidas;
    await aoMudar();
    return t.tagsImportadas(r.arquivos);
  };
  return (
    <div className="bloco" role="group" aria-labelledby="tituloCopia">
      <h2 id="tituloCopia">{t.copiaDasTags}</h2>
      <div className="acoes">
        <button type="button" title={t.exportarTags} disabled={!temTags} onClick={() => pedir(async () => { if (await window.api.exportarTags(t.exportarTags)) return t.tagsExportadas; })}>{t.exportar}</button>
        <button type="button" title={t.importarTags} onClick={() => pedir(importar)}>{t.importar}</button>
      </div>
    </div>
  );
}

export function BotaoPastas({ aoMudar, forte }: { aoMudar: () => Promise<void>; forte?: boolean }) {
  const { t } = useLingua(), pedir = usePedido();
  return <button type="button" className={forte ? 'forte' : ''} onClick={() => pedir(async () => { await window.api.escolherPastas(t.escolherPastas); await aoMudar(); })}>{t.adicionarPastas}</button>;
}
