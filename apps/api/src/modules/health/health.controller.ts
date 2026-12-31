import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import { HealthService } from './health.service';
import { Public, SignedIn } from '../auth/access-label.guard';

@Controller('health')
export class HealthController {
  constructor(private healthService: HealthService) {}

  @Get()
  @Public()
  getHealth() {
    return this.healthService.getSystemHealth();
  }

  /** Is the process running? Never touches the database, so a database fault does not make the host restart the API. */
  @Get('live')
  @Public()
  live(@Res({ passthrough: true }) response: Response) {
    response.setHeader('Cache-Control', 'no-store');
    return { status: 'LIVE' };
  }

  /** Can the API serve requests now? 200 when the database answers, 503 when it does not. */
  @Get('ready')
  @Public()
  async ready(@Res({ passthrough: true }) response: Response) {
    response.setHeader('Cache-Control', 'no-store');
    const readiness = await this.healthService.getReadiness();
    if (readiness.status !== 'READY') response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return readiness;
  }

  @Get('gemini-ping')
  @SignedIn()
  async pingGemini() {
    return this.healthService.pingGemini();
  }
}
