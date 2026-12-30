import { useState } from 'react';
import type { PedidoDeAmostra } from '../../../shared/amostra';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';
import { Icone } from './Icone';
import { Janela } from './Janela';

interface Impressao { imprimir: (pedidos: PedidoDeAmostra[]) => void; fazendo: boolean; aviso: string; limparAviso: () => void }
/** Cria o arquivo das amostras e abre no fatiador. */
export function useImpressao(): Impressao {
  const { t } = useLingua(), pedir = usePedido(), [fazendo, setFazendo] = useState(false), [aviso, setAviso] = useState('');
  const abrir = async (pedidos: PedidoDeAmostra[]): Promise<string | void> => {
    setFazendo(true);
    setAviso('');
    try {
      const r = await window.api.abrirAmostra(pedidos);
      if (r.estado === 'aberta') return t.amostraAberta;
      setAviso(r.estado === 'letras' ? t.semLetras(r.faltam) : t.mesasDemais);
    } finally { setFazendo(false); }
  };
  return { imprimir: (pedidos) => pedir(() => abrir(pedidos)), fazendo, aviso, limparAviso: () => setAviso('') };
}

/** Pergunta se vão as cores, as capas ou tudo. */
export function PerguntaDasCapas({ temCores, aoEscolher, aoFechar }: { temCores: boolean; aoEscolher: (cores: boolean, capas: boolean) => void; aoFechar: () => void }) {
  const { t } = useLingua();
  return (
    <Janela titulo={t.querCapas} aoFechar={aoFechar}>
      <div className="respostas">
        {([[t.soCores, true, false], [t.coresECapas, true, true], [t.soCapas, false, true]] as const).map(([nome, cores, capas]) => (
          <button key={nome} type="button" disabled={cores && !temCores} onClick={() => { aoFechar(); aoEscolher(cores, capas); }}>{nome}</button>
        ))}
      </div>
      <p className="cuidado"><Icone nome="cuidado" /><span>{t.esperarEsfriar}</span></p>
    </Janela>
  );
}
