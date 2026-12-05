/**
 * Free crelavo.com member signup. Keep FALSE.
 * Pro / 24h Whop preview is a separate second step (card required there).
 */
export const SIGNUP_DISABLED = true;
// Business creative packages are purchased after account verification. No Studio access or credits are granted by registration.
export function isBusinessSignupPath(path?:string|null){return typeof path==="string"&&path.split(/[?#]/)[0]==="/dashboard/business";}

export const SESSION_COOKIE = "crelavo_session";
export const SESSION_DAYS = 30;

export const AUTH_GOOGLE_START = "/api/auth/google";
export const AUTH_GOOGLE_STATUS = "/api/auth/google/status";
export const AUTH_MAGIC_LINK = "/api/auth/magic-link";
export const AUTH_SESSION = "/api/auth/session";
export const AUTH_SIGNOUT = "/api/auth/signout";
export const AUTH_VERIFY = "/api/auth/verify";

export const JOIN_PATH = "/join";
export const AFTER_SIGNIN_PATH = "/dashboard";
export const PRO_PATH = "/pricing";

export const CONVERSION_EVENT = "crelavo_user_created";
