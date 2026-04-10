import { Controller, Headers, HttpCode, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { WebhookService } from './webhook.service';

type RawRequest = Request & { rawBody?: Buffer };

@Controller('billing/webhook')
export class WebhookController {
  constructor(private webhookService: WebhookService) {}

  @Public()
  @Post()
  @HttpCode(200)
  async handleWebhook(
    @Req() req: RawRequest,
    @Headers('x-paystack-signature') signature: string,
  ) {
    this.webhookService.verifySignature(req.rawBody!, signature);

    const payload = JSON.parse(req.rawBody!.toString()) as { event: string; data: unknown };
    await this.webhookService.handleEvent(payload.event, payload.data);

    return { received: true };
  }
}
