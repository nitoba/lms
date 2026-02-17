import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  PayloadTooLargeException,
} from '@nestjs/common'
import { Result } from 'better-result'
import {
  ContentFileDetailsDto,
  ContentFileDto,
  type ContentProcessingStatus,
  InitiatedContentUploadDto,
  ProcessingJobDto,
  SubtitleDto,
  ThumbnailDto,
  VideoVersionDto,
} from '@/modules/content/contracts/dto/content.dto'
import { IContentModule } from '@/modules/content/contracts/i-content.module'
import { ContentFileUploadCompletedEvent } from '@/modules/content/domain/events/content-file-upload-completed.event'
import {
  CreateSubtitleInput,
  CreateThumbnailInput,
  CreateVideoVersionInput,
  IContentRepository,
  ListContentFilesInput,
  UpdateContentFileInput,
} from '@/modules/content/domain/repositories/content-repository.abstract'
import { IContentStorage } from '@/modules/content/domain/services/content-storage.abstract'
import { EnvService } from '@/shared/env/env.service'
import { IEventBus } from '@/shared/infra/event-bus/event-bus'

export type InitiateUploadInput = {
  originalFilename: string
  mimeType?: string
  fileSize?: number
  entityType?: string
  entityId?: string
  isVideo?: boolean
  metadata?: Record<string, unknown>
}

@Injectable()
export class ContentService implements IContentModule {
  constructor(
    private readonly contentRepository: IContentRepository,
    private readonly contentStorage: IContentStorage,
    private readonly envService: EnvService,
    @Optional()
    private readonly eventBus?: IEventBus,
  ) {}

  async getFileById(
    fileId: string,
  ): Promise<Result<ContentFileDetailsDto, string>> {
    const file = await this.contentRepository.findFileDetailsById(fileId)

    if (!file) {
      return Result.err('File not found')
    }

    return Result.ok(file)
  }

  async listFilesByEntity(
    entityType: string,
    entityId: string,
  ): Promise<ContentFileDto[]> {
    return this.contentRepository.listFilesByEntity(entityType, entityId)
  }

  async initiateUpload(
    uploadedBy: string,
    input: InitiateUploadInput,
  ): Promise<InitiatedContentUploadDto> {
    this.validateInitiateUploadInput(input)

    const objectPath = this.contentStorage.createObjectPath({
      originalFilename: input.originalFilename,
      uploadedBy,
      entityType: input.entityType,
      entityId: input.entityId,
    })

    const upload = await this.contentStorage.createUploadTarget({
      objectPath,
      mimeType: input.mimeType,
    })

    const file = await this.contentRepository.createFile({
      uploadedBy,
      entityType: input.entityType,
      entityId: input.entityId,
      originalFilename: input.originalFilename,
      mimeType: input.mimeType,
      fileSize: input.fileSize,
      storageProvider: this.contentStorage.provider,
      storagePath: upload.objectPath,
      storageBucket: upload.bucket,
      publicUrl: upload.publicUrl ?? undefined,
      cdnUrl: upload.cdnUrl ?? undefined,
      isVideo: input.isVideo ?? false,
      metadata: input.metadata,
    })

    return {
      file,
      upload,
    }
  }

  async completeUpload(
    fileId: string,
    userId: string,
    input: UpdateContentFileInput,
  ): Promise<ContentFileDto> {
    const file = await this.ensureOwnership(fileId, userId)
    const metadata = await this.contentStorage.getObjectMetadata({
      bucket: file.storageBucket ?? undefined,
      objectPath: file.storagePath,
    })

    if (!metadata) {
      throw new BadRequestException(
        'Object was not uploaded to storage or is not accessible',
      )
    }

    this.assertUploadedObjectIntegrity(file, metadata)

    const resolvedStatus = this.resolveProcessingStatus(
      input.processingStatus,
      file.processingStatus,
      file.isVideo,
    )
    const resolvedProgress =
      input.processingProgress ?? this.resolveProcessingProgress(resolvedStatus)

    const updatedFile = await this.contentRepository.updateFile(fileId, {
      ...input,
      mimeType: metadata.contentType ?? file.mimeType ?? undefined,
      fileSize: metadata.sizeBytes ?? file.fileSize ?? undefined,
      processingStatus: resolvedStatus,
      processingProgress: resolvedProgress,
      checksum:
        input.checksum ??
        this.normalizeEtag(metadata.eTag) ??
        file.checksum ??
        undefined,
      metadata: input.metadata
        ? { ...file.metadata, ...input.metadata }
        : file.metadata,
    })

    await this.publishUploadCompletedEvent(updatedFile)

    return updatedFile
  }

  async listProcessingJobsForUser(
    fileId: string,
    userId: string,
  ): Promise<ProcessingJobDto[]> {
    await this.ensureOwnership(fileId, userId)
    return this.contentRepository.listProcessingJobs(fileId)
  }

  async getFileForUser(
    fileId: string,
    userId: string,
  ): Promise<ContentFileDetailsDto> {
    const file = await this.contentRepository.findFileDetailsById(fileId)

    if (!file) {
      throw new NotFoundException('File not found')
    }

    if (file.uploadedBy !== userId) {
      throw new ForbiddenException('You can only access your own files')
    }

    return file
  }

  async listFilesForUser(
    input: ListContentFilesInput,
  ): Promise<ContentFileDto[]> {
    return this.contentRepository.listFiles(input)
  }

  async deleteFileForUser(fileId: string, userId: string): Promise<void> {
    const file = await this.ensureOwnership(fileId, userId)
    await this.contentStorage.deleteObject({
      bucket: file.storageBucket ?? undefined,
      objectPath: file.storagePath,
    })
    await this.contentRepository.deleteFile(fileId)
  }

  async createVideoVersion(
    fileId: string,
    userId: string,
    input: CreateVideoVersionInput,
  ): Promise<VideoVersionDto> {
    await this.ensureOwnership(fileId, userId)
    return this.contentRepository.createVideoVersion(fileId, input)
  }

  async createSubtitle(
    fileId: string,
    userId: string,
    input: CreateSubtitleInput,
  ): Promise<SubtitleDto> {
    await this.ensureOwnership(fileId, userId)
    return this.contentRepository.createSubtitle(fileId, input)
  }

  async createThumbnail(
    fileId: string,
    userId: string,
    input: CreateThumbnailInput,
  ): Promise<ThumbnailDto> {
    await this.ensureOwnership(fileId, userId)
    return this.contentRepository.createThumbnail(fileId, input)
  }

  private async ensureOwnership(
    fileId: string,
    userId: string,
  ): Promise<ContentFileDto> {
    const file = await this.contentRepository.findFileById(fileId)

    if (!file) {
      throw new NotFoundException('File not found')
    }

    if (file.uploadedBy !== userId) {
      throw new ForbiddenException('You can only manage your own files')
    }

    return file
  }

  private validateInitiateUploadInput(input: InitiateUploadInput): void {
    if (!!input.entityType !== !!input.entityId) {
      throw new BadRequestException(
        'entityType and entityId must be provided together',
      )
    }

    if (
      input.isVideo &&
      (!input.mimeType || !input.mimeType.startsWith('video/'))
    ) {
      throw new BadRequestException(
        'Video uploads must provide a video/* MIME type',
      )
    }

    const maxUploadSizeBytes = this.envService.get(
      'CONTENT_MAX_UPLOAD_SIZE_BYTES',
    )

    if (
      maxUploadSizeBytes &&
      input.fileSize &&
      input.fileSize > maxUploadSizeBytes
    ) {
      throw new PayloadTooLargeException(
        `File size exceeds maximum allowed size of ${maxUploadSizeBytes} bytes`,
      )
    }
  }

  private assertUploadedObjectIntegrity(
    file: ContentFileDto,
    metadata: {
      contentType: string | null
      sizeBytes: number | null
    },
  ): void {
    if (
      file.fileSize &&
      metadata.sizeBytes &&
      file.fileSize !== metadata.sizeBytes
    ) {
      throw new ConflictException(
        'Uploaded object size does not match expected size',
      )
    }

    const expectedMimeType = this.normalizeMimeType(file.mimeType)
    const actualMimeType = this.normalizeMimeType(metadata.contentType)

    if (
      expectedMimeType &&
      actualMimeType &&
      expectedMimeType !== actualMimeType
    ) {
      throw new ConflictException(
        'Uploaded object content type does not match expected MIME type',
      )
    }
  }

  private resolveProcessingStatus(
    requestedStatus: ContentProcessingStatus | undefined,
    currentStatus: ContentProcessingStatus,
    isVideo: boolean,
  ): ContentProcessingStatus {
    if (requestedStatus) {
      return requestedStatus
    }

    if (isVideo) {
      return 'processing'
    }

    if (currentStatus === 'uploaded') {
      return 'completed'
    }

    return currentStatus
  }

  private resolveProcessingProgress(status: ContentProcessingStatus): number {
    if (status === 'completed') {
      return 100
    }

    if (status === 'processing') {
      return 1
    }

    return 0
  }

  private normalizeEtag(value: string | null): string | null {
    if (!value) {
      return null
    }

    return value.replaceAll('"', '')
  }

  private normalizeMimeType(value: string | null): string | null {
    if (!value) {
      return null
    }

    return value.split(';')[0]?.trim().toLowerCase() ?? null
  }

  private async publishUploadCompletedEvent(
    file: ContentFileDto,
  ): Promise<void> {
    if (!this.eventBus) {
      return
    }

    if (file.processingStatus === 'failed') {
      return
    }

    await this.eventBus.publish(
      new ContentFileUploadCompletedEvent({
        fileId: file.id,
        uploadedBy: file.uploadedBy,
        isVideo: file.isVideo,
        storageBucket: file.storageBucket,
        storagePath: file.storagePath,
        mimeType: file.mimeType,
        fileSize: file.fileSize,
      }),
    )
  }
}
