import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import { Session, type UserSession } from '@thallesp/nestjs-better-auth'
import { RequirePermission } from '@/modules/auth/presentation/http/decorators/require-permission.decorator'
import { PermissionsGuard } from '@/modules/auth/presentation/http/guards/permissions.guard'
import { ContentService } from '@/modules/content/application/services/content.service'
import type {
  CompleteUploadDto,
  CreateSubtitleDto,
  CreateThumbnailDto,
  CreateVideoVersionDto,
  InitiateUploadDto,
  ListContentFilesQueryDto,
} from '@/modules/content/presentation/http/dto/content.schemas'
import {
  completeUploadSchema,
  createSubtitleSchema,
  createThumbnailSchema,
  createVideoVersionSchema,
  initiateUploadSchema,
  listContentFilesQuerySchema,
} from '@/modules/content/presentation/http/dto/content.schemas'
import { ZodValidationPipe } from '@/shared/http/pipes/zod-validation.pipe'

@Controller('api/content/files')
@UseGuards(PermissionsGuard)
export class ContentController {
  constructor(private readonly contentService: ContentService) {}

  @Post('upload-url')
  @RequirePermission('content', 'upload')
  async initiateUpload(
    @Body(new ZodValidationPipe(initiateUploadSchema))
    body: InitiateUploadDto,
    @Session() session: UserSession,
  ) {
    return this.contentService.initiateUpload(session.user.id, body)
  }

  @Get()
  @RequirePermission('content', 'read')
  async listFiles(
    @Query(new ZodValidationPipe(listContentFilesQuerySchema))
    query: ListContentFilesQueryDto,
    @Session() session: UserSession,
  ) {
    return this.contentService.listFilesForUser({
      uploadedBy: session.user.id,
      entityType: query.entityType,
      entityId: query.entityId,
      isVideo: query.isVideo,
      processingStatus: query.processingStatus,
      page: query.page,
      limit: query.limit,
    })
  }

  @Get(':id')
  @RequirePermission('content', 'read', 'params.id')
  async findFile(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    return this.contentService.getFileForUser(id, session.user.id)
  }

  @Put(':id/complete')
  @RequirePermission('content', 'upload', 'params.id')
  async completeUpload(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(completeUploadSchema)) body: CompleteUploadDto,
    @Session() session: UserSession,
  ) {
    return this.contentService.completeUpload(id, session.user.id, body)
  }

  @Post(':id/video-versions')
  @RequirePermission('content', 'upload', 'params.id')
  async createVideoVersion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createVideoVersionSchema))
    body: CreateVideoVersionDto,
    @Session() session: UserSession,
  ) {
    return this.contentService.createVideoVersion(id, session.user.id, body)
  }

  @Get(':id/jobs')
  @RequirePermission('content', 'read', 'params.id')
  async listProcessingJobs(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    return this.contentService.listProcessingJobsForUser(id, session.user.id)
  }

  @Post(':id/subtitles')
  @RequirePermission('content', 'upload', 'params.id')
  async createSubtitle(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createSubtitleSchema)) body: CreateSubtitleDto,
    @Session() session: UserSession,
  ) {
    return this.contentService.createSubtitle(id, session.user.id, body)
  }

  @Post(':id/thumbnails')
  @RequirePermission('content', 'upload', 'params.id')
  async createThumbnail(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createThumbnailSchema))
    body: CreateThumbnailDto,
    @Session() session: UserSession,
  ) {
    return this.contentService.createThumbnail(id, session.user.id, body)
  }

  @Delete(':id')
  @RequirePermission('content', 'delete', 'params.id')
  async deleteFile(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    await this.contentService.deleteFileForUser(id, session.user.id)
    return { success: true }
  }
}
