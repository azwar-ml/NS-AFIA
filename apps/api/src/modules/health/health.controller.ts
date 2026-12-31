import { Controller, Get, HttpStatus, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { HealthService } from './health.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('health')
export class HealthController {
  constructor(private healthService: HealthService) {}

  @Get()
  getHealth() {
    return this.healthService.getSystemHealth();
  }

  /** Is the process running? Never touches the database, so a database fault does not make the host restart the API. */
  @Get('live')
  live(@Res({ passthrough: true }) response: Response) {
    response.setHeader('Cache-Control', 'no-store');
    return { status: 'LIVE' };
  }

  /** Can the API serve requests now? 200 when the database answers, 503 when it does not. */
  @Get('ready')
  async ready(@Res({ passthrough: true }) response: Response) {
    response.setHeader('Cache-Control', 'no-store');
    const readiness = await this.healthService.getReadiness();
    if (readiness.status !== 'READY') response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return readiness;
  }

  @Get('gemini-ping')
  @UseGuards(JwtAuthGuard)
  async pingGemini() {
    return this.healthService.pingGemini();
  }
}
