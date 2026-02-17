import { Result } from 'better-result'
import {
  ContentFileDetailsDto,
  ContentFileDto,
} from '@/modules/content/contracts/dto/content.dto'

export abstract class IContentModule {
  abstract getFileById(
    fileId: string,
  ): Promise<Result<ContentFileDetailsDto, string>>

  abstract listFilesByEntity(
    entityType: string,
    entityId: string,
  ): Promise<ContentFileDto[]>
}
