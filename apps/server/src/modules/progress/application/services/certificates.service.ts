import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import {
  CertificateDto,
  EnrollmentDto,
} from '@/modules/progress/contracts/dto/progress.dto'
import {
  CreateCertificateInput,
  ICertificateRepository,
} from '@/modules/progress/domain/repositories/certificate-repository.abstract'
import { IEnrollmentRepository } from '@/modules/progress/domain/repositories/enrollment-repository.abstract'

@Injectable()
export class CertificatesService {
  constructor(
    private readonly certificateRepository: ICertificateRepository,
    private readonly enrollmentRepository: IEnrollmentRepository,
  ) {}

  async issueForEnrollment(enrollment: EnrollmentDto): Promise<CertificateDto> {
    const existing = await this.certificateRepository.findByUserAndCourse(
      enrollment.userId,
      enrollment.courseId,
    )

    if (existing) {
      if (!enrollment.certificateIssued) {
        await this.enrollmentRepository.updateById(enrollment.id, {
          certificateIssued: true,
          certificateIssuedAt: existing.issuedAt ?? new Date(),
          certificateUrl: existing.pdfUrl ?? null,
        })
      }

      return existing
    }

    const payload: CreateCertificateInput = {
      enrollmentId: enrollment.id,
      userId: enrollment.userId,
      courseId: enrollment.courseId,
      certificateNumber: this.generateCertificateNumber(enrollment),
      verificationCode: this.generateVerificationCode(),
      metadata: {
        issuedBy: 'system',
      },
    }

    const certificate = await this.certificateRepository.create(payload)

    await this.enrollmentRepository.updateById(enrollment.id, {
      certificateIssued: true,
      certificateIssuedAt: certificate.issuedAt ?? new Date(),
      certificateUrl: certificate.pdfUrl ?? null,
    })

    return certificate
  }

  async issueForUserCourse(
    userId: string,
    courseId: string,
  ): Promise<CertificateDto> {
    const enrollment = await this.enrollmentRepository.findByUserAndCourse(
      userId,
      courseId,
    )

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found')
    }

    if (enrollment.status !== 'completed') {
      throw new BadRequestException('Course is not completed yet')
    }

    return this.issueForEnrollment(enrollment)
  }

  async getCertificateById(
    certificateId: string,
    userId: string,
  ): Promise<CertificateDto> {
    const certificate = await this.certificateRepository.findById(certificateId)

    if (!certificate) {
      throw new NotFoundException('Certificate not found')
    }

    if (certificate.userId !== userId) {
      throw new ForbiddenException('You cannot access this certificate')
    }

    return certificate
  }

  async verifyCertificate(verificationCode: string): Promise<CertificateDto> {
    const certificate =
      await this.certificateRepository.findByVerificationCode(verificationCode)

    if (!certificate) {
      throw new NotFoundException('Certificate not found')
    }

    return certificate
  }

  private generateCertificateNumber(enrollment: EnrollmentDto): string {
    const course = enrollment.courseId.split('-')[0].toUpperCase()
    const user = enrollment.userId.split('-')[0].toUpperCase()
    return `CERT-${course}-${user}-${Date.now()}`
  }

  private generateVerificationCode(): string {
    return Bun.randomUUIDv7().replaceAll('-', '')
  }
}
