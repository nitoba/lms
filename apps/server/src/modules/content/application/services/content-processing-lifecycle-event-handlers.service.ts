import { createHmac } from 'node:crypto'
import { Injectable, OnModuleInit, Optional } from '@nestjs/common'
import { ContentProcessingJobCompletedEvent } from '@/modules/content/domain/events/content-processing-job-completed.event'
import { ContentProcessingJobFailedEvent } from '@/modules/content/domain/events/content-processing-job-failed.event'
import { INotificationsModule } from '@/modules/notifications/contracts/i-notifications.module'
import { EnvService } from '@/shared/env/env.service'
import { IEventBus } from '@/shared/infra/event-bus/event-bus'

@Injectable()
export class ContentProcessingLifecycleEventHandlersService
  implements OnModuleInit
{
  constructor(
    private readonly envService: EnvService,
    @Optional()
    private readonly notificationsModule?: INotificationsModule,
    @Optional()
    private readonly eventBus?: IEventBus,
  ) {}

  onModuleInit(): void {
    if (!this.eventBus) {
      return
    }

    this.eventBus.subscribe<ContentProcessingJobCompletedEvent>(
      ContentProcessingJobCompletedEvent.name,
      async (event) => {
        await this.handleJobCompleted(event)
      },
    )

    this.eventBus.subscribe<ContentProcessingJobFailedEvent>(
      ContentProcessingJobFailedEvent.name,
      async (event) => {
        await this.handleJobFailed(event)
      },
    )
  }

  private async handleJobCompleted(
    event: ContentProcessingJobCompletedEvent,
  ): Promise<void> {
    if (this.notificationsModule) {
      await this.notificationsModule.sendEmailNotification({
        userId: event.uploadedBy,
        type: 'content_processing_completed',
        title: 'Content processing completed',
        message: 'Your uploaded content is ready to use.',
        data: {
          fileId: event.fileId,
          processingJobId: event.processingJobId,
          jobType: event.jobType,
          result: event.result,
        },
      })
    }

    await this.sendWebhook('content.processing.completed', {
      processingJobId: event.processingJobId,
      fileId: event.fileId,
      uploadedBy: event.uploadedBy,
      jobType: event.jobType,
      result: event.result,
      occurredAt: event.occurredAt.toISOString(),
    })
  }

  private async handleJobFailed(
    event: ContentProcessingJobFailedEvent,
  ): Promise<void> {
    if (this.notificationsModule) {
      await this.notificationsModule.sendEmailNotification({
        userId: event.uploadedBy,
        type: 'content_processing_failed',
        title: 'Content processing failed',
        message: 'Your uploaded content failed to process.',
        data: {
          fileId: event.fileId,
          processingJobId: event.processingJobId,
          jobType: event.jobType,
          error: event.error,
          result: event.result,
        },
      })
    }

    await this.sendWebhook('content.processing.failed', {
      processingJobId: event.processingJobId,
      fileId: event.fileId,
      uploadedBy: event.uploadedBy,
      jobType: event.jobType,
      error: event.error,
      result: event.result,
      occurredAt: event.occurredAt.toISOString(),
    })
  }

  private async sendWebhook(
    eventType: string,
    payloadData: Record<string, unknown>,
  ): Promise<void> {
    const webhookUrl = this.envService.get('CONTENT_PROCESSING_WEBHOOK_URL')

    if (!webhookUrl) {
      return
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }

    const webhookSecret = this.envService.get(
      'CONTENT_PROCESSING_WEBHOOK_SECRET',
    )

    const payload = JSON.stringify({
      type: eventType,
      data: payloadData,
    })

    if (webhookSecret) {
      const signature = createHmac('sha256', webhookSecret)
        .update(payload)
        .digest('hex')
      headers['X-Content-Webhook-Signature'] = `sha256=${signature}`
    }

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers,
      body: payload,
    })

    if (!response.ok) {
      throw new Error(
        `Content processing webhook failed with status ${response.status}`,
      )
    }
  }
}
