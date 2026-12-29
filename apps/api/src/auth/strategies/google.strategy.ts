import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor() {
    super({
      // Kalit berilmasa ham server ishga tushsin, faqat shu kirish usuli ishlamaydi
      clientID: process.env.GOOGLE_CLIENT_ID || 'sozlanmagan',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || 'sozlanmagan',
      callbackURL: process.env.GOOGLE_CALLBACK_URL!,
      scope: ['email', 'profile'],
    });
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ) {
    const user = {
      googleId: profile.id,
      name: profile.displayName,
      email: profile.emails?.[0]?.value,
      avatar: profile.photos?.[0]?.value,
    };
    done(null, user);
  }
}