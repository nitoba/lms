import { DomainEvent } from '@/shared/domain/domain-event'

export class LessonCompletedEvent extends DomainEvent {
  constructor(
    public readonly userId: string,
    public readonly courseId: string,
    public readonly lessonId: string,
  ) {
    super()
  }

  getAggregateId(): string {
    return this.lessonId
  }
}
