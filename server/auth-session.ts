/**
 * Session cookie helpers for the access portal.
 *
 * The platform already issues HS256 JWTs (`signAccessToken`). The access page
 * additionally sets the token as an httpOnly cookie so a normal browser
 * navigation / refresh keeps the session without any JS-readable token.
 */
import type { Request, Response } from "express";
import { signAccessToken, type AuthUser } from "./auth.js";
import { isProduction } from "./env.js";
import { OAUTH_STATE_COOKIE, parseCookies, SESSION_COOKIE } from "./cookies.js";

export { OAUTH_STATE_COOKIE, SESSION_COOKIE, parseCookies };

const SESSION_TTL_SECONDS = 60 * 60 * 12;

export function readSessionToken(req: Request): string | undefined {
  return parseCookies(req)[SESSION_COOKIE];
}

export function issueSessionCookie(res: Response, user: AuthUser): string {
  const token = signAccessToken(user, SESSION_TTL_SECONDS);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    maxAge: SESSION_TTL_SECONDS * 1000,
    path: "/",
  });
  return token;
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
  });
}

export function setShortLivedCookie(res: Response, name: string, value: string, maxAgeSeconds: number): void {
  res.cookie(name, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    maxAge: maxAgeSeconds * 1000,
    path: "/",
  });
}

export function clearCookie(res: Response, name: string): void {
  res.clearCookie(name, { httpOnly: true, sameSite: "lax", secure: isProduction(), path: "/" });
}
