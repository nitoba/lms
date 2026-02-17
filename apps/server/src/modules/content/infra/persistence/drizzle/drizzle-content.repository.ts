import { Inject, Injectable } from '@nestjs/common'
import { and, asc, desc, eq, or } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import {
  ContentFileDetailsDto,
  ContentFileDto,
  ProcessingJobDto,
  SubtitleDto,
  ThumbnailDto,
  VideoVersionDto,
} from '@/modules/content/contracts/dto/content.dto'
import {
  CreateContentFileInput,
  CreateProcessingJobInput,
  CreateSubtitleInput,
  CreateThumbnailInput,
  CreateVideoVersionInput,
  IContentRepository,
  ListContentFilesInput,
  UpdateContentFileInput,
  UpdateProcessingJobInput,
} from '@/modules/content/domain/repositories/content-repository.abstract'
import {
  files,
  processingJobs,
  subtitles,
  thumbnails,
  videoVersions,
} from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'
import { toRecord } from '@/shared/utils/value-transformers'

@Injectable()
export class DrizzleContentRepository implements IContentRepository {
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

  async createFile(input: CreateContentFileInput): Promise<ContentFileDto> {
    const [created] = await this.db
      .insert(files)
      .values({
        uploadedBy: input.uploadedBy,
        entityType: input.entityType,
        entityId: input.entityId,
        originalFilename: input.originalFilename,
        mimeType: input.mimeType,
        fileSize: input.fileSize,
        storageProvider: input.storageProvider,
        storagePath: input.storagePath,
        storageBucket: input.storageBucket,
        publicUrl: input.publicUrl,
        cdnUrl: input.cdnUrl,
        isVideo: input.isVideo ?? false,
        processingStatus: input.processingStatus ?? 'uploaded',
        processingProgress: input.processingProgress ?? 0,
        metadata: input.metadata ?? {},
      })
      .returning()

    return this.toContentFileDto(created)
  }

  async updateFile(
    fileId: string,
    input: UpdateContentFileInput,
  ): Promise<ContentFileDto> {
    const [updated] = await this.db
      .update(files)
      .set({
        mimeType: input.mimeType,
        fileSize: input.fileSize,
        durationSeconds: input.durationSeconds,
        processingStatus: input.processingStatus,
        processingProgress: input.processingProgress,
        checksum: input.checksum,
        metadata: input.metadata,
        updatedAt: new Date(),
      })
      .where(eq(files.id, fileId))
      .returning()

    return this.toContentFileDto(updated)
  }

  async findFileById(fileId: string): Promise<ContentFileDto | null> {
    const [row] = await this.db
      .select()
      .from(files)
      .where(eq(files.id, fileId))
      .limit(1)

    if (!row) {
      return null
    }

    return this.toContentFileDto(row)
  }

  async findFileDetailsById(
    fileId: string,
  ): Promise<ContentFileDetailsDto | null> {
    const file = await this.findFileById(fileId)

    if (!file) {
      return null
    }

    const [videoRows, subtitleRows, thumbnailRows] = await Promise.all([
      this.db
        .select()
        .from(videoVersions)
        .where(eq(videoVersions.fileId, fileId))
        .orderBy(desc(videoVersions.createdAt)),
      this.db
        .select()
        .from(subtitles)
        .where(eq(subtitles.fileId, fileId))
        .orderBy(asc(subtitles.language), desc(subtitles.createdAt)),
      this.db
        .select()
        .from(thumbnails)
        .where(eq(thumbnails.fileId, fileId))
        .orderBy(asc(thumbnails.size), desc(thumbnails.createdAt)),
    ])

    return {
      ...file,
      videoVersions: videoRows.map((row) => this.toVideoVersionDto(row)),
      subtitles: subtitleRows.map((row) => this.toSubtitleDto(row)),
      thumbnails: thumbnailRows.map((row) => this.toThumbnailDto(row)),
    }
  }

  async listFiles(input: ListContentFilesInput): Promise<ContentFileDto[]> {
    const page = Math.max(1, input.page ?? 1)
    const limit = Math.min(100, Math.max(1, input.limit ?? 20))

    let whereClause = eq(files.uploadedBy, input.uploadedBy)

    if (input.entityType) {
      whereClause = and(whereClause, eq(files.entityType, input.entityType))!
    }

    if (input.entityId) {
      whereClause = and(whereClause, eq(files.entityId, input.entityId))!
    }

    if (typeof input.isVideo === 'boolean') {
      whereClause = and(whereClause, eq(files.isVideo, input.isVideo))!
    }

    if (input.processingStatus) {
      whereClause = and(
        whereClause,
        eq(files.processingStatus, input.processingStatus),
      )!
    }

    const rows = await this.db
      .select()
      .from(files)
      .where(whereClause)
      .orderBy(desc(files.createdAt))
      .limit(limit)
      .offset((page - 1) * limit)

    return rows.map((row) => this.toContentFileDto(row))
  }

  async listFilesByEntity(
    entityType: string,
    entityId: string,
  ): Promise<ContentFileDto[]> {
    const rows = await this.db
      .select()
      .from(files)
      .where(
        and(eq(files.entityType, entityType), eq(files.entityId, entityId)),
      )
      .orderBy(desc(files.createdAt))

    return rows.map((row) => this.toContentFileDto(row))
  }

  async deleteFile(fileId: string): Promise<void> {
    await this.db.delete(files).where(eq(files.id, fileId))
  }

  async createVideoVersion(
    fileId: string,
    input: CreateVideoVersionInput,
  ): Promise<VideoVersionDto> {
    const [created] = await this.db
      .insert(videoVersions)
      .values({
        fileId,
        resolution: input.resolution,
        bitrate: input.bitrate,
        codec: input.codec,
        fileSize: input.fileSize,
        storagePath: input.storagePath,
        cdnUrl: input.cdnUrl,
        playlistUrl: input.playlistUrl,
        processingStatus: input.processingStatus ?? 'completed',
      })
      .returning()

    return this.toVideoVersionDto(created)
  }

  async createSubtitle(
    fileId: string,
    input: CreateSubtitleInput,
  ): Promise<SubtitleDto> {
    const [created] = await this.db
      .insert(subtitles)
      .values({
        fileId,
        language: input.language,
        format: input.format,
        storagePath: input.storagePath,
        cdnUrl: input.cdnUrl,
        isAutoGenerated: input.isAutoGenerated,
        isDefault: input.isDefault,
        label: input.label,
      })
      .returning()

    return this.toSubtitleDto(created)
  }

  async createThumbnail(
    fileId: string,
    input: CreateThumbnailInput,
  ): Promise<ThumbnailDto> {
    const [created] = await this.db
      .insert(thumbnails)
      .values({
        fileId,
        size: input.size,
        width: input.width,
        height: input.height,
        storagePath: input.storagePath,
        cdnUrl: input.cdnUrl,
        timestampSeconds: input.timestampSeconds,
      })
      .returning()

    return this.toThumbnailDto(created)
  }

  async createProcessingJob(
    input: CreateProcessingJobInput,
  ): Promise<ProcessingJobDto> {
    const [created] = await this.db
      .insert(processingJobs)
      .values({
        fileId: input.fileId,
        jobType: input.jobType,
        status: input.status ?? 'queued',
        progress: input.progress ?? 0,
        workerId: input.workerId,
        result: input.result ?? {},
        error: input.error,
        attempts: input.attempts ?? 0,
        maxAttempts: input.maxAttempts ?? 3,
        metadata: input.metadata ?? {},
      })
      .returning()

    return this.toProcessingJobDto(created)
  }

  async findActiveProcessingJob(
    fileId: string,
    jobType: string,
  ): Promise<ProcessingJobDto | null> {
    const [row] = await this.db
      .select()
      .from(processingJobs)
      .where(
        and(
          eq(processingJobs.fileId, fileId),
          eq(processingJobs.jobType, jobType),
          or(
            eq(processingJobs.status, 'queued'),
            eq(processingJobs.status, 'processing'),
          ),
        ),
      )
      .orderBy(desc(processingJobs.createdAt))
      .limit(1)

    if (!row) {
      return null
    }

    return this.toProcessingJobDto(row)
  }

  async findProcessingJobById(jobId: string): Promise<ProcessingJobDto | null> {
    const [row] = await this.db
      .select()
      .from(processingJobs)
      .where(eq(processingJobs.id, jobId))
      .limit(1)

    if (!row) {
      return null
    }

    return this.toProcessingJobDto(row)
  }

  async listProcessingJobs(fileId: string): Promise<ProcessingJobDto[]> {
    const rows = await this.db
      .select()
      .from(processingJobs)
      .where(eq(processingJobs.fileId, fileId))
      .orderBy(desc(processingJobs.createdAt))

    return rows.map((row) => this.toProcessingJobDto(row))
  }

  async updateProcessingJob(
    jobId: string,
    input: UpdateProcessingJobInput,
  ): Promise<ProcessingJobDto> {
    const [updated] = await this.db
      .update(processingJobs)
      .set({
        status: input.status,
        progress: input.progress,
        startedAt: input.startedAt,
        completedAt: input.completedAt,
        workerId: input.workerId,
        result: input.result,
        error: input.error,
        attempts: input.attempts,
        maxAttempts: input.maxAttempts,
        metadata: input.metadata,
        updatedAt: new Date(),
      })
      .where(eq(processingJobs.id, jobId))
      .returning()

    return this.toProcessingJobDto(updated)
  }

  private toContentFileDto(row: typeof files.$inferSelect): ContentFileDto {
    return {
      id: row.id,
      uploadedBy: row.uploadedBy,
      entityType: row.entityType ?? null,
      entityId: row.entityId ?? null,
      originalFilename: row.originalFilename,
      mimeType: row.mimeType ?? null,
      fileSize: row.fileSize ?? null,
      storageProvider: row.storageProvider ?? 's3',
      storagePath: row.storagePath,
      storageBucket: row.storageBucket ?? null,
      publicUrl: row.publicUrl ?? null,
      cdnUrl: row.cdnUrl ?? null,
      isVideo: row.isVideo ?? false,
      durationSeconds: row.durationSeconds ?? null,
      processingStatus: (row.processingStatus ??
        'uploaded') as ContentFileDto['processingStatus'],
      processingProgress: row.processingProgress ?? 0,
      checksum: row.checksum ?? null,
      metadata: toRecord(row.metadata),
      createdAt: row.createdAt ?? null,
      updatedAt: row.updatedAt ?? null,
    }
  }

  private toVideoVersionDto(
    row: typeof videoVersions.$inferSelect,
  ): VideoVersionDto {
    return {
      id: row.id,
      fileId: row.fileId,
      resolution: row.resolution,
      bitrate: row.bitrate ?? null,
      codec: row.codec ?? null,
      fileSize: row.fileSize ?? null,
      storagePath: row.storagePath ?? null,
      cdnUrl: row.cdnUrl ?? null,
      playlistUrl: row.playlistUrl ?? null,
      processingStatus: row.processingStatus ?? 'pending',
      createdAt: row.createdAt ?? null,
    }
  }

  private toSubtitleDto(row: typeof subtitles.$inferSelect): SubtitleDto {
    return {
      id: row.id,
      fileId: row.fileId,
      language: row.language,
      format: row.format ?? 'vtt',
      storagePath: row.storagePath ?? null,
      cdnUrl: row.cdnUrl ?? null,
      isAutoGenerated: row.isAutoGenerated ?? false,
      isDefault: row.isDefault ?? false,
      label: row.label ?? null,
      createdAt: row.createdAt ?? null,
    }
  }

  private toThumbnailDto(row: typeof thumbnails.$inferSelect): ThumbnailDto {
    return {
      id: row.id,
      fileId: row.fileId,
      size: row.size,
      width: row.width ?? null,
      height: row.height ?? null,
      storagePath: row.storagePath ?? null,
      cdnUrl: row.cdnUrl ?? null,
      timestampSeconds: row.timestampSeconds ?? null,
      createdAt: row.createdAt ?? null,
    }
  }

  private toProcessingJobDto(
    row: typeof processingJobs.$inferSelect,
  ): ProcessingJobDto {
    return {
      id: row.id,
      fileId: row.fileId,
      jobType: row.jobType,
      status: row.status as ProcessingJobDto['status'],
      progress: row.progress ?? 0,
      startedAt: row.startedAt ?? null,
      completedAt: row.completedAt ?? null,
      workerId: row.workerId ?? null,
      result: toRecord(row.result),
      error: row.error ?? null,
      attempts: row.attempts ?? 0,
      maxAttempts: row.maxAttempts ?? 3,
      metadata: toRecord(row.metadata),
      createdAt: row.createdAt ?? null,
      updatedAt: row.updatedAt ?? null,
    }
  }
}
