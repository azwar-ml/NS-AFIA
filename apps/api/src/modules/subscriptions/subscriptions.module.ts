import { Module } from '@nestjs/common';
import { EntitlementsController } from './entitlements.controller';
import { FeatureGuard } from './feature.guard';

@Module({
  controllers: [EntitlementsController],
  providers: [FeatureGuard],
  exports: [FeatureGuard],
})
export class SubscriptionsModule {}
