import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common'
import {
  ProcessingCallbackInputDto,
  ProcessingJobDto,
} from '@/modules/content/contracts/dto/content.dto'
import { ContentProcessingJobCompletedEvent } from '@/modules/content/domain/events/content-processing-job-completed.event'
import { ContentProcessingJobFailedEvent } from '@/modules/content/domain/events/content-processing-job-failed.event'
import { IContentRepository } from '@/modules/content/domain/repositories/content-repository.abstract'
import { EnvService } from '@/shared/env/env.service'
import { IEventBus } from '@/shared/infra/event-bus/event-bus'

@Injectable()
export class ContentProcessingLifecycleService {
  constructor(
    private readonly contentRepository: IContentRepository,
    private readonly envService: EnvService,
    @Optional()
    private readonly eventBus?: IEventBus,
  ) {}

  async handleAuthenticatedCallback(
    jobId: string,
    input: ProcessingCallbackInputDto,
    providedToken: string | undefined,
  ): Promise<ProcessingJobDto> {
    this.assertCallbackToken(providedToken)
    return this.applyCallback(jobId, input)
  }

  async applyCallback(
    jobId: string,
    input: ProcessingCallbackInputDto,
  ): Promise<ProcessingJobDto> {
    const job = await this.contentRepository.findProcessingJobById(jobId)

    if (!job) {
      throw new NotFoundException('Processing job not found')
    }

    if (job.status === 'completed') {
      return job
    }

    const file = await this.contentRepository.findFileById(job.fileId)

    if (!file) {
      throw new NotFoundException(
        'Content file for processing job was not found',
      )
    }

    const now = new Date()
    const progress = this.resolveProgress(
      input.status,
      input.progress,
      job.progress,
    )
    const mergedJobMetadata = input.metadata
      ? { ...job.metadata, ...input.metadata }
      : job.metadata
    const mergedJobResult = input.result
      ? { ...job.result, ...input.result }
      : job.result
    const mergedFileMetadata = input.metadata
      ? { ...file.metadata, ...input.metadata }
      : file.metadata

    if (input.status === 'processing') {
      const updatedJob = await this.contentRepository.updateProcessingJob(
        job.id,
        {
          status: 'processing',
          progress,
          workerId: input.workerId ?? job.workerId,
          startedAt: job.startedAt ?? now,
          metadata: mergedJobMetadata,
          result: mergedJobResult,
        },
      )

      await this.contentRepository.updateFile(file.id, {
        processingStatus: 'processing',
        processingProgress: progress,
        metadata: mergedFileMetadata,
      })

      return updatedJob
    }

    if (input.status === 'completed') {
      await this.persistGeneratedArtifacts(file.id, input)

      const updatedJob = await this.contentRepository.updateProcessingJob(
        job.id,
        {
          status: 'completed',
          progress: 100,
          workerId: input.workerId ?? job.workerId,
          startedAt: job.startedAt ?? now,
          completedAt: now,
          metadata: mergedJobMetadata,
          result: mergedJobResult,
          error: null,
        },
      )

      await this.contentRepository.updateFile(file.id, {
        durationSeconds:
          input.durationSeconds ?? file.durationSeconds ?? undefined,
        processingStatus: 'completed',
        processingProgress: 100,
        metadata: mergedFileMetadata,
      })

      await this.publishJobCompletedEvent({
        processingJobId: updatedJob.id,
        fileId: file.id,
        uploadedBy: file.uploadedBy,
        jobType: updatedJob.jobType,
        result: updatedJob.result,
      })

      return updatedJob
    }

    const errorMessage = input.error ?? 'Processing job failed'
    const updatedJob = await this.contentRepository.updateProcessingJob(
      job.id,
      {
        status: 'failed',
        progress,
        workerId: input.workerId ?? job.workerId,
        startedAt: job.startedAt ?? now,
        completedAt: now,
        metadata: mergedJobMetadata,
        result: mergedJobResult,
        error: errorMessage,
      },
    )

    await this.contentRepository.updateFile(file.id, {
      processingStatus: 'failed',
      processingProgress: progress,
      metadata: mergedFileMetadata,
    })

    await this.publishJobFailedEvent({
      processingJobId: updatedJob.id,
      fileId: file.id,
      uploadedBy: file.uploadedBy,
      jobType: updatedJob.jobType,
      error: errorMessage,
      result: updatedJob.result,
    })

    return updatedJob
  }

  private assertCallbackToken(providedToken: string | undefined): void {
    const expectedToken = this.envService.get(
      'CONTENT_PROCESSING_CALLBACK_TOKEN',
    )

    if (!expectedToken) {
      throw new InternalServerErrorException(
        'CONTENT_PROCESSING_CALLBACK_TOKEN is not configured',
      )
    }

    if (!providedToken || providedToken !== expectedToken) {
      throw new UnauthorizedException('Invalid processing callback token')
    }
  }

  private resolveProgress(
    status: ProcessingCallbackInputDto['status'],
    inputProgress: number | undefined,
    currentProgress: number,
  ): number {
    if (status === 'completed') {
      return 100
    }

    if (status === 'processing') {
      const candidate = inputProgress ?? Math.max(1, currentProgress)
      return Math.min(99, Math.max(1, candidate))
    }

    const candidate = inputProgress ?? currentProgress
    return Math.min(100, Math.max(0, candidate))
  }

  private async persistGeneratedArtifacts(
    fileId: string,
    input: ProcessingCallbackInputDto,
  ): Promise<void> {
    const details = await this.contentRepository.findFileDetailsById(fileId)

    if (!details) {
      throw new NotFoundException(
        'Content file not found while persisting outputs',
      )
    }

    const existingVideoVersionKeys = new Set(
      details.videoVersions.map((item) =>
        [item.resolution, item.storagePath ?? '', item.playlistUrl ?? ''].join(
          '|',
        ),
      ),
    )

    const existingSubtitleKeys = new Set(
      details.subtitles.map((item) =>
        [item.language, item.format, item.storagePath ?? ''].join('|'),
      ),
    )

    const existingThumbnailKeys = new Set(
      details.thumbnails.map((item) =>
        [item.size, item.storagePath ?? '', item.timestampSeconds ?? ''].join(
          '|',
        ),
      ),
    )

    for (const videoVersion of input.videoVersions ?? []) {
      const key = [
        videoVersion.resolution,
        videoVersion.storagePath ?? '',
        videoVersion.playlistUrl ?? '',
      ].join('|')

      if (existingVideoVersionKeys.has(key)) {
        continue
      }

      await this.contentRepository.createVideoVersion(fileId, {
        resolution: videoVersion.resolution,
        bitrate: videoVersion.bitrate,
        codec: videoVersion.codec,
        fileSize: videoVersion.fileSize,
        storagePath: videoVersion.storagePath,
        cdnUrl: videoVersion.cdnUrl,
        playlistUrl: videoVersion.playlistUrl,
        processingStatus: videoVersion.processingStatus,
      })

      existingVideoVersionKeys.add(key)
    }

    for (const subtitle of input.subtitles ?? []) {
      const key = [
        subtitle.language,
        subtitle.format ?? 'vtt',
        subtitle.storagePath ?? '',
      ].join('|')

      if (existingSubtitleKeys.has(key)) {
        continue
      }

      await this.contentRepository.createSubtitle(fileId, {
        language: subtitle.language,
        format: subtitle.format,
        storagePath: subtitle.storagePath,
        cdnUrl: subtitle.cdnUrl,
        isAutoGenerated: subtitle.isAutoGenerated,
        isDefault: subtitle.isDefault,
        label: subtitle.label,
      })

      existingSubtitleKeys.add(key)
    }

    for (const thumbnail of input.thumbnails ?? []) {
      const key = [
        thumbnail.size,
        thumbnail.storagePath ?? '',
        thumbnail.timestampSeconds ?? '',
      ].join('|')

      if (existingThumbnailKeys.has(key)) {
        continue
      }

      await this.contentRepository.createThumbnail(fileId, {
        size: thumbnail.size,
        width: thumbnail.width,
        height: thumbnail.height,
        storagePath: thumbnail.storagePath,
        cdnUrl: thumbnail.cdnUrl,
        timestampSeconds: thumbnail.timestampSeconds,
      })

      existingThumbnailKeys.add(key)
    }
  }

  private async publishJobCompletedEvent(input: {
    processingJobId: string
    fileId: string
    uploadedBy: string
    jobType: string
    result: Record<string, unknown>
  }): Promise<void> {
    if (!this.eventBus) {
      return
    }

    await this.eventBus.publish(new ContentProcessingJobCompletedEvent(input))
  }

  private async publishJobFailedEvent(input: {
    processingJobId: string
    fileId: string
    uploadedBy: string
    jobType: string
    error: string
    result: Record<string, unknown>
  }): Promise<void> {
    if (!this.eventBus) {
      return
    }

    await this.eventBus.publish(new ContentProcessingJobFailedEvent(input))
  }
}
