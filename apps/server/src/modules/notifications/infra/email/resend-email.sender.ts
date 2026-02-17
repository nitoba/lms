import { Injectable, Logger } from '@nestjs/common'
import {
  IEmailSender,
  SendEmailInput,
} from '@/modules/notifications/domain/services/email-sender.abstract'
import { EnvService } from '@/shared/env/env.service'

@Injectable()
export class ResendEmailSender implements IEmailSender {
  private readonly logger = new Logger(ResendEmailSender.name)

  constructor(private readonly envService: EnvService) {}

  async send(input: SendEmailInput): Promise<void> {
    const provider = this.resolveProvider()

    if (provider === 'resend') {
      await this.sendWithResend(input)
      return
    }

    this.logger.log(
      `Email (console) to=${input.to} subject="${input.subject}" text="${input.text ?? ''}"`,
    )
  }

  private resolveProvider(): 'console' | 'resend' {
    const provider = this.envService.get('EMAIL_PROVIDER')

    if (provider === 'resend') {
      return 'resend'
    }

    if (provider === 'console') {
      return 'console'
    }

    return this.envService.get('RESEND_API_KEY') ? 'resend' : 'console'
  }

  private async sendWithResend(input: SendEmailInput): Promise<void> {
    const apiKey = this.envService.get('RESEND_API_KEY')
    const from = this.envService.get('EMAIL_FROM')
    const replyTo = this.envService.get('EMAIL_REPLY_TO')

    if (!apiKey || !from) {
      throw new Error(
        'RESEND_API_KEY and EMAIL_FROM are required when EMAIL_PROVIDER=resend',
      )
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        reply_to: replyTo,
      }),
    })

    if (!response.ok) {
      const content = await response.text()
      throw new Error(`Resend error (${response.status}): ${content}`)
    }
  }
}
