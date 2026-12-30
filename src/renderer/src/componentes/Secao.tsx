import { type ReactNode } from 'react';
import { useLembrado } from '../lembrado';

/** Parte do menu que abre e fecha, e continua assim da próxima vez. */
export function Secao({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  const [aberta, setAberta] = useLembrado(`secao:${id}`, true);
  return <details className="secao" open={aberta} onToggle={(e) => setAberta(e.currentTarget.open)}><summary>{titulo}</summary>{children}</details>;
}
