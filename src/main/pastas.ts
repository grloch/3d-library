import { resolve, sep } from 'node:path';

/** No Windows, C:\Pecas e c:\pecas são a mesma pasta. */
const comparavel = (c: string): string => (process.platform === 'win32' ? c.toLowerCase() : c);
const comBarra = (c: string): string => (c.endsWith(sep) ? c : c + sep);

export const contem = (pasta: string, caminho: string): boolean => comparavel(comBarra(caminho)).startsWith(comparavel(comBarra(pasta)));

/** Junta as escolhas novas sem repetir: uma pasta dentro de outra já escolhida não entra. */
export function juntarPastas(atuais: readonly string[], novas: readonly string[]): string[] {
  const todas = [...atuais, ...novas.map((n) => resolve(n))];
  return todas.filter((p, i) => !todas.some((q, j) => i !== j && contem(q, p) && (!contem(p, q) || j < i)));
}
