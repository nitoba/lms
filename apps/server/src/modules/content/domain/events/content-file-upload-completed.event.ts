import { DomainEvent } from '@/shared/domain/domain-event'

type ContentFileUploadCompletedEventInput = {
  fileId: string
  uploadedBy: string
  isVideo: boolean
  storageBucket: string | null
  storagePath: string
  mimeType: string | null
  fileSize: number | null
}

export class ContentFileUploadCompletedEvent extends DomainEvent {
  readonly fileId: string
  readonly uploadedBy: string
  readonly isVideo: boolean
  readonly storageBucket: string | null
  readonly storagePath: string
  readonly mimeType: string | null
  readonly fileSize: number | null

  constructor(input: ContentFileUploadCompletedEventInput) {
    super()
    this.fileId = input.fileId
    this.uploadedBy = input.uploadedBy
    this.isVideo = input.isVideo
    this.storageBucket = input.storageBucket
    this.storagePath = input.storagePath
    this.mimeType = input.mimeType
    this.fileSize = input.fileSize
  }

  getAggregateId(): string {
    return this.fileId
  }
}
