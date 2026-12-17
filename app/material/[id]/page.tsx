'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { ArrowRight, Download, FileText } from 'lucide-react';
import { ReaderArticle, ReaderFrame, ReaderLoading, ReaderText } from '@/components/Reader';
import { parseAttachedFilename, isHttpUrl } from '@/lib/materialLink';

type Material = {
    title: string;
    category: string;
    subject: string;
    course: number;
    createdAt: string;
    fileUrl?: string | null;
    content?: string | null;
};

export default function MaterialPage() {
    const { id } = useParams<{ id: string }>();
    const [material, setMaterial] = useState<Material | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!id) return;
        const controller = new AbortController();
        const { signal } = controller;

        async function fetchMaterial() {
            setLoading(true);
            try {
                const res = await fetch(`/api/materials/${id}`, { signal });
                const data = res.ok ? await res.json() : null;
                if (!signal.aborted) setMaterial(data);
            } catch {
                if (!signal.aborted) setMaterial(null);
            } finally {
                if (!signal.aborted) setLoading(false);
            }
        }

        void fetchMaterial();
        return () => controller.abort();
    }, [id]);

    const parseMarkdownToBlocks = (md: string) => {
        const lines = md.split('\n');
        const blocks: unknown[] = [];
        let currentList: string[] = [];

        const flushList = () => {
            if (currentList.length > 0) {
                blocks.push({
                    type: 'list',
                    data: { style: 'unordered', items: [...currentList] }
                });
                currentList = [];
            }
        };

        lines.forEach(line => {
            const trimmed = line.trim();
            if (trimmed.startsWith('# ')) {
                flushList();
                blocks.push({ type: 'header', data: { level: 1, text: trimmed.replace('# ', '') } });
            } else if (trimmed.startsWith('## ')) {
                flushList();
                blocks.push({ type: 'header', data: { level: 2, text: trimmed.replace('## ', '') } });
            } else if (trimmed.startsWith('- ')) {
                currentList.push(trimmed.replace('- ', ''));
            } else if (trimmed === '') {
                flushList();
            } else {
                flushList();
                blocks.push({ type: 'paragraph', data: { text: trimmed } });
            }
        });

        flushList();
        return { blocks };
    };

    if (loading) return (
        <ReaderFrame backLabel="Назад к каталогу" canShare={false}>
            <ReaderLoading>Загружаем материал…</ReaderLoading>
        </ReaderFrame>
    );

    if (!material) return (
        <ReaderFrame backLabel="Вернуться назад" canShare={false}>
            <div className="border-t border-border pt-7">
                <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">Материал не найден</h1>
                <Link href="/" className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline">
                    Перейти в каталог <ArrowRight size={17} aria-hidden />
                </Link>
            </div>
        </ReaderFrame>
    );

    const attachedName = parseAttachedFilename(material.fileUrl);
    const hasDownloadableFile = isHttpUrl(material.fileUrl);
    const downloadFilename = attachedName || material.fileUrl?.split('/').pop()?.split('?')[0] || 'file';
    const subject = material.subject?.trim();

    return (
        <ReaderFrame backLabel="Назад к каталогу" canShare>
            <ReaderArticle
                title={material.title}
                category={material.category || 'Конспект'}
                date={material.createdAt}
                details={
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5 lg:block">
                        {subject && (
                            <>
                                <h2 className="sr-only text-muted-foreground lg:not-sr-only">Предмет</h2>
                                <Link
                                    href={{ pathname: '/', query: { subject: subject.toLocaleLowerCase('ru') } }}
                                    className="inline-flex min-h-11 max-w-full items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline lg:text-base"
                                >
                                    {subject}
                                    <ArrowRight size={16} className="shrink-0" aria-hidden />
                                </Link>
                            </>
                        )}
                        <p className="text-muted-foreground lg:mt-3 lg:border-t lg:border-border lg:pt-3">{material.course}-й курс</p>
                    </div>
                }
            >
                {hasDownloadableFile && material.fileUrl && (
                    <a
                        href={material.fileUrl}
                        download={downloadFilename}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mb-7 flex min-h-14 items-center gap-3 rounded-lg border border-border bg-card p-4 text-primary hover:border-primary"
                    >
                        <Download aria-hidden size={21} className="shrink-0" />
                        <span className="min-w-0">
                            <span className="block font-semibold">Скачать файл</span>
                            <span className="sr-only"> (откроется в новой вкладке)</span>
                        </span>
                    </a>
                )}

                {attachedName && !hasDownloadableFile && (
                    <div className="mb-7 flex items-start gap-3 border-l-2 border-input bg-muted p-4">
                        <FileText size={20} aria-hidden className="mt-0.5 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                            <p className="font-semibold">{attachedName}</p>
                            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                                Файл был приложен при отправке, но не сохранён на сервере. Скачать его отсюда нельзя.
                            </p>
                        </div>
                    </div>
                )}

                {material.content ? (
                    <ReaderText data={parseMarkdownToBlocks(material.content)} />
                ) : !attachedName && !hasDownloadableFile ? (
                    <p className="text-muted-foreground">У этого материала пока нет содержимого для просмотра.</p>
                ) : null}
            </ReaderArticle>
        </ReaderFrame>
    );
}
