import { useState } from 'react';

/** Um sim ou não da tela que continua igual quando o programa abre de novo. */
export function useLembrado(chave: string, inicial: boolean): [boolean, (valor: boolean) => void] {
  const [valor, setValor] = useState(() => { const lido = localStorage.getItem(chave); return lido === null ? inicial : lido === 'sim'; });
  return [valor, (novo) => {
    setValor(novo);
    try { localStorage.setItem(chave, novo ? 'sim' : 'nao'); } catch { /* Sem espaço: vale só até fechar. */ }
  }];
}
