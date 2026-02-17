import { Injectable } from '@nestjs/common'
import { S3CompatibleContentStorageService } from '@/modules/content/infra/storage/s3-compatible-content-storage.service'
import { EnvService } from '@/shared/env/env.service'

@Injectable()
export class MinioContentStorageService extends S3CompatibleContentStorageService {
  constructor(envService: EnvService) {
    const endpoint =
      envService.get('STORAGE_ENDPOINT') ?? 'http://localhost:9000'
    const bucket = envService.get('STORAGE_BUCKET') ?? 'lms-content'

    super({
      provider: 'minio',
      endpoint,
      region: envService.get('STORAGE_REGION') ?? 'us-east-1',
      defaultBucket: bucket,
      forcePathStyle: envService.get('STORAGE_FORCE_PATH_STYLE') ?? true,
      accessKeyId: envService.get('STORAGE_ACCESS_KEY_ID'),
      secretAccessKey: envService.get('STORAGE_SECRET_ACCESS_KEY'),
      requireExplicitCredentials: true,
      publicBaseUrl:
        envService.get('STORAGE_PUBLIC_BASE_URL') ??
        `${endpoint.replace(/\/+$/, '')}/${bucket}`,
      presignedUploadExpiresInSeconds: envService.get(
        'STORAGE_PRESIGNED_UPLOAD_EXPIRES_IN_SECONDS',
      ),
    })
  }
}
