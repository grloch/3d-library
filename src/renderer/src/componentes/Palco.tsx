import { type PointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useLingua } from '../idioma';
import type { Cena } from '../guia/guia';
import type { Peca } from '../modelo/tipos';
import { type Camera, CAMERA_INICIAL, Visor } from '../modelo/visor';

const RADIANOS_POR_PIXEL = 0.009;
const ZOOM = { min: 0.4, max: 12, roda: 0.0014 } as const;
const ALTURA_MAXIMA = Math.PI / 2;
/** Tempo que uma peça leva para chegar ao lugar. */
const CHEGADA_MS = 1100;
/** Espaço do controle Separar peças, em pixels. */
const RODAPE = 60;

const entre = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

interface Props {
  peca: Peca | null;
  aviso: string;
  /** Muda quando outro arquivo é escolhido: centraliza de novo e junta as peças. */
  chave: string;
  /** Etapa de um guia de montagem. Sem ela, vale o controle Separar peças. */
  cena: Cena | null;
}

export function Palco({ peca, aviso, chave, cena }: Props) {
  const tela = useRef<HTMLCanvasElement>(null), visor = useRef<Visor | null>(null), quadro = useRef(0);
  const camera = useRef<Camera>({ ...CAMERA_INICIAL }), dedos = useRef(new Map<number, [number, number]>());
  const [separacao, setSeparacao] = useState(0), [semWebgl, setSemWebgl] = useState(false), { t: textos } = useLingua();
  const separa = (peca?.pecas ?? 1) > 1 && !cena, estado = useRef({ separacao, separa, cena });
  const falta = useRef(0);
  estado.current = { separacao, separa, cena };

  const pintar = useCallback(() => {
    cancelAnimationFrame(quadro.current);
    quadro.current = requestAnimationFrame(() => {
      const e = estado.current;
      if (e.cena) visor.current?.pintarCena(e.cena, falta.current, camera.current);
      else visor.current?.pintar(camera.current, e.separacao, e.separa ? RODAPE : 0);
    });
  }, []);

  useEffect(() => {
    const t = tela.current!;
    try { visor.current ??= new Visor(t); } catch { setSemWebgl(true); }
    const roda = (e: WheelEvent): void => {
      e.preventDefault();
      camera.current.zoom = entre(camera.current.zoom * Math.exp(-e.deltaY * ZOOM.roda), ZOOM.min, ZOOM.max);
      pintar();
    };
    t.addEventListener('wheel', roda, { passive: false });
    const observador = new ResizeObserver(pintar);
    observador.observe(t);
    return () => { t.removeEventListener('wheel', roda); observador.disconnect(); cancelAnimationFrame(quadro.current); };
  }, [pintar]);

  useEffect(() => {
    setSeparacao(0);
    camera.current = { ...camera.current, zoom: 1, x: 0, y: 0 };
  }, [chave]);
  useEffect(() => { visor.current?.mostrar(peca); pintar(); }, [peca, pintar]);
  useEffect(pintar, [separacao, pintar]);
  useEffect(() => {
    falta.current = 0;
    if (!cena || !peca || matchMedia('(prefers-reduced-motion:reduce)').matches) { pintar(); return; }
    const inicio = performance.now();
    let proximo = 0;
    const andar = (): void => {
      const x = Math.min(1, (performance.now() - inicio) / CHEGADA_MS);
      falta.current = (1 - x) ** 3;
      pintar();
      if (x < 1) proximo = requestAnimationFrame(andar);
    };
    andar();
    return () => cancelAnimationFrame(proximo);
  }, [cena, peca, pintar]);

  const mover = (e: PointerEvent<HTMLCanvasElement>): void => {
    const antes = dedos.current.get(e.pointerId), t = e.currentTarget, c = camera.current;
    if (!antes) return;
    const dx = e.clientX - antes[0], dy = e.clientY - antes[1];
    const vao = (): number => { const [i, j] = [...dedos.current.values()]; return Math.hypot(i[0] - j[0], i[1] - j[1]); };
    const vaoAntes = dedos.current.size === 2 ? vao() : 0;
    dedos.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (vaoAntes) c.zoom = entre((c.zoom * vao()) / vaoAntes, ZOOM.min, ZOOM.max);
    else if (e.shiftKey || e.buttons & 6) { c.x += (2 * dx) / t.clientWidth; c.y -= (2 * dy) / t.clientHeight; }
    else { c.giro -= dx * RADIANOS_POR_PIXEL; c.altura = entre(c.altura + dy * RADIANOS_POR_PIXEL, -ALTURA_MAXIMA, ALTURA_MAXIMA); }
    pintar();
  };
  const soltar = (e: PointerEvent): void => { dedos.current.delete(e.pointerId); };

  return (
    <div className="palco">
      <canvas
        ref={tela}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, [e.clientX, e.clientY]); }}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onContextMenu={(e) => e.preventDefault()}
        onDoubleClick={() => { camera.current = { ...CAMERA_INICIAL }; pintar(); }}
      />
      <p>{semWebgl ? textos.semWebgl : aviso}</p>
      {separa && <label>{textos.separar} <input type="range" min={0} max={1} step={0.005} value={separacao} onChange={(e) => setSeparacao(Number(e.target.value))} /></label>}
    </div>
  );
}
