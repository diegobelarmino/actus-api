import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

export class ActusApi implements ICredentialType {
  name = 'actusApi';

  displayName = 'Actus API';

  documentationUrl = 'https://github.com/diegobelarmino/actus-api';

  properties: INodeProperties[] = [
    {
      displayName: 'URL da API',
      name: 'baseUrl',
      type: 'string',
      default: 'https://app.actussistemas.com',
      placeholder: 'https://app.actussistemas.com',
      description: 'URL base, sem /api/v1 no final',
    },
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      description: 'Chave enviada no header X-API-Key',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        'X-API-Key': '={{$credentials.apiKey}}',
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: '={{$credentials.baseUrl}}',
      url: '/api/v1/whatsapp/instances',
      method: 'GET',
    },
  };
}
