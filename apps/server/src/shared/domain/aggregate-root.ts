import { DomainEvent } from './domain-event'

/**
 * Classe base para Aggregate Roots
 * Aggregate Roots são entities que são a raiz de um agregado
 * Eles são responsáveis por manter a consistência do agregado
 */
export abstract class AggregateRoot<T = any> {
  private _domainEvents: DomainEvent[] = []

  get domainEvents(): DomainEvent[] {
    return this._domainEvents
  }

  protected addDomainEvent(domainEvent: DomainEvent): void {
    this._domainEvents.push(domainEvent)
  }

  public clearEvents(): void {
    this._domainEvents = []
  }

  protected removeDomainEvent(domainEvent: DomainEvent): void {
    const index = this._domainEvents.indexOf(domainEvent)
    if (index !== -1) {
      this._domainEvents.splice(index, 1)
    }
  }
}
