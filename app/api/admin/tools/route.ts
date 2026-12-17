import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { parseToolInput } from '@/lib/adminTool';
import { verifySession } from '@/lib/sessionToken';
import { PublicationInputError, readPublicationJson } from '@/lib/summaryPublication';
import prisma from '@/lib/prisma';

export async function DELETE(request: Request) {
    try {
        const { id } = await request.json();

        if (!id) {
            return NextResponse.json({ error: 'Missing id' }, { status: 400 });
        }

        await prisma.tool.delete({
            where: { id: parseInt(id) }
        });

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Delete tool error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

export async function GET() {
    try {
        const tools = await prisma.tool.findMany({
            orderBy: { createdAt: 'desc' }
        });
        return NextResponse.json(tools);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(request: Request) {
    const session = await verifySession((await cookies()).get('admin_token')?.value);
    if (!session) return NextResponse.json({ error: 'Требуется вход в админку' }, { status: 401 });
    if (session.role !== 'admin') return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 });

    try {
        const input = parseToolInput(await readPublicationJson(request, 16_384));
        if (!input.ok) return NextResponse.json({ error: 'Проверь данные инструмента', field: input.field }, { status: 400 });

        const tool = await prisma.tool.create({ data: input.tool });
        return NextResponse.json(tool, { status: 201 });
    } catch (error) {
        if (error instanceof PublicationInputError) {
            return NextResponse.json({ error: 'Проверь данные инструмента' }, { status: error.status });
        }
        console.error('Create admin tool failed:', error);
        return NextResponse.json({ error: 'Не удалось добавить инструмент' }, { status: 500 });
    }
}
