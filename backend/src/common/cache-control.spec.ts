import {
  CATALOG_CACHE,
  SETTINGS_CACHE,
  cacheControlOf,
} from './cache-control.js';

describe('cacheControlOf', () => {
  it('deixa a CDN guardar e o navegador revalidar', () => {
    expect(cacheControlOf(CATALOG_CACHE)).toBe(
      'public, max-age=0, s-maxage=300, stale-while-revalidate=1800',
    );
  });

  it('usa os segundos que receber', () => {
    expect(
      cacheControlOf({ sMaxAge: 300, staleWhileRevalidate: 600 }),
    ).toContain('s-maxage=300, stale-while-revalidate=600');
  });

  /*
   * A janela das configurações tem teto, e o número esta preso aqui.
   *
   * Ela já foi de meio minuto, pelo motivo certo: e a resposta que desenha a
   * moldura de toda página e também a que a dona edita no painel esperando
   * ver o resultado na loja. O que mudou não foi o motivo — foi a conta. Meio
   * minuto nessa resposta, a mais pedida da loja, foi o item que estourou o
   * limite de invocações do plano, e a dona escolheu, por escrito, esperar
   * até cinco minutos para ver uma edição aparecer na aba aberta.
   *
   * Cinco minutos e o teto desse acordo, e quinze contando a janela de
   * `stale-while-revalidate`. Quem precisar de mais que isto esta mudando o
   * acordo, não o número: pergunte antes.
   */
  it('mantém as configurações dentro do teto combinado com a dona', () => {
    expect(SETTINGS_CACHE.sMaxAge).toBeLessThanOrEqual(300);
    expect(
      SETTINGS_CACHE.sMaxAge + SETTINGS_CACHE.staleWhileRevalidate,
    ).toBeLessThanOrEqual(900);
  });
});
