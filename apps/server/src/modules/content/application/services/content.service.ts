import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Result } from 'better-result'
import {
  ContentFileDetailsDto,
  ContentFileDto,
  InitiatedContentUploadDto,
  SubtitleDto,
  ThumbnailDto,
  VideoVersionDto,
} from '@/modules/content/contracts/dto/content.dto'
import { IContentModule } from '@/modules/content/contracts/i-content.module'
import {
  CreateSubtitleInput,
  CreateThumbnailInput,
  CreateVideoVersionInput,
  IContentRepository,
  ListContentFilesInput,
  UpdateContentFileInput,
} from '@/modules/content/domain/repositories/content-repository.abstract'
import { IContentStorage } from '@/modules/content/domain/services/content-storage.abstract'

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
    await this.ensureOwnership(fileId, userId)
    return this.contentRepository.updateFile(fileId, input)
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
    await this.contentStorage.deleteObject(file.storagePath)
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
}
