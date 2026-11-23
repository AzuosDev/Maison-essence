import type { RequestHandler } from 'express';

/**
 * A resposta do preflight, antes de a aplicação existir.
 *
 * ## Por que ela não pode ser a do `enableCors`
 *
 * Toda chamada autenticada desta API dispara um `OPTIONS` antes da
 * requisição de verdade: o `Authorization` e o `content-type: application/
 * json` tiram a chamada do grupo das "simples", e o navegador pergunta antes.
 * Numa função serverless isso não e meia requisição — e uma invocação
 * inteira, cobrada igual, e nela o Nest acorda, monta o container de injeção
 * e enfileira helmet, compressão, parser de cookie e a inspeção de operador
 * do Mongo. Tudo isso para responder 204 com quatro cabeçalhos e corpo
 * nenhum, a uma pergunta que nem olha o corpo.
 *
 * Montado como o primeiro middleware da pilha, este responde ali mesmo e
 * encerra. O que vem depois — inclusive o roteador do Nest — não chega a ser
 * consultado.
 *
 * ## O que ele deliberadamente não faz
 *
 * Não decide se a chamada e permitida: o preflight não e a defesa. Quem
 * recusa e o `enableCors` na resposta real, e e por isso que a origem
 * desconhecida sai daqui sem cabeçalho de liberação — o navegador bloqueia a
 * leitura antes mesmo de a requisição de verdade sair, e nenhum segredo
 * atravessa um 204 vazio.
 *
 * E não responde `OPTIONS` que não seja preflight: sem `Origin` ou sem
 * `Access-Control-Request-Method` a requisição segue para a aplicação, que
 * continua dona do `OPTIONS` de descoberta de rota.
 */
export function respondToPreflight(
  origins: readonly string[],
  maxAgeSeconds: number,
): RequestHandler {
  const allowedMethods = 'GET,HEAD,POST,PATCH,PUT,DELETE,OPTIONS';
  const maxAge = String(maxAgeSeconds);

  return (request, response, next) => {
    if (request.method !== 'OPTIONS') {
      next();

      return;
    }

    const origin = request.headers.origin;
    const method = request.headers['access-control-request-method'];

    if (origin === undefined || method === undefined) {
      next();

      return;
    }

    // A resposta muda com estes três cabeçalhos; sem o `Vary`, uma CDN ou um
    // proxy no caminho serviria a liberação de uma origem para outra.
    response.setHeader(
      'Vary',
      'Origin, Access-Control-Request-Method, Access-Control-Request-Headers',
    );

    if (origins.includes(origin)) {
      // Origem exata, nunca `*`: com `credentials` ligado o navegador recusa
      // o curinga, e e o mesmo contrato do `enableCors`.
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Access-Control-Allow-Credentials', 'true');
      response.setHeader('Access-Control-Allow-Methods', allowedMethods);

      // Devolver o que foi perguntado e o que o pacote `cors` faz por padrão,
      // e evita manter aqui uma lista que envelhece a cada cabeçalho novo.
      const wanted = request.headers['access-control-request-headers'];

      if (wanted !== undefined) {
        response.setHeader('Access-Control-Allow-Headers', wanted);
      }

      response.setHeader('Access-Control-Max-Age', maxAge);
    }

    response.statusCode = 204;
    response.setHeader('Content-Length', '0');
    response.end();
  };
}
