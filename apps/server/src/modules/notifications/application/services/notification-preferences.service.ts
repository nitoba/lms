import { Injectable } from '@nestjs/common'
import { NotificationPreferenceDto } from '@/modules/notifications/contracts/dto/notification.dto'
import {
  INotificationPreferenceRepository,
  UpdateNotificationPreferenceInput,
} from '@/modules/notifications/domain/repositories/notification-preference-repository.abstract'

@Injectable()
export class NotificationPreferencesService {
  constructor(
    private readonly preferenceRepository: INotificationPreferenceRepository,
  ) {}

  async getForUser(userId: string): Promise<NotificationPreferenceDto> {
    return this.preferenceRepository.getByUserId(userId)
  }

  async updateForUser(
    userId: string,
    input: UpdateNotificationPreferenceInput,
  ): Promise<NotificationPreferenceDto> {
    return this.preferenceRepository.updateByUserId(userId, input)
  }
}
