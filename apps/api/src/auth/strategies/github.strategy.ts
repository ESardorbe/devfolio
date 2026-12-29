import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-github2';

@Injectable()
export class GithubStrategy extends PassportStrategy(Strategy, 'github') {
  constructor() {
    super({
      // Kalit berilmasa ham server ishga tushsin, faqat shu kirish usuli ishlamaydi
      clientID: process.env.GITHUB_CLIENT_ID || 'sozlanmagan',
      clientSecret: process.env.GITHUB_CLIENT_SECRET || 'sozlanmagan',
      callbackURL: process.env.GITHUB_CALLBACK_URL!,
      scope: ['user:email'],
    });
  }

  async validate(accessToken: string, _refreshToken: string, profile: any) {
    return {
      githubId: String(profile.id),
      username: profile.username,
      name: profile.displayName,
      email: profile.emails?.[0]?.value,
      avatar: profile.photos?.[0]?.value,
      accessToken,
    };
  }
}