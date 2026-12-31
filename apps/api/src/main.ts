import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe, Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { listenPort } from './config/listen-port';
import { apiSecurityHeaders } from './config/security-headers';
import { trustedProxyHops } from './config/trusted-proxies';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { abortOnError: false });
  const logger = new Logger('Bootstrap');

  // Decides which address in X-Forwarded-For is the visitor, and so whom the rate limits count.
  app.set('trust proxy', trustedProxyHops());

  // On SIGTERM or SIGINT (a redeploy, Ctrl+C) Nest stops taking requests, lets the open ones finish,
  // then runs the shutdown hooks. The database disconnects in one of them (modules/health/database-shutdown.ts).
  app.enableShutdownHooks();

  // Security headers for a JSON API
  app.use(apiSecurityHeaders());

  // CORS - allow frontend
  app.enableCors({
    origin: [process.env.WEB_URL || 'http://localhost:3000'],
    credentials: true,
  });

  app.use((request: import('express').Request, response: import('express').Response, next: import('express').NextFunction) => {
    const unsafe = !['GET','HEAD','OPTIONS'].includes(request.method);
    const cookieRequest = /(?:^|;\s*)nsafia_(?:session|refresh)=/.test(request.headers.cookie ?? '');
    const browserAuth = request.path.startsWith('/auth/') && Boolean(request.headers.origin);
    if (unsafe && (cookieRequest || browserAuth) &&
        request.headers.origin !== (process.env.WEB_URL || 'http://localhost:3000')) {
      response.status(403).json({message:'Invalid request origin'});
      return;
    }
    next();
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // The host's PORT in production, API_PORT on a developer machine.
  const port = listenPort();
  const webOrigin = new URL(process.env.WEB_URL || 'http://localhost:3000');
  const webPort = Number(webOrigin.port || (webOrigin.protocol === 'https:' ? 443 : 80));
  if (process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1', '[::1]'].includes(webOrigin.hostname) && port === webPort) {
    await app.close();
    logger.error('API_PORT matches the local web port. Choose different ports.');
    throw new Error('Development port collision');
  }
  const host = process.env.API_HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
  await app.listen(port, host).catch(async (error: NodeJS.ErrnoException) => {
    await app.close();
    if (error.code === 'EADDRINUSE') logger.error('API port ' + port + ' is occupied. Choose a free port.');
    throw error;
  });
  logger.log(`NS-AFIA API listening on port ${port}`);
}

bootstrap().catch(() => {
  Logger.error('API startup failed. Check environment settings, PostgreSQL connectivity and port ownership.', 'Bootstrap');
  process.exitCode = 1;
});
