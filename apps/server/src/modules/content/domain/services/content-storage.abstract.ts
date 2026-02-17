import type { Readable } from 'node:stream'

export type CreateUploadTargetInput = {
  objectPath: string
  mimeType?: string
  bucket?: string
  expiresInSeconds?: number
}

export type ContentUploadTarget = {
  method: 'PUT'
  uploadUrl: string
  headers: Record<string, string>
  bucket: string
  objectPath: string
  publicUrl: string | null
  cdnUrl: string | null
  expiresAt: Date
}

export type CreateDownloadTargetInput = {
  objectPath: string
  bucket?: string
  expiresInSeconds?: number
}

export type ContentDownloadTarget = {
  method: 'GET'
  downloadUrl: string
  bucket: string
  objectPath: string
  expiresAt: Date
}

export type UploadObjectInput = {
  objectPath: string
  contentType?: string
  cacheControl?: string
  body: Uint8Array | Readable
  bucket?: string
}

export type UploadedObject = {
  bucket: string
  objectPath: string
  publicUrl: string | null
  cdnUrl: string | null
}

export type DeleteObjectInput = {
  objectPath: string
  bucket?: string
}

export type GetObjectMetadataInput = {
  objectPath: string
  bucket?: string
}

export type ContentObjectMetadata = {
  eTag: string | null
  contentType: string | null
  sizeBytes: number | null
  lastModifiedAt: Date | null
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

  abstract createDownloadTarget(
    input: CreateDownloadTargetInput,
  ): Promise<ContentDownloadTarget>

  abstract uploadObject(input: UploadObjectInput): Promise<UploadedObject>

  abstract deleteObject(input: DeleteObjectInput): Promise<void>

  abstract getObjectMetadata(
    input: GetObjectMetadataInput,
  ): Promise<ContentObjectMetadata | null>
}
