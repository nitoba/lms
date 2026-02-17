export const CONTENT_PROCESSING_QUEUE_NAME = 'content-processing'

export const CONTENT_PROCESSING_VIDEO_TRANSCODE_JOB = 'video_transcode'

export type VideoTranscodeQueueJobData = {
  processingJobId: string
  fileId: string
  uploadedBy: string
  storageBucket: string | null
  storagePath: string
}

export type ContentProcessingQueueJobData = VideoTranscodeQueueJobData
