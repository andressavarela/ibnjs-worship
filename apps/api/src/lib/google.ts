import { OAuth2Client, type TokenPayload } from 'google-auth-library';

const googleClient = new OAuth2Client();

type VerifiedGooglePayload = TokenPayload & { sub: string; email: string };

export async function verifyGoogleCredential(credential: string): Promise<VerifiedGooglePayload> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw Object.assign(new Error('Login Google não está configurado no backend.'), { statusCode: 503 });
  }

  let payload: TokenPayload | undefined;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: clientId });
    payload = ticket.getPayload();
  } catch {
    throw Object.assign(new Error('Credencial Google inválida ou expirada. Entre novamente.'), { statusCode: 401 });
  }

  if (!payload?.sub || !payload.email || payload.email_verified !== true) {
    throw Object.assign(new Error('A conta Google precisa ter um e-mail verificado.'), { statusCode: 401 });
  }
  return payload as VerifiedGooglePayload;
}