import { NextResponse, type NextRequest } from 'next/server';
import { verifySession } from './lib/sessionToken';

export async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;

    if ((pathname === '/admin' || pathname.startsWith('/admin/')) && pathname !== '/admin/login') {
        const token = request.cookies.get('admin_token')?.value;
        const session = await verifySession(token);
        if (session?.role === 'admin') return NextResponse.next();
        const response = NextResponse.redirect(new URL('/admin/login', request.url));
        if (token) response.cookies.delete('admin_token');
        return response;
    }

    if (pathname.startsWith('/api/admin/') || pathname === '/api/seed') {
        if (pathname === '/api/admin/login') return NextResponse.next();
        const session = await verifySession(request.cookies.get('admin_token')?.value);
        if (!session) return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 401 });
        if (session.role !== 'admin') return NextResponse.json({ error: 'Forbidden: Admin role required' }, { status: 403 });
        return NextResponse.next();
    }

    if (pathname.startsWith('/api/teachers/') && pathname.endsWith('/reviews') && request.method === 'POST') {
        const session = await verifySession(request.cookies.get('student_token')?.value);
        if (session?.role !== 'student') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    return NextResponse.next();
}

export const config = {
    matcher: ['/admin/:path*', '/api/admin/:path*', '/api/teachers/:id/reviews', '/api/seed'],
};
