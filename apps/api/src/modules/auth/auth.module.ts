import { AccountFlows } from './account-flows.service';
import { AccountController } from './account.controller';
import { AdminAccountsService } from './admin-accounts.service';
import { MailService } from './mail.service';
import { GoogleController } from './google.controller';
import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';
import { RolesGuard } from './roles.guard';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';
import { AuthController } from './auth.controller';
import { PrismaModule } from '../../integrations/prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        // Every token is signed with its own short lifetime. This is only the upper limit if one is forgotten.
        signOptions: { expiresIn: '15m' },
      }),
    }),
  ],
  controllers: [AuthController, AccountController, GoogleController],
  providers: [AuthService, SessionService, AccountFlows, AdminAccountsService, MailService, JwtStrategy, RolesGuard],
  exports: [AuthService, AdminAccountsService, JwtStrategy, RolesGuard],
})
export class AuthModule {}
