export interface Item { texto: string; /** Nulo quando o item não é de marcar. */ marcado: boolean | null }

/** As partes de Markdown que um guia usa. O que não for reconhecido aparece como texto. */
export type Bloco =
  | { tipo: 'titulo'; nivel: number; texto: string }
  | { tipo: 'paragrafo'; texto: string }
  | { tipo: 'citacao'; texto: string }
  | { tipo: 'codigo'; texto: string }
  | { tipo: 'comentario'; texto: string }
  | { tipo: 'lista'; ordenada: boolean; itens: Item[] }
  | { tipo: 'imagem'; alt: string; endereco: string }
  | { tipo: 'linha' };

export type Trecho =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'codigo'; texto: string }
  | { tipo: 'negrito'; dentro: Trecho[] }
  | { tipo: 'italico'; dentro: Trecho[] }
  | { tipo: 'link'; dentro: Trecho[]; endereco: string };

const TITULO = /^(#{1,6})\s+(.+?)\s*#*$/;
const ITEM = /^\s*(?:([-*+])|\d+[.)])\s+(.*)$/;
const CAIXA = /^\[([ xX])\]\s+(.*)$/;
const IMAGEM = /^!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)$/;
const LINHA = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const TRECHO = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)|(?<![\w*])\*([^*\s](?:[^*]*[^*\s])?)\*(?![\w*])|\\([\\`*_[\]()#+\-.!>])/g;

export function lerMarkdown(texto: string): Bloco[] {
  const linhas = texto.replace(/^\uFEFF/, '').split(/\r?\n/), blocos: Bloco[] = [];
  /** Bloco que ainda pode receber a próxima linha. Uma linha vazia o fecha. */
  let aberto: Bloco | null = null;
  const por = (b: Bloco, continua = false): void => { blocos.push(b); aberto = continua ? b : null; };

  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i], limpa = linha.trim();
    if (!limpa) { aberto = null; continue; }
    if (limpa.startsWith('```')) {
      const codigo: string[] = [];
      while (++i < linhas.length && !linhas[i].trim().startsWith('```')) codigo.push(linhas[i]);
      por({ tipo: 'codigo', texto: codigo.join('\n') });
      continue;
    }
    if (limpa.startsWith('<!--')) {
      let tudo = limpa;
      while (!tudo.includes('-->') && ++i < linhas.length) tudo += `\n${linhas[i]}`;
      por({ tipo: 'comentario', texto: tudo.slice(4).replace(/-->[\s\S]*$/, '').trim() });
      continue;
    }
    const titulo = TITULO.exec(limpa), imagem = IMAGEM.exec(limpa), item = ITEM.exec(linha);
    if (titulo) por({ tipo: 'titulo', nivel: titulo[1].length, texto: titulo[2] });
    else if (LINHA.test(linha)) por({ tipo: 'linha' });
    else if (imagem) por({ tipo: 'imagem', alt: imagem[1], endereco: imagem[2] });
    else if (limpa.startsWith('>')) {
      const dentro = limpa.replace(/^>\s?/, ''), b = aberto as Bloco | null;
      if (b?.tipo === 'citacao') b.texto += ` ${dentro}`;
      else por({ tipo: 'citacao', texto: dentro }, true);
    } else if (item) {
      const caixa = CAIXA.exec(item[2]), novo: Item = caixa ? { texto: caixa[2], marcado: caixa[1] !== ' ' } : { texto: item[2], marcado: null };
      const ultimo = blocos.at(-1), ordenada = item[1] === undefined;
      if (ultimo?.tipo === 'lista' && ultimo.ordenada === ordenada) { ultimo.itens.push(novo); aberto = ultimo; }
      else por({ tipo: 'lista', ordenada, itens: [novo] }, true);
    } else {
      const b = aberto as Bloco | null;
      if (b?.tipo === 'lista') b.itens.at(-1)!.texto += ` ${limpa}`;
      else if (b?.tipo === 'paragrafo' || b?.tipo === 'citacao') b.texto += ` ${limpa}`;
      else por({ tipo: 'paragrafo', texto: limpa }, true);
    }
  }
  return blocos;
}

export function lerTrechos(texto: string): Trecho[] {
  const saida: Trecho[] = [];
  const porTexto = (t: string): void => {
    const ultimo = saida.at(-1);
    if (!t) return;
    if (ultimo?.tipo === 'texto') ultimo.texto += t;
    else saida.push({ tipo: 'texto', texto: t });
  };
  let fim = 0;
  for (const m of texto.matchAll(TRECHO)) {
    porTexto(texto.slice(fim, m.index));
    fim = m.index + m[0].length;
    if (m[1] !== undefined) saida.push({ tipo: 'codigo', texto: m[1] });
    else if (m[2] !== undefined) saida.push({ tipo: 'negrito', dentro: lerTrechos(m[2]) });
    else if (m[3] !== undefined) saida.push({ tipo: 'link', dentro: lerTrechos(m[3]), endereco: m[4] });
    else if (m[5] !== undefined) saida.push({ tipo: 'italico', dentro: lerTrechos(m[5]) });
    else porTexto(m[6]);
  }
  porTexto(texto.slice(fim));
  return saida;
}
