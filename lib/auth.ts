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
        console.error('Invalid hash format in database');
        return { valid: false, needsUpgrade: false };
    }

    const [salt, hash] = storedHash.split(':');
    console.log(`Verifying password. Hash length: ${hash?.length}, Salt length: ${salt?.length}`);

    // 1. Try with new iteration count (600,000)
    const isValidNew = await new Promise<boolean>((resolve) => {
        crypto.pbkdf2(password, salt, 600000, 64, 'sha512', (err, derivedKey) => {
            if (err) {
                console.error('PBKDF2 Error (600k):', err);
                resolve(false);
            }
            const result = derivedKey.toString('hex') === hash;
            resolve(result);
        });
    });

    if (isValidNew) {
        console.log('Password verified with 600k iterations');
        return { valid: true, needsUpgrade: false };
    }

    // 2. Fallback to legacy iteration count (1,000)
    const isValidLegacy = await new Promise<boolean>((resolve) => {
        crypto.pbkdf2(password, salt, 1000, 64, 'sha512', (err, derivedKey) => {
            if (err) {
                console.error('PBKDF2 Error (1k):', err);
                resolve(false);
            }
            const result = derivedKey.toString('hex') === hash;
            resolve(result);
        });
    });

    if (isValidLegacy) {
        console.log('Password verified with 1k iterations (migration needed)');
        return { valid: true, needsUpgrade: true };
    }

    console.warn('Password verification failed for both 600k and 1k iterations');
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
