export type CreateUploadTargetInput = {
  objectPath: string
  mimeType?: string
}

export type ContentUploadTarget = {
  method: 'PUT'
  uploadUrl: string
  headers: Record<string, string>
  bucket: string
  objectPath: string
  publicUrl: string | null
  cdnUrl: string | null
}

export type BuildObjectPathInput = {
  originalFilename: string
  uploadedBy: string
  entityType?: string
  entityId?: string
}

export abstract class IContentStorage {
  abstract readonly provider: string

  abstract createObjectPath(input: BuildObjectPathInput): string

  abstract createUploadTarget(
    input: CreateUploadTargetInput,
  ): Promise<ContentUploadTarget>

  abstract deleteObject(objectPath: string): Promise<void>
}
