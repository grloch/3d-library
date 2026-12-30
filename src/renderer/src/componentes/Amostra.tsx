import type { CSSProperties } from 'react';
import type { CorDoFilamento } from '../../../shared/amostra';

/** O quadradinho com a cor e o acabamento do filamento. O desenho de cada um está no CSS. */
export const Amostra = ({ de: { cor, efeito }, titulo, apagada }: { de: Pick<CorDoFilamento, 'cor' | 'efeito'>; titulo?: string; /** A busca não achou esta. */ apagada?: boolean }) => <span className={`amostra ${efeito}${apagada ? ' apagada' : ''}`} title={titulo} style={{ '--cor': cor } as CSSProperties} />;
