import { Global, Module } from '@nestjs/common'
import { IEventBus } from '@/shared/infra/event-bus/event-bus'
import { InMemoryEventBus } from '@/shared/infra/event-bus/in-memory-event-bus'

@Global()
@Module({
  providers: [
    InMemoryEventBus,
    {
      provide: IEventBus,
      useExisting: InMemoryEventBus,
    },
  ],
  exports: [InMemoryEventBus, IEventBus],
})
export class EventBusModule {}
