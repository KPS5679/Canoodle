// Supabase Edge Function: revoke-apple-token
//
// Apple requires apps that offer Sign in with Apple to revoke the user's
// Apple tokens when they delete their account (App Store Review Guideline
// 5.1.1(v)). Supabase's signInWithIdToken never gives us an Apple refresh
// token, so the app gets a fresh authorization code from the Apple sign-in
// sheet right before deleting, and this function:
//   1. exchanges that code for a refresh token at appleid.apple.com/auth/token
//   2. revokes the refresh token at appleid.apple.com/auth/revoke
// The app then calls delete_own_account() as before.
//
// Required secrets (Supabase dashboard -> Edge Functions -> Secrets, or
// `supabase secrets set`):
//   APPLE_TEAM_ID      10-character Team ID from developer.apple.com
//   APPLE_KEY_ID       Key ID of a "Sign in with Apple" key
//   APPLE_PRIVATE_KEY  full contents of that key's .p8 file
//   APPLE_CLIENT_ID    the app's bundle identifier (app.shagg)
//
// JWT verification stays on (the default), so only signed-in users can call it.

import { importPKCS8, SignJWT } from 'npm:jose@5';

const APPLE_AUDIENCE = 'https://appleid.apple.com';

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing secret ${name}`);
  return value;
}

// Apple's client_secret is a short-lived ES256 JWT signed with the .p8 key.
async function createClientSecret(): Promise<string> {
  const teamId = requireEnv('APPLE_TEAM_ID');
  const keyId = requireEnv('APPLE_KEY_ID');
  const clientId = requireEnv('APPLE_CLIENT_ID');
  // Secrets pasted through a dashboard sometimes keep literal "\n"s.
  const privateKey = await importPKCS8(requireEnv('APPLE_PRIVATE_KEY').replace(/\\n/g, '\n'), 'ES256');

  return await new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: keyId })
    .setIssuer(teamId)
    .setSubject(clientId)
    .setAudience(APPLE_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(privateKey);
}

async function postForm(path: string, body: Record<string, string>): Promise<Response> {
  return await fetch(`${APPLE_AUDIENCE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
  });
}

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  let authorizationCode: unknown;
  try {
    ({ authorizationCode } = await req.json());
  } catch {
    return json(400, { error: 'Body must be JSON' });
  }
  if (typeof authorizationCode !== 'string' || !authorizationCode) {
    return json(400, { error: 'authorizationCode is required' });
  }

  try {
    const clientId = requireEnv('APPLE_CLIENT_ID');
    const clientSecret = await createClientSecret();

    const tokenRes = await postForm('/auth/token', {
      client_id: clientId,
      client_secret: clientSecret,
      code: authorizationCode,
      grant_type: 'authorization_code',
    });
    const tokenBody = await tokenRes.json();
    if (!tokenRes.ok || typeof tokenBody.refresh_token !== 'string') {
      console.error('Apple token exchange failed:', tokenRes.status, tokenBody);
      return json(502, { error: 'Apple token exchange failed' });
    }

    const revokeRes = await postForm('/auth/revoke', {
      client_id: clientId,
      client_secret: clientSecret,
      token: tokenBody.refresh_token,
      token_type_hint: 'refresh_token',
    });
    if (!revokeRes.ok) {
      console.error('Apple token revoke failed:', revokeRes.status, await revokeRes.text());
      return json(502, { error: 'Apple token revoke failed' });
    }

    return json(200, { revoked: true });
  } catch (err) {
    console.error('revoke-apple-token error:', err);
    return json(500, { error: 'Internal error' });
  }
});
