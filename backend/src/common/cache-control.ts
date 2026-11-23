import { SetMetadata } from '@nestjs/common';

export const CDN_CACHE_KEY = 'cdnCache';

export interface CdnCacheOptions {
  /** Segundos que a CDN serve a resposta sem perguntar de novo. */
  sMaxAge: number;
  /** Janela em que a CDN serve o conteúdo vencido enquanto revalida atrás. */
  staleWhileRevalidate: number;
}

/**
 * Catálogo público: cinco minutos na borda, meia hora servindo o vencido.
 *
 * Era um minuto, e um minuto era caro pelo motivo errado. Nome, foto e preço
 * de perfume mudam quando a dona edita — algumas vezes por semana —, e não a
 * cada minuto; mas a borda não sabe disso e ia perguntar sessenta vezes por
 * hora, cada pergunta uma invocação cobrada, para ouvir a mesma resposta.
 *
 * Cinco minutos e o atraso máximo entre salvar um produto e vê-lo na vitrine,
 * e e o número que a dona aprovou sabendo disso. A janela de
 * `stale-while-revalidate` longa e o que tira o cold start do caminho de quem
 * chega: passada a janela, a visitante recebe a versão guardada na hora e a
 * atualização acontece atrás dela.
 */
export const CATALOG_CACHE: CdnCacheOptions = {
  sMaxAge: 300,
  staleWhileRevalidate: 1800,
};

/**
 * Configurações da loja e páginas institucionais: cinco minutos.
 *
 * Eram cinco minutos de `s-maxage` com dez de `stale-while-revalidate`, com a
 * justificativa de que o ETag encurtaria a janela depois de uma alteração.
 * **Ele não encurta.** ETag economiza corpo na revalidação; ele não faz a
 * borda revalidar antes da hora. Enquanto a entrada estava fresca a CDN
 * respondia a resposta velha — ou um 304 que mandava o navegador servir a
 * cópia velha dele — sem nunca perguntar nada a esta função. Trocar um banner
 * de vaga e recarregar a loja mostrava a home de antes por cinco minutos
 * certos, e por até quinze no total com a janela de `stale-while-revalidate`.
 * Quem mexe no painel conclui, com razão, que o painel não gravou.
 *
 * São lidas em *toda* página — cabeçalho, rodapé, barra de avisos, banners da
 * home e o botão do WhatsApp saem daqui —, e por isso a janela de meio minuto
 * se tornou o item mais caro da conta: era a resposta mais pedida da loja,
 * perguntada de novo a cada trinta segundos.
 *
 * Cinco minutos e o acordo que a dona fez por escrito, ciente do preço: entre
 * salvar um banner e vê-lo na loja aberta podem passar cinco minutos — dez
 * contando a janela de `stale-while-revalidate`, que segue existindo para que
 * ninguém espere um cold start. O painel continua imediato; quem espera e a
 * segunda aba.
 */
export const SETTINGS_CACHE: CdnCacheOptions = {
  sMaxAge: 300,
  staleWhileRevalidate: 600,
};

/**
 * Monta o `Cache-Control` das rotas públicas.
 *
 * `max-age=0` junto do `s-maxage` de propósito: quem absorve o tráfego e a
 * CDN, e o navegador do cliente revalida sempre. Sem ele, o navegador aplica
 * heurística própria e pode guardar um preço antigo por horas — e preço
 * errado na tela de quem já esta comprando custa mais caro que a requisição
 * economizada.
 *
 * `stale-while-revalidate` e o que faz a troca de preço não derrubar ninguém
 * em fila: passado o s-maxage, a CDN entrega o conteúdo vencido na hora e
 * busca o novo por trás.
 */
export function cacheControlOf({
  sMaxAge,
  staleWhileRevalidate,
}: CdnCacheOptions): string {
  return `public, max-age=0, s-maxage=${sMaxAge}, stale-while-revalidate=${staleWhileRevalidate}`;
}

/**
 * Marca a rota como cacheável pela CDN. Sem o decorator, nenhum cabeçalho e
 * escrito — rota autenticada nunca deve encostar em cache compartilhado.
 */
export const CdnCache = (options: CdnCacheOptions = CATALOG_CACHE) =>
  SetMetadata(CDN_CACHE_KEY, options);
