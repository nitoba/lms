import { Injectable } from '@nestjs/common'
import {
  BuildObjectPathInput,
  ContentUploadTarget,
  CreateUploadTargetInput,
  IContentStorage,
} from '@/modules/content/domain/services/content-storage.abstract'
import { EnvService } from '@/shared/env/env.service'

@Injectable()
export class R2ContentStorageService implements IContentStorage {
  readonly provider = 'r2'

  constructor(private readonly envService: EnvService) {}

  createObjectPath(input: BuildObjectPathInput): string {
    const extension = this.extractExtension(input.originalFilename)
    const entityScope =
      input.entityType && input.entityId
        ? `${input.entityType}/${input.entityId}`
        : `users/${input.uploadedBy}`

    return `${entityScope}/${Bun.randomUUIDv7()}${extension}`
  }

  async createUploadTarget(
    input: CreateUploadTargetInput,
  ): Promise<ContentUploadTarget> {
    const bucket =
      this.envService.get('R2_BUCKET') ??
      this.envService.get('STORAGE_BUCKET') ??
      'lms-content'
    const endpoint = this.normalizeBaseUrl(this.resolveEndpoint())
    const objectPath = this.normalizePath(input.objectPath)
    const uploadUrl = `${endpoint}/${bucket}/${objectPath}`
    const publicBase =
      this.envService.get('R2_PUBLIC_BASE_URL') ??
      this.envService.get('R2_ENDPOINT')
    const publicUrl = publicBase
      ? `${this.normalizeBaseUrl(publicBase)}/${bucket}/${objectPath}`
      : null

    return {
      method: 'PUT',
      uploadUrl,
      headers: {
        'Content-Type': input.mimeType ?? 'application/octet-stream',
      },
      bucket,
      objectPath,
      publicUrl,
      cdnUrl: publicUrl,
    }
  }

  async deleteObject(_: string): Promise<void> {
    return
  }

  private resolveEndpoint(): string {
    const endpoint = this.envService.get('R2_ENDPOINT')

    if (endpoint) {
      return endpoint
    }

    return 'https://example-account-id.r2.cloudflarestorage.com'
  }

  private extractExtension(originalFilename: string): string {
    const normalized = originalFilename.trim()
    const lastDotIndex = normalized.lastIndexOf('.')

    if (lastDotIndex <= 0 || lastDotIndex === normalized.length - 1) {
      return ''
    }

    return normalized.slice(lastDotIndex).toLowerCase()
  }

  private normalizeBaseUrl(value: string): string {
    return value.replace(/\/+$/, '')
  }

  private normalizePath(value: string): string {
    return value
      .replace(/^\/+/, '')
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/')
  }
}
