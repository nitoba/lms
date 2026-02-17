import { Injectable, OnModuleInit } from '@nestjs/common'
import { CoursePublishedEvent } from '@/modules/courses/domain/events/course-published.event'
import { CourseCompletedEvent } from '@/modules/progress/domain/events/course-completed.event'
import { LessonCompletedEvent } from '@/modules/progress/domain/events/lesson-completed.event'
import { IEventBus } from '@/shared/infra/event-bus/event-bus'
import { NotificationsService } from './notifications.service'

@Injectable()
export class NotificationsEventHandlersService implements OnModuleInit {
  constructor(
    private readonly eventBus: IEventBus,
    private readonly notificationsService: NotificationsService,
  ) {}

  onModuleInit(): void {
    this.eventBus.subscribe<CoursePublishedEvent>(
      CoursePublishedEvent.name,
      async (event) => {
        await this.notificationsService.sendEmailNotification({
          userId: event.publishedBy,
          type: 'course_published',
          templateName: 'course_published',
          title: 'Curso publicado com sucesso',
          message: 'Seu curso foi publicado com sucesso.',
          data: {
            courseId: event.courseId,
            publishedBy: event.publishedBy,
          },
        })
      },
    )

    this.eventBus.subscribe<LessonCompletedEvent>(
      LessonCompletedEvent.name,
      async (event) => {
        await this.notificationsService.sendEmailNotification({
          userId: event.userId,
          type: 'lesson_completed',
          templateName: 'lesson_completed',
          title: 'Licao concluida',
          message: 'Parabens por concluir uma licao.',
          data: {
            lessonId: event.lessonId,
            courseId: event.courseId,
          },
        })
      },
    )

    this.eventBus.subscribe<CourseCompletedEvent>(
      CourseCompletedEvent.name,
      async (event) => {
        await this.notificationsService.sendEmailNotification({
          userId: event.userId,
          type: 'course_completed',
          templateName: 'course_completed',
          title: 'Curso concluido',
          message: 'Parabens por concluir o curso.',
          data: {
            courseId: event.courseId,
            enrollmentId: event.enrollmentId,
          },
        })
      },
    )
  }
}
