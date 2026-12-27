/** Põe um item antes da posição pedida, venha ele de fora ou da própria fila. */
export function mudarDeLugar(fila: readonly string[], item: string, lugar: number): string[] {
  const antes = fila.slice(0, lugar).filter((x) => x !== item), depois = fila.slice(lugar).filter((x) => x !== item);
  return [...antes, item, ...depois];
}
export const alternar = (fila: readonly string[], item: string): string[] => (fila.includes(item) ? fila.filter((x) => x !== item) : [...fila, item]);
