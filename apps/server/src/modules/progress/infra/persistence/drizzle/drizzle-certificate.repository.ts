import { Inject, Injectable } from '@nestjs/common'
import { and, eq } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { CertificateDto } from '@/modules/progress/contracts/dto/progress.dto'
import {
  CreateCertificateInput,
  ICertificateRepository,
} from '@/modules/progress/domain/repositories/certificate-repository.abstract'
import { certificates } from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'

@Injectable()
export class DrizzleCertificateRepository implements ICertificateRepository {
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

  async create(input: CreateCertificateInput): Promise<CertificateDto> {
    const [created] = await this.db
      .insert(certificates)
      .values({
        enrollmentId: input.enrollmentId,
        userId: input.userId,
        courseId: input.courseId,
        certificateNumber: input.certificateNumber,
        verificationCode: input.verificationCode,
        pdfUrl: input.pdfUrl,
        metadata: input.metadata ?? {},
      })
      .returning()

    return this.toCertificateDto(created)
  }

  async findById(certificateId: string): Promise<CertificateDto | null> {
    const [certificate] = await this.db
      .select()
      .from(certificates)
      .where(eq(certificates.id, certificateId))
      .limit(1)

    if (!certificate) {
      return null
    }

    return this.toCertificateDto(certificate)
  }

  async findByVerificationCode(
    verificationCode: string,
  ): Promise<CertificateDto | null> {
    const [certificate] = await this.db
      .select()
      .from(certificates)
      .where(eq(certificates.verificationCode, verificationCode))
      .limit(1)

    if (!certificate) {
      return null
    }

    return this.toCertificateDto(certificate)
  }

  async findByUserAndCourse(
    userId: string,
    courseId: string,
  ): Promise<CertificateDto | null> {
    const [certificate] = await this.db
      .select()
      .from(certificates)
      .where(
        and(
          eq(certificates.userId, userId),
          eq(certificates.courseId, courseId),
        ),
      )
      .limit(1)

    if (!certificate) {
      return null
    }

    return this.toCertificateDto(certificate)
  }

  private toCertificateDto(
    row: typeof certificates.$inferSelect,
  ): CertificateDto {
    return {
      id: row.id,
      enrollmentId: row.enrollmentId ?? null,
      userId: row.userId,
      courseId: row.courseId,
      certificateNumber: row.certificateNumber,
      issuedAt: row.issuedAt ?? null,
      pdfUrl: row.pdfUrl ?? null,
      verificationCode: row.verificationCode ?? null,
      metadata: this.toRecord(row.metadata),
    }
  }

  private toRecord(value: unknown): Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return {}
    }

    return value as Record<string, unknown>
  }
}
