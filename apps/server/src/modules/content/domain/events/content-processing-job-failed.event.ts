import { DomainEvent } from '@/shared/domain/domain-event'

type ContentProcessingJobFailedEventInput = {
  processingJobId: string
  fileId: string
  uploadedBy: string
  jobType: string
  error: string
  result: Record<string, unknown>
}

export class ContentProcessingJobFailedEvent extends DomainEvent {
  readonly processingJobId: string
  readonly fileId: string
  readonly uploadedBy: string
  readonly jobType: string
  readonly error: string
  readonly result: Record<string, unknown>

  constructor(input: ContentProcessingJobFailedEventInput) {
    super()
    this.processingJobId = input.processingJobId
    this.fileId = input.fileId
    this.uploadedBy = input.uploadedBy
    this.jobType = input.jobType
    this.error = input.error
    this.result = input.result
  }

  getAggregateId(): string {
    return this.processingJobId
  }
}
