import { Injectable } from '@nestjs/common'
import { DomainEvent } from '@/shared/domain/domain-event'
import { IEventBus } from './event-bus'

type EventHandler<T extends DomainEvent> = (event: T) => Promise<void>

/**
 * Implementação in-memory do Event Bus
 * Para produção, considere usar RabbitMQ ou Redis
 */
@Injectable()
export class InMemoryEventBus implements IEventBus {
  private handlers: Map<string, EventHandler<any>[]> = new Map()

  subscribe<T extends DomainEvent>(
    eventName: string,
    handler: EventHandler<T>,
  ): void {
    if (!this.handlers.has(eventName)) {
      this.handlers.set(eventName, [])
    }
    this.handlers.get(eventName)!.push(handler)
  }

  async publish<T extends DomainEvent>(event: T): Promise<void> {
    const eventName = event.eventName
    const handlers = this.handlers.get(eventName) || []

    // Executar handlers em paralelo (fire-and-forget)
    const promises = handlers.map((handler) =>
      handler(event).catch((error) => {
        console.error(`Error handling event ${eventName}:`, error)
        // TODO: Enviar para dead letter queue
      }),
    )

    await Promise.allSettled(promises)
  }
}
