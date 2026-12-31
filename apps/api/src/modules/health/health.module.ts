import { Module } from '@nestjs/common';
import { HealthService } from './health.service';
import { HealthController } from './health.controller';
import { DatabaseShutdown } from './database-shutdown';
import { PrismaModule } from '../../integrations/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [HealthService, DatabaseShutdown],
  controllers: [HealthController],
})
export class HealthModule {}
