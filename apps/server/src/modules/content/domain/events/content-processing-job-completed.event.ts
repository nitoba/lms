import { DomainEvent } from '@/shared/domain/domain-event'

type ContentProcessingJobCompletedEventInput = {
  processingJobId: string
  fileId: string
  uploadedBy: string
  jobType: string
  result: Record<string, unknown>
}

export class ContentProcessingJobCompletedEvent extends DomainEvent {
  readonly processingJobId: string
  readonly fileId: string
  readonly uploadedBy: string
  readonly jobType: string
  readonly result: Record<string, unknown>

  constructor(input: ContentProcessingJobCompletedEventInput) {
    super()
    this.processingJobId = input.processingJobId
    this.fileId = input.fileId
    this.uploadedBy = input.uploadedBy
    this.jobType = input.jobType
    this.result = input.result
  }

  getAggregateId(): string {
    return this.processingJobId
  }
}
