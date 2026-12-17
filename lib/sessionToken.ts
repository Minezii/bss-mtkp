import { SignJWT, jwtVerify, type JWTPayload } from 'jose';

export type StudentSession = { role: 'student'; id: number; username: string; displayName: string };
export type AdminSession = { role: 'admin' };
export type Session = StudentSession | AdminSession;

function configuredKey(): Uint8Array | null {
    const value = process.env.JWT_SECRET;
    if (!value || value.trim() !== value) return null;
    const bytes = new TextEncoder().encode(value);
    return bytes.length >= 32 ? bytes : null;
}

export function sessionKeyConfigured(): boolean {
    return configuredKey() !== null;
}

export async function signSession(payload: Session): Promise<string> {
    const key = configuredKey();
    if (!key) throw new Error('Session authentication is not configured');
    return new SignJWT({ ...payload })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime(payload.role === 'admin' ? '24h' : '30d')
        .sign(key);
}

function asSession(claims: JWTPayload): Session | null {
    if (claims.role === 'admin') return { role: 'admin' };
    if (claims.role !== 'student' || typeof claims.id !== 'number' ||
        !Number.isSafeInteger(claims.id) || claims.id <= 0 ||
        typeof claims.username !== 'string' || typeof claims.displayName !== 'string') return null;
    return { role: 'student', id: claims.id, username: claims.username, displayName: claims.displayName };
}

export async function verifySession(token: string | undefined): Promise<Session | null> {
    const key = configuredKey();
    if (!token || !key) return null;
    try {
        const { payload } = await jwtVerify(token, key, {
            algorithms: ['HS256'],
            requiredClaims: ['iat', 'exp'],
        });
        return asSession(payload);
    } catch {
        return null;
    }
}
