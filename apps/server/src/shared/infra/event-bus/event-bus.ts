import { DomainEvent } from '@/shared/domain/domain-event'

/**
 * Interface para Event Bus
 */
export abstract class IEventBus {
  /**
   * Publica um evento
   */
  abstract publish<T extends DomainEvent>(event: T): Promise<void>

  /**
   * Subscreve a um tipo de evento
   */
  abstract subscribe<T extends DomainEvent>(
    eventName: string,
    handler: (event: T) => Promise<void>,
  ): void
}
