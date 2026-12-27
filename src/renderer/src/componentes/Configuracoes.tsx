import { type Idioma, NOMES } from '../../../shared/idiomas';
import type { EscolhaDeIdioma, PastaEscolhida } from '../../../shared/tipos';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';
import { BotaoIcone } from './Icone';
import { Janela } from './Janela';

interface Props {
  pastas: PastaEscolhida[];
  temTags: boolean;
  escolha: EscolhaDeIdioma;
  versao: string;
  aoMudarIdioma: (i: EscolhaDeIdioma) => void;
  aoMudar: () => Promise<void>;
  aoFechar: () => void;
}

export function Configuracoes({ pastas, temTags, escolha, versao, aoMudarIdioma, aoMudar, aoFechar }: Props) {
  const { t } = useLingua(), pedir = usePedido();
  const importar = async (): Promise<string | void> => {
    const r = await window.api.importarTags(t.importarTags);
    if (r.estado === 'cancelada') return;
    if (r.estado === 'invalida') return t.tagsInvalidas;
    await aoMudar();
    return t.tagsImportadas(r.arquivos);
  };
  return (
    <Janela titulo={t.configuracoes} aoFechar={aoFechar}>
      <h3>{t.pastas}</h3>
      <ul>
        {pastas.map((p) => (
          <li key={p.caminho}>
            <span>{p.nome}<small>{p.caminho}</small>{!p.disponivel && <small className="aviso">{t.pastaIndisponivel}</small>}</span>
            <BotaoIcone icone="fechar" titulo={t.removerPasta(p.nome)} aoClicar={() => pedir(async () => { await window.api.removerPasta(p.caminho); await aoMudar(); })} />
          </li>
        ))}
      </ul>
      <div className="acoes"><BotaoPastas aoMudar={aoMudar} /></div>
      <h3>{t.idioma}</h3>
      <select aria-label={t.idioma} value={escolha} onChange={(e) => aoMudarIdioma(e.target.value as EscolhaDeIdioma)}>
        <option value="auto">{t.idiomaDoPc}</option>
        {(Object.keys(NOMES) as Idioma[]).map((i) => <option key={i} value={i} lang={i}>{NOMES[i]}</option>)}
      </select>
      <h3>{t.copiaDasTags}</h3>
      <div className="acoes">
        <button type="button" title={t.exportarTags} disabled={!temTags} onClick={() => pedir(async () => { if (await window.api.exportarTags(t.exportarTags)) return t.tagsExportadas; })}>{t.exportar}</button>
        <button type="button" title={t.importarTags} onClick={() => pedir(importar)}>{t.importar}</button>
      </div>
      <p>{t.versao(versao)}</p>
    </Janela>
  );
}

export function BotaoPastas({ aoMudar, forte }: { aoMudar: () => Promise<void>; forte?: boolean }) {
  const { t } = useLingua(), pedir = usePedido();
  return <button type="button" className={forte ? 'forte' : ''} onClick={() => pedir(async () => { await window.api.escolherPastas(t.escolherPastas); await aoMudar(); })}>{t.adicionarPastas}</button>;
}
