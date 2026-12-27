import { createContext, useContext } from 'react';
import type { Marca } from '../../shared/marcas';
import { chaveDeTexto } from '../../shared/tags';

/** As marcas criadas em Configurações. */
export const ContextoDasMarcas = createContext<Marca[]>([]);
export const useMarcas = (): Marca[] => useContext(ContextoDasMarcas);
/** Uma marca que saiu das Configurações continua nas versões que a usam, em cinza. */
export const corDa = (marcas: readonly Marca[], nome: string): string => `cor-${marcas.find((m) => chaveDeTexto(m.nome) === chaveDeTexto(nome))?.cor ?? 'cinza'}`;
