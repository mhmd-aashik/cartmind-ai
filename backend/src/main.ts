import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

const corsOrigins = (
  process.env.CORS_ORIGIN ?? 'http://localhost:3000,http://127.0.0.1:3000'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: corsOrigins, credentials: true });
  await app.listen(process.env.PORT ?? 4000);
}
await bootstrap();
