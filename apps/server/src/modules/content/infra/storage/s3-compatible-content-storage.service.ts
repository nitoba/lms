import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { InternalServerErrorException } from '@nestjs/common'
import {
  BuildObjectPathInput,
  ContentDownloadTarget,
  ContentObjectMetadata,
  ContentUploadTarget,
  CreateDownloadTargetInput,
  CreateUploadTargetInput,
  DeleteObjectInput,
  GetObjectMetadataInput,
  IContentStorage,
  UploadedObject,
  UploadObjectInput,
} from '@/modules/content/domain/services/content-storage.abstract'

type S3CompatibleStorageConfig = {
  provider: string
  endpoint: string
  region: string
  defaultBucket: string
  forcePathStyle?: boolean
  accessKeyId?: string
  secretAccessKey?: string
  requireExplicitCredentials?: boolean
  publicBaseUrl?: string
  presignedUploadExpiresInSeconds?: number
}

export abstract class S3CompatibleContentStorageService
  implements IContentStorage
{
  readonly provider: string

  private readonly s3Client: S3Client
  private readonly endpoint: string
  private readonly defaultBucket: string
  private readonly publicBaseUrl: string | null
  private readonly presignedUploadExpiresInSeconds: number
  private readonly hasStaticCredentials: boolean
  private readonly requireExplicitCredentials: boolean

  protected constructor(config: S3CompatibleStorageConfig) {
    this.provider = config.provider
    this.endpoint = this.normalizeBaseUrl(config.endpoint)
    this.defaultBucket = config.defaultBucket
    this.publicBaseUrl = config.publicBaseUrl
      ? this.normalizeBaseUrl(config.publicBaseUrl)
      : null
    this.hasStaticCredentials = Boolean(
      config.accessKeyId && config.secretAccessKey,
    )
    this.requireExplicitCredentials = config.requireExplicitCredentials ?? false
    this.presignedUploadExpiresInSeconds = this.clampExpiration(
      config.presignedUploadExpiresInSeconds,
    )

    this.s3Client = new S3Client({
      endpoint: this.endpoint,
      region: config.region,
      forcePathStyle: config.forcePathStyle ?? false,
      credentials:
        config.accessKeyId && config.secretAccessKey
          ? {
              accessKeyId: config.accessKeyId,
              secretAccessKey: config.secretAccessKey,
            }
          : undefined,
    })
  }

  createObjectPath(input: BuildObjectPathInput): string {
    const extension = this.extractExtension(input.originalFilename)

    if (input.entityType && input.entityId) {
      return `${this.sanitizeSegment(input.entityType)}/${this.sanitizeSegment(input.entityId)}/${Bun.randomUUIDv7()}${extension}`
    }

    return `users/${this.sanitizeSegment(input.uploadedBy)}/${Bun.randomUUIDv7()}${extension}`
  }

  async createUploadTarget(
    input: CreateUploadTargetInput,
  ): Promise<ContentUploadTarget> {
    this.assertReady(`${this.provider} storage is not configured`)

    const bucket = input.bucket ?? this.defaultBucket
    const objectPath = this.normalizeObjectPath(input.objectPath)
    const expiresIn = this.clampExpiration(input.expiresInSeconds)
    const expiresAt = new Date(Date.now() + expiresIn * 1000)

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: objectPath,
      ContentType: input.mimeType,
    })

    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn,
      signableHeaders: input.mimeType ? new Set(['content-type']) : undefined,
    })

    const publicUrl = this.buildPublicUrl(bucket, objectPath)

    return {
      method: 'PUT',
      uploadUrl,
      headers: input.mimeType
        ? {
            'Content-Type': input.mimeType,
          }
        : {},
      bucket,
      objectPath,
      publicUrl,
      cdnUrl: publicUrl,
      expiresAt,
    }
  }

  async createDownloadTarget(
    input: CreateDownloadTargetInput,
  ): Promise<ContentDownloadTarget> {
    this.assertReady(`${this.provider} storage is not configured`)

    const bucket = input.bucket ?? this.defaultBucket
    const objectPath = this.normalizeObjectPath(input.objectPath)
    const expiresIn = this.clampExpiration(input.expiresInSeconds)
    const expiresAt = new Date(Date.now() + expiresIn * 1000)

    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: objectPath,
    })

    const downloadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn,
    })

    return {
      method: 'GET',
      downloadUrl,
      bucket,
      objectPath,
      expiresAt,
    }
  }

  async uploadObject(input: UploadObjectInput): Promise<UploadedObject> {
    this.assertReady(`${this.provider} storage is not configured`)

    const bucket = input.bucket ?? this.defaultBucket
    const objectPath = this.normalizeObjectPath(input.objectPath)

    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: objectPath,
        ContentType: input.contentType,
        CacheControl: input.cacheControl,
        Body: input.body,
      }),
    )

    const publicUrl = this.buildPublicUrl(bucket, objectPath)

    return {
      bucket,
      objectPath,
      publicUrl,
      cdnUrl: publicUrl,
    }
  }

  async deleteObject(input: DeleteObjectInput): Promise<void> {
    this.assertReady(`${this.provider} storage is not configured`)

    const bucket = input.bucket ?? this.defaultBucket
    const objectPath = this.normalizeObjectPath(input.objectPath)

    await this.s3Client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: objectPath,
      }),
    )
  }

  async getObjectMetadata(
    input: GetObjectMetadataInput,
  ): Promise<ContentObjectMetadata | null> {
    this.assertReady(`${this.provider} storage is not configured`)

    const bucket = input.bucket ?? this.defaultBucket
    const objectPath = this.normalizeObjectPath(input.objectPath)

    try {
      const head = await this.s3Client.send(
        new HeadObjectCommand({
          Bucket: bucket,
          Key: objectPath,
        }),
      )

      return {
        eTag: head.ETag ?? null,
        contentType: head.ContentType ?? null,
        sizeBytes: head.ContentLength ?? null,
        lastModifiedAt: head.LastModified ?? null,
      }
    } catch (error) {
      if (
        error instanceof S3ServiceException &&
        (error.$metadata.httpStatusCode === 404 ||
          error.name === 'NotFound' ||
          error.name === 'NoSuchKey')
      ) {
        return null
      }

      throw error
    }
  }

  protected assertReady(message: string): void {
    if (!this.endpoint) {
      throw new InternalServerErrorException(`${message}: endpoint is missing`)
    }

    if (!this.defaultBucket) {
      throw new InternalServerErrorException(`${message}: bucket is missing`)
    }

    if (this.requireExplicitCredentials && !this.hasStaticCredentials) {
      throw new InternalServerErrorException(
        `${message}: credentials are missing`,
      )
    }
  }

  private buildPublicUrl(bucket: string, objectPath: string): string | null {
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl}/${objectPath}`
    }

    return `${this.endpoint}/${bucket}/${objectPath}`
  }

  private extractExtension(originalFilename: string): string {
    const normalized = originalFilename.trim()
    const extensionMatch = normalized.match(/\.[a-zA-Z0-9]{1,10}$/)

    return extensionMatch ? extensionMatch[0].toLowerCase() : ''
  }

  private sanitizeSegment(value: string): string {
    const sanitized = value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')

    if (!sanitized) {
      return 'item'
    }

    return sanitized
  }

  private normalizeBaseUrl(value: string): string {
    return value.replace(/\/+$/, '')
  }

  private normalizeObjectPath(value: string): string {
    return value
      .replace(/^\/+/, '')
      .replace(/\/{2,}/g, '/')
      .replace(/\.\./g, '')
  }

  private clampExpiration(expiresInSeconds?: number): number {
    const candidate =
      expiresInSeconds ?? this.presignedUploadExpiresInSeconds ?? 900

    return Math.min(604800, Math.max(60, candidate))
  }
}
