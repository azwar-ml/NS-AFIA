import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { PrismaService } from '../../integrations/prisma/prisma.service';

/**
 * Closes the database connections when the API stops.
 * Nest calls this after the HTTP server has closed, so requests that were open have already finished.
 */
@Injectable()
export class DatabaseShutdown implements OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseShutdown.name);
  constructor(private readonly prisma: PrismaService) {}

  async onApplicationShutdown() {
    try {
      await this.prisma.$disconnect();
    } catch {
      // The process is ending anyway: say so and let the other shutdown steps run.
      this.logger.warn('Database did not disconnect cleanly');
    }
  }
}
