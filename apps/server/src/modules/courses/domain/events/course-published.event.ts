import { DomainEvent } from '@/shared/domain/domain-event'

export class CoursePublishedEvent extends DomainEvent {
  constructor(
    public readonly courseId: string,
    public readonly publishedBy: string,
  ) {
    super()
  }

  getAggregateId(): string {
    return this.courseId
  }
}
