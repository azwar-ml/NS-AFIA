import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../integrations/prisma/prisma.service';

/** A database that does not answer in this time counts as down, so a readiness check never hangs. */
const DATABASE_CHECK_TIMEOUT_MS = 3000;

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);
  constructor(private readonly prisma: PrismaService) {}

  async getSystemHealth() {
    const database = (await this.databaseAnswers()) ? 'CONNECTED' : 'DISCONNECTED';
    return {
      status: database === 'CONNECTED' ? 'HEALTHY' : 'UNHEALTHY',
      timestamp: new Date(),
      database,
      gemini: await this.pingGemini(),
      services: { dataEngine: 'LIVE_FEED_UNAVAILABLE', intelligence: 'PROVIDER_NOT_CHECKED', shariah: 'LOADED' },
    };
  }

  /** For the host's readiness check. Says only whether the database answered: no error text, address or version. */
  async getReadiness(): Promise<{ status: 'READY' | 'NOT_READY'; database: 'CONNECTED' | 'DISCONNECTED' }> {
    return (await this.databaseAnswers())
      ? { status: 'READY', database: 'CONNECTED' }
      : { status: 'NOT_READY', database: 'DISCONNECTED' };
  }

  async pingGemini() {
    return {
      status: process.env.GEMINI_API_KEY ? 'NOT_CHECKED' : 'OFFLINE',
      message: process.env.GEMINI_API_KEY ? 'Configured; provider availability not checked' : 'Gemini is not configured',
    };
  }

  /** One cheap query. The reason for a failure stays out of the answer and out of the log. */
  private async databaseAnswers(): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        this.prisma.$queryRaw`SELECT 1`,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Database check timed out')), DATABASE_CHECK_TIMEOUT_MS);
        }),
      ]);
      return true;
    } catch {
      this.logger.warn('Database readiness check failed');
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
}
