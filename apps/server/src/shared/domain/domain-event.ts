/**
 * Classe base para Domain Events
 * Domain Events representam algo que aconteceu no domínio
 */
export abstract class DomainEvent {
  public readonly occurredAt: Date
  public readonly eventId: string

  constructor() {
    this.occurredAt = new Date()
    this.eventId = Bun.randomUUIDv7()
  }

  /**
   * Nome do evento (usado para roteamento)
   */
  get eventName(): string {
    return this.constructor.name
  }

  /**
   * Dados do evento em formato JSON
   */
  abstract getAggregateId(): string
}
