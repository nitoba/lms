import { DomainEvent } from '@/shared/domain/domain-event'

export class CourseCompletedEvent extends DomainEvent {
  constructor(
    public readonly userId: string,
    public readonly courseId: string,
    public readonly enrollmentId: string,
  ) {
    super()
  }

  getAggregateId(): string {
    return this.enrollmentId
  }
}
