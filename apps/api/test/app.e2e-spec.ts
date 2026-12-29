import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { EmailService } from './../src/email/email.service';
import { PrismaService } from './../src/prisma/prisma.service';

// Baza kerak: DATABASE_URL sinov bazasini ko'rsatsin, chunki test unga yozadi
describe('DevFolio API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const codes = new Map<string, string>();
  const id = Date.now().toString(36);
  const user = {
    email: `sinov-${id}@example.com`,
    username: `sinov-${id}`,
    password: 'Sinov12345',
    name: 'Sinov',
  };
  let access = '';
  let refresh = '';

  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'e2e-access';
    process.env.JWT_REFRESH_SECRET ??= 'e2e-refresh';
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailService)
      .useValue({
        sendOtp: (email: string, code: string) => {
          codes.set(email, code);
          return Promise.resolve();
        },
      })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: user.email } });
    await app.close();
  });

  it("ro'yxatdan o'tadi, kod tasdiqlanmaguncha kira olmaydi", async () => {
    await http().post('/api/auth/register').send(user).expect(201);
    expect(codes.get(user.email)).toMatch(/^\d{6}$/);
    await http()
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(401);
  });

  it('kod bilan tasdiqlaydi va kiradi', async () => {
    await http()
      .post('/api/auth/verify-email')
      .send({ email: user.email, code: codes.get(user.email) })
      .expect((r) => expect(r.status).toBeLessThan(300));
    const res = await http()
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect((r) => expect(r.status).toBeLessThan(300));
    const tokens = res.body as { accessToken: string; refreshToken: string };
    access = tokens.accessToken;
    refresh = tokens.refreshToken;
    expect(access).toBeTruthy();
  });

  it("noto'g'ri parolni rad etadi", () =>
    http()
      .post('/api/auth/login')
      .send({ email: user.email, password: 'Boshqa12345' })
      .expect(401));

  it("access token refresh o'rnida o'tmaydi", async () => {
    await http()
      .post('/api/auth/refresh')
      .send({ refreshToken: access })
      .expect(401);
    await http()
      .post('/api/auth/refresh')
      .send({ refreshToken: refresh })
      .expect((r) => expect(r.status).toBeLessThan(300));
  });

  it("loyiha qo'shadi va u ochiq profilda ko'rinadi", async () => {
    const project = { title: 'Sinov loyihasi', description: 'e2e', techs: [] };
    await http().post('/api/projects').send(project).expect(401);
    await http()
      .post('/api/projects')
      .auth(access, { type: 'bearer' })
      .send(project)
      .expect(201);
    const res = await http().get(`/api/users/${user.username}`).expect(200);
    const profile = res.body as { projects: { title: string }[] };
    expect(profile.projects.map((p) => p.title)).toEqual(['Sinov loyihasi']);
    expect(profile).not.toHaveProperty('password');
  });
});
