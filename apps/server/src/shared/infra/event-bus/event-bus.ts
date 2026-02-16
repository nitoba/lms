import { DomainEvent } from '@/shared/domain/domain-event'

/**
 * Interface para Event Bus
 */
export interface IEventBus {
  /**
   * Publica um evento
   */
  publish<T extends DomainEvent>(event: T): Promise<void>

  /**
   * Subscreve a um tipo de evento
   */
  subscribe<T extends DomainEvent>(
    eventName: string,
    handler: (event: T) => Promise<void>,
  ): void
}
