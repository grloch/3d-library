const DESENHOS = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  recolher: 'M4 4h16v16H4zM9 4v16M16 9l-3 3 3 3',
  expandir: 'M4 4h16v16H4zM9 4v16M13 9l3 3-3 3',
  fechar: 'M6 6l12 12M18 6L6 18',
  editar: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  mais: 'M12 5v14M5 12h14',
  lixeira: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  carrinho: 'M3 4h3l2.500 11h9.500L20.500 7H7M9.500 19a1.300 1.300 0 1 0 .1 0M17 19a1.300 1.300 0 1 0 .1 0',
  cuidado: 'M12 4l9 16H3zM12 10v4.500M12 17.300v.1',
  marcarTudo: 'M4 4h16v16H4zM8 12l3 3 5-6',
  desmarcarTudo: 'M4 4h16v16H4zM8 12h8',
  config: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  ajuda: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M9.5 9.5a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.1.9-1.1 1.7M12 16.7v.1',
  fatiador: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  pasta: 'M3 6h6l2 2h10v11H3z',
  copiar: 'M9 9h11v11H9zM5 15H4V4h11v1',
  mover: 'M3 6h6l2 2h10v11H3zM9 13.5h6M12.500 11l2.500 2.500-2.500 2.500',
  tag: 'M3 4h8l10 10-7 7L3 11zM7.500 8.500v.1',
  tocar: 'M7 4l13 8-13 8z',
  pausar: 'M8 5v14M16 5v14',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  manual: 'M12 6c-2-1.500-5-2-9-2v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14',
  fila: 'M7 8V3h10v5M7 17H3V8h18v9h-4M7 13h10v8H7z',
  paleta: 'M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2.200-.6-1.500.3-2.800 2-2.800H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10M7.500 11.500v.1M10 7.500v.1M15 7.500v.1',
  montar: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9',
} as const;
export type NomeDoIcone = keyof typeof DESENHOS;

export const Icone = ({ nome }: { nome: NomeDoIcone }) => <svg className="desenho" viewBox="0 0 24 24" aria-hidden="true"><path d={DESENHOS[nome]} /></svg>;

interface Props { icone: NomeDoIcone; titulo: string; aoClicar: () => void; ligado?: boolean; desligado?: boolean; /** Mostra que ainda está trabalhando. */ girando?: boolean; classe?: string }
export const BotaoIcone = ({ icone, titulo, aoClicar, ligado, desligado, girando, classe = '' }: Props) => (
  <button type="button" className={`icone ${classe}`} title={titulo} aria-label={titulo} aria-pressed={ligado} disabled={desligado} onClick={aoClicar}>{girando ? <span className="girando" /> : <Icone nome={icone} />}</button>
);
