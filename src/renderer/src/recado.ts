import { createContext, useContext } from 'react';
import { useLingua } from './idioma';

export const Recado = createContext<(texto: string) => void>(() => undefined);

/** Roda um pedido ao sistema. Mostra o texto que ele devolver, ou um aviso se falhar. */
export function usePedido(): (pedido: () => Promise<string | void>) => void {
  const avisar = useContext(Recado), { t } = useLingua();
  return (pedido) => void pedido().then((texto) => { if (texto) avisar(texto); }, (e: unknown) => { console.error(e); avisar(t.falhou); });
}
