import { DomainEvent } from '@/shared/domain/domain-event'

export class CourseCreatedEvent extends DomainEvent {
  constructor(
    public readonly courseId: string,
    public readonly instructorId: string,
  ) {
    super()
  }

  getAggregateId(): string {
    return this.courseId
  }
}
