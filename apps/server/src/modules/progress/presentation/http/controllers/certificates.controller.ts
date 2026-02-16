import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common'
import {
  AllowAnonymous,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth'
import { RequirePermission } from '@/modules/auth/presentation/http/decorators/require-permission.decorator'
import { PermissionsGuard } from '@/modules/auth/presentation/http/guards/permissions.guard'
import { CertificatesService } from '@/modules/progress/application/services/certificates.service'

@Controller('api/certificates')
@UseGuards(PermissionsGuard)
export class CertificatesController {
  constructor(private readonly certificatesService: CertificatesService) {}

  @Get(':certificateId')
  @RequirePermission('certificate', 'read', 'params.certificateId')
  async getById(
    @Param('certificateId', ParseUUIDPipe) certificateId: string,
    @Session() session: UserSession,
  ) {
    return this.certificatesService.getCertificateById(
      certificateId,
      session.user.id,
    )
  }

  @Get('verify/:verificationCode')
  @AllowAnonymous()
  async verify(@Param('verificationCode') verificationCode: string) {
    return this.certificatesService.verifyCertificate(verificationCode)
  }
}
