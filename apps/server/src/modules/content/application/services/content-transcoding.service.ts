import { execFile, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { promisify } from 'node:util'
import { Injectable } from '@nestjs/common'
import type {
  ProcessingCallbackThumbnailDto,
  ProcessingCallbackVideoVersionDto,
} from '@/modules/content/contracts/dto/content.dto'
import { IContentStorage } from '@/modules/content/domain/services/content-storage.abstract'
import { EnvService } from '@/shared/env/env.service'

const execFileAsync = promisify(execFile)

type TranscodeInput = {
  fileId: string
  storageBucket: string | null
  storagePath: string
}

type TranscodeOutput = {
  durationSeconds: number | undefined
  videoVersions: ProcessingCallbackVideoVersionDto[]
  thumbnails: ProcessingCallbackThumbnailDto[]
  result: Record<string, unknown>
}

type VideoProbeInfo = {
  width: number
  height: number
  durationSeconds: number | undefined
}

type RenditionSpec = {
  height: number
  width: number
  videoBitrateKbps: number
  audioBitrateKbps: number
}

@Injectable()
export class ContentTranscodingService {
  constructor(
    private readonly contentStorage: IContentStorage,
    private readonly envService: EnvService,
  ) {}

  async transcodeVideoToHls(input: TranscodeInput): Promise<TranscodeOutput> {
    const ffmpegPath = this.envService.get('CONTENT_FFMPEG_PATH') ?? 'ffmpeg'
    const ffprobePath = this.envService.get('CONTENT_FFPROBE_PATH') ?? 'ffprobe'

    const workdir = await mkdtemp(join(tmpdir(), 'lms-content-processing-'))

    try {
      const sourcePath = join(workdir, 'source.mp4')

      await this.downloadSourceVideo({
        bucket: input.storageBucket,
        objectPath: input.storagePath,
        destinationPath: sourcePath,
      })

      const probe = await this.probeVideo(ffprobePath, sourcePath)
      const renditions = this.buildRenditionLadder(probe)

      const hlsRootDir = join(workdir, 'hls')
      await mkdir(hlsRootDir, { recursive: true })

      const uploadedRenditions: Array<{
        spec: RenditionSpec
        playlistObjectPath: string
        playlistCdnUrl: string | null
      }> = []

      const processingPrefix = `processed/${input.fileId}/${randomUUID()}`

      for (const rendition of renditions) {
        const renditionDirName = `${rendition.height}p`
        const renditionLocalDir = join(hlsRootDir, renditionDirName)
        await mkdir(renditionLocalDir, { recursive: true })

        await this.runFfmpeg(ffmpegPath, [
          '-y',
          '-i',
          sourcePath,
          '-map',
          '0:v:0',
          '-map',
          '0:a:0?',
          '-vf',
          `scale=-2:${rendition.height}`,
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-pix_fmt',
          'yuv420p',
          '-profile:v',
          'high',
          '-b:v',
          `${rendition.videoBitrateKbps}k`,
          '-maxrate',
          `${Math.round(rendition.videoBitrateKbps * 1.07)}k`,
          '-bufsize',
          `${rendition.videoBitrateKbps * 2}k`,
          '-c:a',
          'aac',
          '-b:a',
          `${rendition.audioBitrateKbps}k`,
          '-ac',
          '2',
          '-ar',
          '48000',
          '-f',
          'hls',
          '-hls_time',
          '4',
          '-hls_playlist_type',
          'vod',
          '-hls_segment_type',
          'fmp4',
          '-hls_flags',
          'independent_segments',
          '-hls_fmp4_init_filename',
          'init.mp4',
          '-hls_segment_filename',
          join(renditionLocalDir, 'seg_%05d.m4s'),
          join(renditionLocalDir, 'index.m3u8'),
        ])

        const uploaded = await this.uploadDirectory({
          localDir: renditionLocalDir,
          objectPrefix: `${processingPrefix}/hls/${renditionDirName}`,
        })

        const playlistUpload = uploaded.find((item) =>
          item.objectPath.endsWith('/index.m3u8'),
        )

        if (!playlistUpload) {
          throw new Error(
            `Missing uploaded playlist for rendition ${renditionDirName}`,
          )
        }

        uploadedRenditions.push({
          spec: rendition,
          playlistObjectPath: playlistUpload.objectPath,
          playlistCdnUrl: playlistUpload.cdnUrl,
        })
      }

      const masterPlaylistContent = this.buildMasterPlaylist(uploadedRenditions)
      const masterLocalPath = join(hlsRootDir, 'master.m3u8')
      await writeFile(masterLocalPath, masterPlaylistContent, 'utf-8')

      const masterUpload = await this.uploadSingleFile({
        localPath: masterLocalPath,
        objectPath: `${processingPrefix}/hls/master.m3u8`,
        cacheControl: 'public, max-age=60',
      })

      const thumbnailTimestamp = this.resolveThumbnailTimestamp(
        probe.durationSeconds,
      )
      const thumbnailSpecs = [
        { size: 'small', width: 320 },
        { size: 'medium', width: 640 },
        { size: 'large', width: 1280 },
      ]

      const thumbnails: ProcessingCallbackThumbnailDto[] = []

      for (const spec of thumbnailSpecs) {
        const thumbnailLocalPath = join(workdir, `thumbnail-${spec.size}.jpg`)

        await this.runFfmpeg(ffmpegPath, [
          '-y',
          '-ss',
          `${thumbnailTimestamp}`,
          '-i',
          sourcePath,
          '-frames:v',
          '1',
          '-vf',
          `scale=${spec.width}:-2`,
          thumbnailLocalPath,
        ])

        const uploadedThumbnail = await this.uploadSingleFile({
          localPath: thumbnailLocalPath,
          objectPath: `${processingPrefix}/thumbnails/${spec.size}.jpg`,
          cacheControl: 'public, max-age=31536000, immutable',
        })

        thumbnails.push({
          size: spec.size,
          width: spec.width,
          height: undefined,
          storagePath: uploadedThumbnail.objectPath,
          cdnUrl: uploadedThumbnail.cdnUrl ?? undefined,
          timestampSeconds: Math.round(thumbnailTimestamp),
        })
      }

      const videoVersions: ProcessingCallbackVideoVersionDto[] =
        uploadedRenditions.map((item) => ({
          resolution: `${item.spec.height}p`,
          bitrate: item.spec.videoBitrateKbps,
          codec: 'h264',
          storagePath: item.playlistObjectPath,
          cdnUrl: item.playlistCdnUrl ?? undefined,
          playlistUrl: item.playlistCdnUrl ?? undefined,
          processingStatus: 'completed',
        }))

      return {
        durationSeconds: probe.durationSeconds,
        videoVersions,
        thumbnails,
        result: {
          pipeline: 'ffmpeg-hls-fmp4',
          masterPlaylistStoragePath: masterUpload.objectPath,
          masterPlaylistUrl: masterUpload.cdnUrl,
          renditions: uploadedRenditions.map((item) => ({
            resolution: `${item.spec.height}p`,
            width: item.spec.width,
            height: item.spec.height,
            bitrate: item.spec.videoBitrateKbps,
            playlistStoragePath: item.playlistObjectPath,
            playlistUrl: item.playlistCdnUrl,
          })),
          thumbnailCount: thumbnails.length,
        },
      }
    } finally {
      await rm(workdir, { recursive: true, force: true })
    }
  }

  private async downloadSourceVideo(input: {
    bucket: string | null
    objectPath: string
    destinationPath: string
  }): Promise<void> {
    const target = await this.contentStorage.createDownloadTarget({
      bucket: input.bucket ?? undefined,
      objectPath: input.objectPath,
      expiresInSeconds: 3600,
    })

    const response = await fetch(target.downloadUrl)

    if (!response.ok) {
      throw new Error(`Failed to download source video: ${response.status}`)
    }

    const content = new Uint8Array(await response.arrayBuffer())
    await writeFile(input.destinationPath, content)
  }

  private async probeVideo(
    ffprobePath: string,
    sourcePath: string,
  ): Promise<VideoProbeInfo> {
    const { stdout } = await execFileAsync(ffprobePath, [
      '-v',
      'error',
      '-print_format',
      'json',
      '-show_streams',
      '-show_format',
      sourcePath,
    ])

    const parsed = JSON.parse(stdout) as {
      streams?: Array<{
        codec_type?: string
        width?: number
        height?: number
        duration?: string
      }>
      format?: {
        duration?: string
      }
    }

    const videoStream = parsed.streams?.find(
      (stream) => stream.codec_type === 'video',
    )

    if (!videoStream?.width || !videoStream?.height) {
      throw new Error('Unable to read source video dimensions with ffprobe')
    }

    const durationSeconds = this.parseDurationSeconds(
      parsed.format?.duration ?? videoStream.duration,
    )

    return {
      width: videoStream.width,
      height: videoStream.height,
      durationSeconds,
    }
  }

  private buildRenditionLadder(probe: VideoProbeInfo): RenditionSpec[] {
    const presets: Array<{ height: number; videoBitrateKbps: number }> = [
      { height: 1080, videoBitrateKbps: 5000 },
      { height: 720, videoBitrateKbps: 2800 },
      { height: 480, videoBitrateKbps: 1400 },
      { height: 360, videoBitrateKbps: 800 },
    ]

    const selected = presets
      .filter((preset) => preset.height <= probe.height)
      .slice(0, 4)

    if (!selected.length) {
      selected.push({
        height: Math.max(240, this.toEven(Math.min(360, probe.height))),
        videoBitrateKbps: 600,
      })
    }

    return selected.map((preset) => {
      const width = this.toEven((probe.width / probe.height) * preset.height)

      return {
        height: preset.height,
        width,
        videoBitrateKbps: preset.videoBitrateKbps,
        audioBitrateKbps: preset.height >= 720 ? 128 : 96,
      }
    })
  }

  private buildMasterPlaylist(
    renditions: Array<{
      spec: RenditionSpec
      playlistObjectPath: string
    }>,
  ): string {
    const lines = ['#EXTM3U', '#EXT-X-VERSION:7', '#EXT-X-INDEPENDENT-SEGMENTS']

    for (const rendition of renditions) {
      const relativePlaylistPath = rendition.playlistObjectPath
        .split('/hls/')
        .at(1)

      if (!relativePlaylistPath) {
        continue
      }

      const bandwidth =
        (rendition.spec.videoBitrateKbps + rendition.spec.audioBitrateKbps) *
        1000

      lines.push(
        `#EXT-X-STREAM-INF:BANDWIDTH=${bandwidth},RESOLUTION=${rendition.spec.width}x${rendition.spec.height},CODECS="avc1.4d001f,mp4a.40.2"`,
      )
      lines.push(relativePlaylistPath)
    }

    return `${lines.join('\n')}\n`
  }

  private async uploadDirectory(input: {
    localDir: string
    objectPrefix: string
  }): Promise<Array<{ objectPath: string; cdnUrl: string | null }>> {
    const files = await this.listFilesRecursively(input.localDir)
    const uploads: Array<{ objectPath: string; cdnUrl: string | null }> = []

    for (const filePath of files) {
      const relativePath = relative(input.localDir, filePath).replaceAll(
        '\\',
        '/',
      )
      const objectPath = `${input.objectPrefix}/${relativePath}`
      const upload = await this.uploadSingleFile({
        localPath: filePath,
        objectPath,
      })

      uploads.push({
        objectPath: upload.objectPath,
        cdnUrl: upload.cdnUrl,
      })
    }

    return uploads
  }

  private async uploadSingleFile(input: {
    localPath: string
    objectPath: string
    cacheControl?: string
  }): Promise<{ objectPath: string; cdnUrl: string | null }> {
    const content = new Uint8Array(await readFile(input.localPath))
    const upload = await this.contentStorage.uploadObject({
      objectPath: input.objectPath,
      body: content,
      contentType: this.resolveContentType(input.localPath),
      cacheControl:
        input.cacheControl ?? this.resolveCacheControl(input.localPath),
    })

    return {
      objectPath: upload.objectPath,
      cdnUrl: upload.cdnUrl,
    }
  }

  private async listFilesRecursively(directoryPath: string): Promise<string[]> {
    const entries = await readdir(directoryPath, { withFileTypes: true })
    const files: string[] = []

    for (const entry of entries) {
      const fullPath = join(directoryPath, entry.name)

      if (entry.isDirectory()) {
        const nested = await this.listFilesRecursively(fullPath)
        files.push(...nested)
        continue
      }

      if (entry.isFile()) {
        files.push(fullPath)
      }
    }

    return files
  }

  private async runFfmpeg(ffmpegPath: string, args: string[]): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(ffmpegPath, args, {
        stdio: ['ignore', 'ignore', 'pipe'],
      })

      let stderr = ''

      child.stderr.on('data', (chunk) => {
        stderr += String(chunk)
      })

      child.on('error', reject)
      child.on('close', (code) => {
        if (code === 0) {
          resolve()
          return
        }

        reject(
          new Error(
            `ffmpeg failed with exit code ${code}: ${stderr.slice(-3000)}`,
          ),
        )
      })
    })
  }

  private parseDurationSeconds(value: string | undefined): number | undefined {
    if (!value) {
      return undefined
    }

    const parsed = Number.parseFloat(value)

    if (!Number.isFinite(parsed) || parsed <= 0) {
      return undefined
    }

    return Math.round(parsed)
  }

  private resolveThumbnailTimestamp(
    durationSeconds: number | undefined,
  ): number {
    if (!durationSeconds || durationSeconds <= 0) {
      return 1
    }

    if (durationSeconds < 10) {
      return Math.max(1, durationSeconds / 2)
    }

    return Math.min(8, Math.max(2, Math.floor(durationSeconds * 0.1)))
  }

  private toEven(value: number): number {
    const rounded = Math.max(2, Math.round(value))
    return rounded % 2 === 0 ? rounded : rounded - 1
  }

  private resolveContentType(filePath: string): string {
    if (filePath.endsWith('.m3u8')) {
      return 'application/vnd.apple.mpegurl'
    }

    if (filePath.endsWith('.m4s')) {
      return 'video/iso.segment'
    }

    if (filePath.endsWith('.mp4')) {
      return 'video/mp4'
    }

    if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg')) {
      return 'image/jpeg'
    }

    return 'application/octet-stream'
  }

  private resolveCacheControl(filePath: string): string {
    if (filePath.endsWith('.m3u8')) {
      return 'public, max-age=60'
    }

    return 'public, max-age=31536000, immutable'
  }
}
