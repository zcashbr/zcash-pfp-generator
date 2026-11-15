/**
 * rateLimiter — limitador simples de requisições por chave, em memória.
 *
 * Por que existe (SecOps): no original TODOS os endpoints são públicos e cada
 * `generate`/`edit` custa dinheiro de API. Sem limite, um único usuário (ou bot)
 * pode chamar em loop e (a) esgotar seu free tier, (b) gerar custo real, (c)
 * derrubar o serviço. Este limitador barra abuso básico.
 *
 * Escopo: é um limitador em memória (bom para 1 instância na VPS). Se você
 * escalar para várias instâncias, troque por um store compartilhado (Redis).
 * A interface abaixo já isola isso, então a troca é localizada.
 */

interface Bucket {
  count: number;
  /** Timestamp (ms) em que a janela atual expira. */
  resetAt: number;
}

export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly maxPerWindow: number,
    private readonly windowMs: number
  ) {}

  /**
   * Registra uma tentativa para `key`. Retorna true se permitida, false se
   * excedeu o limite na janela atual.
   */
  tryConsume(key: string): boolean {
    const now = Date.now();
    const bucket = this.buckets.get(key);

    // Sem bucket ou janela expirada → começa uma janela nova.
    if (!bucket || now >= bucket.resetAt) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }

    if (bucket.count >= this.maxPerWindow) {
      return false; // estourou o limite
    }

    bucket.count += 1;
    return true;
  }

  /**
   * Limpeza periódica de buckets expirados para não vazar memória.
   * Chamada por um setInterval no bootstrap.
   */
  sweep(): void {
    const now = Date.now();
    for (const [key, bucket] of this.buckets) {
      if (now >= bucket.resetAt) this.buckets.delete(key);
    }
  }
}
