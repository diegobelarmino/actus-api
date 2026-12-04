export interface MensagemEnviada {
  id: string;
  jid: string;
  conteudo: Record<string, unknown>;
  opcoesEnvio: Record<string, unknown>;
  em: string;
}

export interface OpcoesMock {
  latenciaMs?: number;
  falhas?: Array<Error | string>;
  id?: string;
  delay?: (ms: number) => Promise<void>;
  semFoto?: boolean;
}

export interface MockSocket {
  ev: { on: (evento: string, ouvinte: (dado: any) => void) => unknown };
  user: { id: string };
  sendMessage: (jid: string, conteudo: unknown, opcoesEnvio?: Record<string, unknown>) => Promise<any>;
  profilePictureUrl: (jid: string) => Promise<string | null>;
  falharProximas: (quantidade: number, erro?: Error | string) => void;
  readonly enviadas: MensagemEnviada[];
  readonly ultima: MensagemEnviada | undefined;
  limpar: () => void;
  receber: (jid: string, texto: string, id?: string) => string;
}

export declare function createMockSocket(opcoes?: OpcoesMock): MockSocket;
