export interface OpcoesEnvioExtras {
  opcoesEnvio?: Record<string, unknown>;
  tentativas?: number;
  jid?: string;
}

export interface ResultadoEnvio {
  id?: string;
  jid: string;
  tentativas: number;
  resultado: unknown;
}

export interface ItemLote {
  para: string;
  texto?: string;
  conteudo?: Record<string, unknown>;
  id?: string;
}

export interface ResultadoItemLote {
  id?: string;
  para: string;
  ok: boolean;
  tentativas: number;
  mensagemId?: string;
  erro?: string;
}

export interface OpcoesEnviador {
  sock?: { sendMessage: (jid: string, conteudo: unknown, opcoes?: unknown) => Promise<any> };
  api?: { getSocket: (instancia: string) => any };
  instancia?: string;
  intervaloMs?: number;
  jitterMs?: number;
  tentativas?: number;
  backoffMs?: number;
  backoffMaxMs?: number;
  cadencia?: Cadencia;
  dormir?: (ms: number) => Promise<void>;
  aleatorio?: () => number;
  aoTentarDeNovo?: (detalhe: { erro: unknown; tentativa: number; jid: string }) => void;
}

export declare class Cadencia {
  constructor(opcoes?: {
    intervaloMs?: number;
    jitterMs?: number;
    agora?: () => number;
    esperar?: (ms: number) => Promise<void>;
    aleatorio?: () => number;
  });
  intervaloMs: number;
  jitterMs: number;
  vez(): Promise<void>;
}

export declare class ErroDeEnvio extends Error {
  constructor(mensagem: string, detalhes?: { causa?: unknown; tentativas?: number; jid?: string });
  causa?: unknown;
  tentativas: number;
  jid?: string;
}

export declare class Enviador {
  constructor(opcoes?: OpcoesEnviador);
  tentativas: number;
  backoffMs: number;
  backoffMaxMs: number;
  get sock(): { sendMessage: (jid: string, conteudo: unknown, opcoes?: unknown) => Promise<any> };
  conteudo(destino: string, conteudo: Record<string, unknown>, extras?: OpcoesEnvioExtras): Promise<ResultadoEnvio>;
  texto(destino: string, texto: string, extras?: OpcoesEnvioExtras): Promise<ResultadoEnvio>;
  lote(
    itens: ItemLote[],
    opcoes?: { concorrencia?: number; continuarEmErro?: boolean },
  ): Promise<ResultadoItemLote[]>;
}

export declare function createSender(opcoes?: OpcoesEnviador): Enviador;

export declare function comLimite<T, R>(
  itens: T[],
  limite: number,
  tarefa: (item: T, indice: number) => Promise<R>,
): Promise<R[]>;

export declare function paraJid(numero: string, opcoes?: { pais?: string; sufixo?: string }): string;
export declare function ehGrupo(jid: string): boolean;
export declare function numeroDe(jid: string): string;
export declare function ehPermanente(erro: unknown): boolean;
export declare function valeTentar(erro: unknown): boolean;
