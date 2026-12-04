import type {
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
  IHttpRequestOptions,
  JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

type Operacao =
  | 'sendMessage'
  | 'sendImage'
  | 'sendVideo'
  | 'sendAudio'
  | 'sendDocument'
  | 'sendTyping'
  | 'sendRecording'
  | 'instanceHealth'
  | 'customRequest';

const OPERACOES_DE_ENVIO: Operacao[] = [
  'sendMessage',
  'sendImage',
  'sendVideo',
  'sendAudio',
  'sendDocument',
];

const OPERACOES_COM_INSTANCIA: Operacao[] = [
  ...OPERACOES_DE_ENVIO,
  'sendTyping',
  'sendRecording',
  'instanceHealth',
];

export class Actus implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Actus WhatsApp',
    name: 'actus',
    icon: 'fa:whatsapp',
    group: ['output'],
    version: 1,
    subtitle: '={{$parameter["operation"]}}',
    description: 'Envia mensagens e status pelo Actus API',
    defaults: {
      name: 'Actus',
    },
    inputs: ['main'],
    outputs: ['main'],
    credentials: [
      {
        name: 'actusApi',
        required: true,
      },
    ],
    properties: [
      {
        displayName: 'Operação',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        options: [
          { name: 'Enviar Texto', value: 'sendMessage' },
          { name: 'Enviar Imagem', value: 'sendImage' },
          { name: 'Enviar Vídeo', value: 'sendVideo' },
          { name: 'Enviar Áudio', value: 'sendAudio' },
          { name: 'Enviar Documento', value: 'sendDocument' },
          { name: 'Status Digitando', value: 'sendTyping' },
          { name: 'Status Gravando', value: 'sendRecording' },
          { name: 'Consultar Instância', value: 'instanceHealth' },
          { name: 'Requisição Personalizada', value: 'customRequest' },
        ],
        default: 'sendMessage',
      },
      {
        displayName: 'Instância',
        name: 'instanceId',
        type: 'string',
        required: true,
        default: '',
        placeholder: '354',
        description: 'ID ou nome da instância no Actus',
        displayOptions: {
          show: {
            operation: OPERACOES_COM_INSTANCIA,
          },
        },
      },
      {
        displayName: 'Chat ID',
        name: 'chatId',
        type: 'string',
        required: true,
        default: '',
        placeholder: '5511999999999',
        description: 'Número com DDI ou JID completo',
        displayOptions: {
          show: {
            operation: [...OPERACOES_DE_ENVIO, 'sendTyping', 'sendRecording'],
          },
        },
      },
      {
        displayName: 'Mensagem',
        name: 'message',
        type: 'string',
        typeOptions: {
          rows: 4,
        },
        required: true,
        default: '',
        displayOptions: {
          show: {
            operation: ['sendMessage'],
          },
        },
      },
      {
        displayName: 'URL do Arquivo',
        name: 'mediaUrl',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'https://exemplo.com/arquivo.pdf',
        displayOptions: {
          show: {
            operation: ['sendImage', 'sendVideo', 'sendAudio', 'sendDocument'],
          },
        },
      },
      {
        displayName: 'Legenda',
        name: 'caption',
        type: 'string',
        default: '',
        displayOptions: {
          show: {
            operation: ['sendImage', 'sendVideo', 'sendDocument'],
          },
        },
      },
      {
        displayName: 'Nome do Arquivo',
        name: 'fileName',
        type: 'string',
        default: '',
        placeholder: 'contrato.pdf',
        description: 'Opcional; ajuda o destinatário a ver o nome correto',
        displayOptions: {
          show: {
            operation: ['sendDocument'],
          },
        },
      },
      {
        displayName: 'Duração (ms)',
        name: 'delay',
        type: 'number',
        default: 1000,
        description: 'Tempo que o status fica ativo antes da mensagem',
        displayOptions: {
          show: {
            operation: ['sendTyping', 'sendRecording'],
          },
        },
      },
      {
        displayName: 'Método',
        name: 'method',
        type: 'options',
        options: [
          { name: 'GET', value: 'GET' },
          { name: 'POST', value: 'POST' },
          { name: 'PUT', value: 'PUT' },
          { name: 'DELETE', value: 'DELETE' },
        ],
        default: 'POST',
        displayOptions: {
          show: {
            operation: ['customRequest'],
          },
        },
      },
      {
        displayName: 'Caminho',
        name: 'path',
        type: 'string',
        required: true,
        default: '/api/v1/whatsapp/instances/',
        placeholder: '/api/v1/whatsapp/instances/354/health',
        description: 'Caminho relativo à URL da credencial',
        displayOptions: {
          show: {
            operation: ['customRequest'],
          },
        },
      },
      {
        displayName: 'Corpo (JSON)',
        name: 'body',
        type: 'json',
        default: '{}',
        displayOptions: {
          show: {
            operation: ['customRequest'],
            method: ['POST', 'PUT'],
          },
        },
      },
    ],
  };

  async execute(this: IExecuteFunctions & Actus): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const retorno: INodeExecutionData[] = [];
    const credenciais = await this.getCredentials('actusApi');
    const baseUrl = String(credenciais.baseUrl ?? '').replace(/\/+$/, '');

    for (let i = 0; i < items.length; i++) {
      const operacao = this.getNodeParameter('operation', i) as Operacao;

      try {
        const pedido = this.montarPedido(this, operacao, i, baseUrl);
        const resposta = await this.helpers.httpRequestWithAuthentication.call(
          this,
          'actusApi',
          pedido,
        );
        retorno.push({
          json: {
            operacao,
            sucesso: true,
            resposta: (resposta ?? {}) as JsonObject,
          },
        });
      } catch (erro) {
        const erroJson = erro as { statusCode?: number; message?: string };
        if (erroJson.statusCode) {
          throw new NodeApiError(this.getNode(), erro as JsonObject, {
            itemIndex: i,
          });
        }
        throw new NodeOperationError(this.getNode(), erro as Error, {
          itemIndex: i,
          description: `Operação ${operacao} falhou`,
        });
      }
    }

    return [retorno];
  }

  private montarPedido(ctx: IExecuteFunctions, operacao: Operacao, i: number, baseUrl: string): IHttpRequestOptions {
    if (operacao === 'customRequest') {
      const metodo = ctx.getNodeParameter('method', i) as IHttpRequestOptions['method'];
      const caminho = ctx.getNodeParameter('path', i) as string;
      const pedido: IHttpRequestOptions = {
        method: metodo,
        url: `${baseUrl}${caminho.startsWith('/') ? '' : '/'}${caminho}`,
        json: true,
      };
      if (metodo === 'POST' || metodo === 'PUT') {
        pedido.body = this.corpoJson(ctx, i);
      }
      return pedido;
    }

    const instancia = encodeURIComponent(String(ctx.getNodeParameter('instanceId', i)));
    const baseSincrona = `/api/v1/whatsapp/instances/${instancia}`;
    const baseAssincrona = `/api/v1/whatsapp-async/instances/${instancia}`;

    if (operacao === 'instanceHealth') {
      return { method: 'GET', url: `${baseUrl}${baseSincrona}/health`, json: true };
    }

    const chatId = String(ctx.getNodeParameter('chatId', i));

    if (operacao === 'sendMessage') {
      return {
        method: 'POST',
        url: `${baseUrl}${baseAssincrona}/send-message`,
        json: true,
        body: {
          chatId,
          message: String(ctx.getNodeParameter('message', i)),
          messageType: 'text',
        },
      };
    }

    if (operacao === 'sendTyping' || operacao === 'sendRecording') {
      return {
        method: 'POST',
        url: `${baseUrl}${baseSincrona}/typing`,
        json: true,
        body: {
          chatId,
          delay: Number(ctx.getNodeParameter('delay', i) ?? 1000),
          presence: operacao === 'sendTyping' ? 'composing' : 'recording',
        },
      };
    }

    const tipoPorOperacao: Record<string, string> = {
      sendImage: 'image',
      sendVideo: 'video',
      sendAudio: 'audio',
      sendDocument: 'document',
    };

    const corpo: Record<string, unknown> = {
      chatId,
      url: String(ctx.getNodeParameter('mediaUrl', i)),
      mediaType: tipoPorOperacao[operacao],
    };

    if (['sendImage', 'sendVideo', 'sendDocument'].includes(operacao)) {
      const legenda = String(ctx.getNodeParameter('caption', i) ?? '');
      if (legenda) corpo.caption = legenda;
    }
    if (operacao === 'sendDocument') {
      const nome = String(ctx.getNodeParameter('fileName', i) ?? '');
      if (nome) corpo.fileName = nome;
    }

    return {
      method: 'POST',
      url: `${baseUrl}${baseAssincrona}/send-media`,
      json: true,
      body: corpo,
    };
  }

  private corpoJson(ctx: IExecuteFunctions, i: number): JsonObject {
    const bruto = ctx.getNodeParameter('body', i);
    if (bruto === undefined || bruto === null || bruto === '') return {};
    if (typeof bruto === 'string') {
      try {
        return JSON.parse(bruto) as JsonObject;
      } catch {
        throw new NodeOperationError(ctx.getNode(), 'Corpo JSON inválido.', { itemIndex: i });
      }
    }
    return bruto as JsonObject;
  }
}
