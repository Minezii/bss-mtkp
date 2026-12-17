import { signSession, verifySession } from './sessionToken';
import { cookies } from 'next/headers';
import crypto from 'crypto';

/**
 * Hash a password using PBKDF2
 */
export async function hashPassword(password: string): Promise<string> {
    return new Promise((resolve, reject) => {
        const salt = crypto.randomBytes(16).toString('hex');
        // Increased iterations to 600,000 (OWASP recommended)
        crypto.pbkdf2(password, salt, 600000, 64, 'sha512', (err, derivedKey) => {
            if (err) reject(err);
            resolve(`${salt}:${derivedKey.toString('hex')}`);
        });
    });
}

/**
 * Compare a password with a hash.
 * Returns migration status to allow automatic upgrade to stronger hashing.
 */
export async function comparePassword(password: string, storedHash: string): Promise<{ valid: boolean; needsUpgrade: boolean }> {
    if (!storedHash || !storedHash.includes(':')) {
        console.error('Unable to verify sign-in credentials.');
        return { valid: false, needsUpgrade: false };
    }

    const [salt, hash] = storedHash.split(':');

    // 1. Try with new iteration count (600,000)
    const isValidNew = await new Promise<boolean>((resolve) => {
        crypto.pbkdf2(password, salt, 600000, 64, 'sha512', (err, derivedKey) => {
            if (err) {
                console.error('Unable to verify sign-in credentials.');
                resolve(false);
            }
            const result = derivedKey.toString('hex') === hash;
            resolve(result);
        });
    });

    if (isValidNew) {
        return { valid: true, needsUpgrade: false };
    }

    // 2. Fallback to legacy iteration count (1,000)
    const isValidLegacy = await new Promise<boolean>((resolve) => {
        crypto.pbkdf2(password, salt, 1000, 64, 'sha512', (err, derivedKey) => {
            if (err) {
                console.error('Unable to verify sign-in credentials.');
                resolve(false);
            }
            const result = derivedKey.toString('hex') === hash;
            resolve(result);
        });
    });

    if (isValidLegacy) {
        return { valid: true, needsUpgrade: true };
    }

    return { valid: false, needsUpgrade: false };
}



export const signToken = signSession;
export const verifyToken = verifySession;

/**
 * Get current user from cookies
 */
export async function getCurrentUser() {
    const cookieStore = await cookies();
    const token = cookieStore.get('student_token')?.value;
    if (!token) return null;
    const session = await verifyToken(token);
    return session?.role === 'student' ? session : null;
}
