import type { Request, Response } from 'express';
import { respondToPreflight } from './cors-preflight.js';

const ORIGINS = ['https://maison-essence.com'] as const;

interface Feito {
  headers: Record<string, string>;
  statusCode: number | undefined;
  ended: boolean;
  seguiu: boolean;
}

function rodar(method: string, headers: Record<string, string>): Feito {
  const feito: Feito = {
    headers: {},
    statusCode: undefined,
    ended: false,
    seguiu: false,
  };

  const request = { method, headers } as unknown as Request;
  const response = {
    setHeader(name: string, value: string | number) {
      feito.headers[name.toLowerCase()] = String(value);
    },
    set statusCode(value: number) {
      feito.statusCode = value;
    },
    end() {
      feito.ended = true;
    },
  } as unknown as Response;

  respondToPreflight(ORIGINS, 7200)(request, response, () => {
    feito.seguiu = true;
  });

  return feito;
}

describe('respondToPreflight', () => {
  it('responde o preflight da origem conhecida sem chamar o resto da pilha', () => {
    const feito = rodar('OPTIONS', {
      origin: 'https://maison-essence.com',
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'authorization,content-type',
    });

    expect(feito.seguiu).toBe(false);
    expect(feito.ended).toBe(true);
    expect(feito.statusCode).toBe(204);
    expect(feito.headers['access-control-allow-origin']).toBe(
      'https://maison-essence.com',
    );
    expect(feito.headers['access-control-allow-credentials']).toBe('true');
    expect(feito.headers['access-control-allow-headers']).toBe(
      'authorization,content-type',
    );
  });

  /*
   * O número que esta economia inteira persegue: sem ele o navegador
   * pergunta de novo a cada chamada, e cada pergunta e uma invocação cobrada.
   */
  it('manda o navegador guardar a resposta por duas horas', () => {
    const feito = rodar('OPTIONS', {
      origin: 'https://maison-essence.com',
      'access-control-request-method': 'GET',
    });

    expect(feito.headers['access-control-max-age']).toBe('7200');
  });

  it('avisa que a resposta varia com a origem, para nenhum proxy reaproveitar', () => {
    const feito = rodar('OPTIONS', {
      origin: 'https://outra.com',
      'access-control-request-method': 'GET',
    });

    expect(feito.headers['vary']).toContain('Origin');
  });

  it('não libera origem desconhecida, e ainda assim encerra ali', () => {
    const feito = rodar('OPTIONS', {
      origin: 'https://invasor.example',
      'access-control-request-method': 'POST',
    });

    expect(feito.ended).toBe(true);
    expect(feito.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('deixa a requisição de verdade passar intacta', () => {
    const feito = rodar('GET', { origin: 'https://maison-essence.com' });

    expect(feito.seguiu).toBe(true);
    expect(feito.ended).toBe(false);
  });

  it('deixa passar o OPTIONS que não e preflight', () => {
    const feito = rodar('OPTIONS', { origin: 'https://maison-essence.com' });

    expect(feito.seguiu).toBe(true);
  });
});
