import { useState } from 'react';
import { ONDE_BUSCAR, type OndeBuscar } from './filtros';

/** Um sim ou não da tela que continua igual quando o programa abre de novo. */
export function useLembrado(chave: string, inicial: boolean): [boolean, (valor: boolean) => void] {
  const [valor, setValor] = useState(() => { const lido = localStorage.getItem(chave); return lido === null ? inicial : lido === 'sim'; });
  return [valor, (novo) => {
    setValor(novo);
    try { localStorage.setItem(chave, novo ? 'sim' : 'nao'); } catch { /* Sem espaço: vale só até fechar. */ }
  }];
}

/** Onde a busca das paletas procura. Sem nada guardado, em tudo. */
export function useOndeBuscar(): [readonly OndeBuscar[], (onde: readonly OndeBuscar[]) => void] {
  const [onde, setOnde] = useState<readonly OndeBuscar[]>(() => { const lido = (localStorage.getItem('ondeBuscar') ?? '').split(','), valem = ONDE_BUSCAR.filter((x) => lido.includes(x)); return valem.length ? valem : ONDE_BUSCAR; });
  return [onde, (nova) => {
    setOnde(nova);
    try { localStorage.setItem('ondeBuscar', nova.join(',')); } catch { /* Sem espaço: vale só até fechar. */ }
  }];
}
