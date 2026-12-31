import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './integrations/prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { StocksModule } from './modules/market/stocks.module';
import { HealthModule } from './modules/health/health.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { WatchlistModule } from './modules/watchlist/watchlist.module';
import { NotesModule } from './modules/notes/notes.module';
import { AdminModule } from './modules/admin/admin.module';
import { CacheModule } from './integrations/cache/cache.module';
import { AccessLabelGuard } from './modules/auth/access-label.guard';

@Module({
  imports: [
    // Load environment variables
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
      ignoreEnvFile: process.env.NS_AFIA_IGNORE_ENV_FILES === 'true',
    }),

    // Redis cache (global)
    CacheModule,

    // Rate limiting: per visitor, per route. Stricter routes set their own with @Throttle.
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),

    // Task scheduling for data fetches
    ScheduleModule.forRoot(),

    // Core modules
    PrismaModule,
    AuthModule,
    StocksModule,
    HealthModule,
    SubscriptionsModule,
    WatchlistModule,
    NotesModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }, { provide: APP_GUARD, useClass: AccessLabelGuard }],
})
export class AppModule {}
