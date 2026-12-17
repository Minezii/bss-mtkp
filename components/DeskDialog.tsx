'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export default function DeskDialog({ children, labelledBy, onClose, className }: {
    children: ReactNode;
    labelledBy: string;
    onClose: () => void;
    className: string;
}) {
    const ref = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = ref.current;
        if (dialog && !dialog.open) dialog.showModal();
        return () => { if (dialog?.open) dialog.close(); };
    }, []);

    return (
        <dialog ref={ref} aria-labelledby={labelledBy}
            onCancel={(event) => { event.preventDefault(); onClose(); }}
            className={`fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border border-border border-t-4 border-t-primary bg-card p-0 text-card-foreground shadow-lg backdrop:bg-black/50 ${className}`}>
            {children}
        </dialog>
    );
}
