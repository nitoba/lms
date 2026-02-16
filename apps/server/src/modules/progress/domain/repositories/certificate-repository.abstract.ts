import { CertificateDto } from '@/modules/progress/contracts/dto/progress.dto'

export type CreateCertificateInput = {
  enrollmentId: string
  userId: string
  courseId: string
  certificateNumber: string
  verificationCode: string
  pdfUrl?: string
  metadata?: Record<string, unknown>
}

export abstract class ICertificateRepository {
  abstract create(input: CreateCertificateInput): Promise<CertificateDto>
  abstract findById(certificateId: string): Promise<CertificateDto | null>
  abstract findByVerificationCode(
    verificationCode: string,
  ): Promise<CertificateDto | null>
  abstract findByUserAndCourse(
    userId: string,
    courseId: string,
  ): Promise<CertificateDto | null>
}
