'use client';

import Link from 'next/link';

import { useState, useEffect, useRef } from 'react';
import { LogOut, Check, X, Clock, FileText, UserPlus, Wrench, RefreshCcw, Edit3, Save, Eye, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { resolveStoredLink } from '@/lib/materialLink';
import type { ToolRecord } from '@/lib/adminTool';
import AddTool from './AddTool';

const actionButton = 'inline-flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 aria-disabled:cursor-wait aria-disabled:opacity-50';

export default function AdminDashboard() {
    const [submissions, setSubmissions] = useState<any[]>([]);
    const pendingRows = useRef(new Set<number>());
    const moderationStatusRef = useRef<HTMLParagraphElement>(null);
    const [moderating, setModerating] = useState<Record<number, 'approve' | 'reject' | undefined>>({});
    const [moderationErrors, setModerationErrors] = useState<Record<number, string | undefined>>({});
    const [moderationStatus, setModerationStatus] = useState('');
    const [loading, setLoading] = useState(true);
    const router = useRouter();
    const [subjects, setSubjects] = useState<any[]>([]);
    const [showSubjectsModal, setShowSubjectsModal] = useState(false);
    const [newSubject, setNewSubject] = useState('');
    const [stats, setStats] = useState({ materials: 0, teachers: 0 });
    const [activeTab, setActiveTab] = useState<'submissions' | 'materials' | 'tools' | 'teachers'>('submissions');
    const [materials, setMaterials] = useState<any[]>([]);
    const [tools, setTools] = useState<ToolRecord[]>([]);
    const toolsReadVersion = useRef(0);
    const [toolNotice, setToolNotice] = useState('');
    const [teachers, setTeachers] = useState<any[]>([]);

    const [editingTeacher, setEditingTeacher] = useState<any>(null);
    const [showTeacherModal, setShowTeacherModal] = useState(false);
    const [teacherName, setTeacherName] = useState('');
    const [teacherSubjects, setTeacherSubjects] = useState('');
    const [teacherImageUrl, setTeacherImageUrl] = useState('');

    const fetchSubmissions = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/admin/submissions');
            if (res.ok) {
                const data = await res.json();
                setSubmissions(data);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const fetchSubjects = async () => {
        try {
            const res = await fetch('/api/admin/subjects');
            if (res.ok) {
                const data = await res.json();
                setSubjects(data);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const fetchMaterials = async () => {
        try {
            const res = await fetch('/api/admin/materials');
            if (res.ok) {
                const data = await res.json();
                setMaterials(data);
                setStats(s => ({ ...s, materials: data.length }));
            }
        } catch (err) {
            console.error(err);
        }
    };

    const fetchTools = async () => {
        const started = ++toolsReadVersion.current;
        try {
            const res = await fetch('/api/admin/tools');
            if (res.ok) {
                const data = await res.json();
                if (started === toolsReadVersion.current) setTools(data);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleToolCreated = (tool: ToolRecord) => {
        toolsReadVersion.current++;
        setTools(previous => [tool, ...previous.filter(existing => existing.id !== tool.id)]);
        setActiveTab('tools');
        setToolNotice(`Инструмент «${tool.name}» опубликован.`);
        void fetchTools();
    };

    const fetchTeachers = async () => {
        try {
            const res = await fetch('/api/admin/teachers');
            if (res.ok) {
                const data = await res.json();
                setTeachers(data);
                setStats(s => ({ ...s, teachers: data.length }));
            }
        } catch (err) {
            console.error(err);
        }
    };

    useEffect(() => {
        fetchSubmissions();
        fetchSubjects();
        fetchMaterials();
        fetchTools();
        fetchTeachers();
    }, []);

    const handleModeration = async (id: number, title: string, action: 'approve' | 'reject') => {
        if (pendingRows.current.has(id)) return;
        pendingRows.current.add(id);
        setModerating(previous => ({ ...previous, [id]: action }));
        setModerationErrors(previous => ({ ...previous, [id]: undefined }));
        setModerationStatus('');
        try {
            const res = await fetch('/api/admin/moderation', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, action }),
            });

            if (!res.ok) {
                setModerationErrors(previous => ({
                    ...previous,
                    [id]: res.status === 401 || res.status === 403
                        ? 'Сессия истекла. Войди в админку снова.'
                        : 'Не удалось сохранить решение. Попробуй ещё раз.',
                }));
                return;
            }
            if (document.activeElement?.closest('[data-submission-id]')?.getAttribute('data-submission-id') === String(id)) {
                moderationStatusRef.current?.focus();
            }
            setSubmissions(previous => previous.filter(row => row.id !== id));
            setModerationStatus(`Заявка «${title}» ${action === 'approve' ? 'одобрена' : 'отклонена'}.`);
        } catch {
            setModerationErrors(previous => ({ ...previous, [id]: 'Нет связи с сервером. Проверь подключение и попробуй ещё раз.' }));
        } finally {
            pendingRows.current.delete(id);
            setModerating(previous => ({ ...previous, [id]: undefined }));
        }
    };

    const handleAddSubject = async () => {
        if (!newSubject) return;
        try {
            const res = await fetch('/api/admin/subjects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: newSubject }),
            });
            if (res.ok) {
                setNewSubject('');
                fetchSubjects();
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleDeleteSubject = async (id: number) => {
        try {
            const res = await fetch('/api/admin/subjects', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id }),
            });
            if (res.ok) fetchSubjects();
        } catch (err) {
            console.error(err);
        }
    };

    const handleDeleteMaterial = async (id: number, type: 'manual' | 'ai') => {
        if (!confirm('Удалить этот конспект навсегда?')) return;
        try {
            const res = await fetch('/api/admin/materials', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, type }),
            });
            if (res.ok) fetchMaterials();
        } catch (err) {
            console.error(err);
        }
    };

    const handleDeleteTool = async (id: number) => {
        if (!confirm('Удалить этот инструмент навсегда?')) return;
        try {
            const res = await fetch('/api/admin/tools', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id }),
            });
            if (res.ok) fetchTools();
        } catch (err) {
            console.error(err);
        }
    };

    const openAddTeacher = () => {
        setEditingTeacher(null);
        setTeacherName('');
        setTeacherSubjects('');
        setTeacherImageUrl('');
        setShowTeacherModal(true);
    };

    const openEditTeacher = (t: any) => {
        setEditingTeacher(t);
        setTeacherName(t.name);
        setTeacherSubjects(t.subjects || '');
        setTeacherImageUrl(t.imageUrl || '');
        setShowTeacherModal(true);
    };

    const handleSaveTeacher = async () => {
        if (!teacherName.trim() || !teacherSubjects.trim()) {
            alert('Заполните ФИО и список предметов');
            return;
        }

        const payload = {
            name: teacherName.trim(),
            subjects: teacherSubjects.trim(),
            imageUrl: teacherImageUrl.trim() || null,
        };

        try {
            const res = editingTeacher
                ? await fetch('/api/admin/teachers', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: editingTeacher.id, ...payload }),
                })
                : await fetch('/api/admin/teachers', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });

            if (res.ok) {
                setShowTeacherModal(false);
                setEditingTeacher(null);
                fetchTeachers();
            } else {
                const data = await res.json().catch(() => ({}));
                alert(data.error || 'Ошибка при сохранении преподавателя');
            }
        } catch (err) {
            console.error(err);
            alert('Ошибка при сохранении преподавателя');
        }
    };

    const handleDeleteTeacher = async (id: number) => {
        if (!confirm('Удалить этого преподавателя навсегда?')) return;
        try {
            const res = await fetch('/api/admin/teachers', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id }),
            });
            if (res.ok) fetchTeachers();
        } catch (err) {
            console.error(err);
        }
    };

    const handleLogout = async () => {
        document.cookie = "admin_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
        router.refresh();
        router.push('/admin/login');
    };

    return (
        <div className="space-y-8 pb-20">
            {showSubjectsModal && (
                <div className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-xl flex items-center justify-center p-4">
                    <div className="bg-card border border-border w-full max-w-lg rounded-xl  max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:p-8 space-y-6">
                        <div className="flex justify-between items-center">
                            <h2 className="text-2xl font-bold">Управление предметами</h2>
                            <button onClick={() => setShowSubjectsModal(false)} className="p-2 hover:bg-muted rounded-full">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <input
                                value={newSubject}
                                onChange={(e) => setNewSubject(e.target.value)}
                                placeholder="Название предмета..."
                                className="flex-grow bg-secondary border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-primary outline-none"
                            />
                            <button onClick={handleAddSubject} className="bg-primary text-primary-foreground px-6 py-3 rounded-xl font-bold">
                                Добавить
                            </button>
                        </div>
                        <div className="max-h-[300px] overflow-y-auto space-y-2 no-scrollbar">
                            {subjects.map((sub) => (
                                <div key={sub.id} className="flex justify-between items-center p-3 bg-secondary/50 rounded-xl">
                                    <span className="font-medium">{sub.name}</span>
                                    <button onClick={() => handleDeleteSubject(sub.id)} className="text-destructive hover:bg-destructive/10 p-2 rounded-lg">
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {showTeacherModal && (
                <div className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-xl flex items-center justify-center p-4">
                    <div className="bg-card border border-border w-full max-w-lg rounded-xl  max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:p-8 space-y-6">
                        <div className="flex justify-between items-center">
                            <h2 className="text-2xl font-bold">
                                {editingTeacher ? 'Редактирование преподавателя' : 'Добавить преподавателя'}
                            </h2>
                            <button onClick={() => setShowTeacherModal(false)} className="p-2 hover:bg-muted rounded-full">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-sm font-bold">ФИО преподавателя</label>
                                <input
                                    value={teacherName}
                                    onChange={(e) => setTeacherName(e.target.value)}
                                    placeholder="Иванов Иван Иванович"
                                    className="w-full bg-secondary border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-primary outline-none"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold">Предметы (через запятую)</label>
                                <input
                                    value={teacherSubjects}
                                    onChange={(e) => setTeacherSubjects(e.target.value)}
                                    placeholder="Математика, Физика"
                                    className="w-full bg-secondary border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-primary outline-none"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold">Ссылка на фото (необязательно)</label>
                                <input
                                    value={teacherImageUrl}
                                    onChange={(e) => setTeacherImageUrl(e.target.value)}
                                    placeholder="https://..."
                                    className="w-full bg-secondary border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-primary outline-none"
                                />
                            </div>
                        </div>
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setShowTeacherModal(false)}
                                className="px-6 py-3 rounded-xl font-bold bg-secondary text-secondary-foreground hover:bg-muted transition-all"
                            >
                                Отмена
                            </button>
                            <button
                                onClick={handleSaveTeacher}
                                className="px-6 py-3 rounded-xl font-bold bg-primary text-primary-foreground hover:opacity-90 transition-all"
                            >
                                <div className="flex items-center gap-2">
                                    <Save size={16} />
                                    {editingTeacher ? 'Сохранить' : 'Добавить'}
                                </div>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border pb-6">
                <div className="space-y-1">
                    <p className="font-mono text-xs font-semibold tracking-widest text-primary">БСС МТКП / МОДЕРАЦИЯ</p>
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">Панель управления</h1>
                    <p className="text-muted-foreground font-medium">Заявки и содержимое студенческой библиотеки</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link href="/admin/reviews" className="inline-flex items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
                        Отзывы
                    </Link>
                    <button
                        onClick={openAddTeacher}
                        className="flex items-center gap-2 bg-secondary text-secondary-foreground hover:bg-muted px-4 py-2 rounded-xl text-sm font-bold transition-all"
                    >
                        <UserPlus size={16} />
                        Преподаватель
                    </button>
                    <AddTool onCreated={handleToolCreated} />
                    <button
                        onClick={() => setShowSubjectsModal(true)}
                        className="flex items-center gap-2 bg-secondary text-secondary-foreground hover:bg-muted px-4 py-2 rounded-xl text-sm font-bold transition-all"
                    >
                        <FileText size={16} />
                        Предметы
                    </button>
                    <button
                        onClick={fetchSubmissions}
                        disabled={pendingRows.current.size > 0}
                        className="p-2 bg-secondary text-secondary-foreground rounded-xl hover:bg-muted transition-all"
                        title="Обновить"
                    >
                        <RefreshCcw size={20} className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-2 bg-secondary text-secondary-foreground hover:bg-destructive hover:text-destructive-foreground px-4 py-2 rounded-xl text-sm font-bold transition-all"
                    >
                        <LogOut size={16} />
                        Выйти
                    </button>
                </div>
            </header>

            <section className="space-y-6">
                <p role="status" aria-atomic="true" className={toolNotice ? 'break-words rounded-lg border border-border bg-card p-3 text-sm' : 'sr-only'}>{toolNotice}</p>
                <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
                    <div role="group" aria-label="Разделы панели" className="grid w-full grid-cols-2 gap-1 rounded-xl border border-border bg-card p-1 sm:flex sm:w-auto">
                        <button
                            onClick={() => setActiveTab('submissions')}
                            aria-pressed={activeTab === 'submissions'}
                            className={`px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTab === 'submissions' ? 'bg-primary text-primary-foreground ' : 'hover:bg-muted'}`}
                        >
                            Заявки ({submissions.length})
                        </button>
                        <button
                            onClick={() => setActiveTab('materials')}
                            aria-pressed={activeTab === 'materials'}
                            className={`px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTab === 'materials' ? 'bg-primary text-primary-foreground ' : 'hover:bg-muted'}`}
                        >
                            Конспекты ({materials.length})
                        </button>
                        <button
                            onClick={() => setActiveTab('tools')}
                            aria-pressed={activeTab === 'tools'}
                            className={`px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTab === 'tools' ? 'bg-primary text-primary-foreground ' : 'hover:bg-muted'}`}
                        >
                            Инструменты ({tools.length})
                        </button>
                        <button
                            onClick={() => setActiveTab('teachers')}
                            aria-pressed={activeTab === 'teachers'}
                            className={`px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTab === 'teachers' ? 'bg-primary text-primary-foreground ' : 'hover:bg-muted'}`}
                        >
                            Преподаватели ({teachers.length})
                        </button>
                    </div>

                    <h2 className="text-xl font-bold flex items-center gap-3">
                        {activeTab === 'submissions' && 'Активные заявки'}
                        {activeTab === 'materials' && 'Опубликованные конспекты'}
                        {activeTab === 'tools' && 'Библиотека инструментов'}
                        {activeTab === 'teachers' && 'Список преподавателей'}
                        {activeTab === 'submissions' && submissions.some(s => s.status === 'draft') && (
                            <span className="text-xs font-bold text-orange-500 bg-orange-500/10 px-3 py-0.5 rounded-full">
                                + черновики
                            </span>
                        )}
                    </h2>
                </div>

                {activeTab === 'submissions' && (
                    <p ref={moderationStatusRef} role="status" tabIndex={-1}
                        className={moderationStatus ? 'rounded-lg border border-primary/30 bg-secondary p-3 text-sm text-primary focus-visible:outline-2 focus-visible:outline-primary' : 'sr-only'}>
                        {moderationStatus}
                    </p>
                )}

                <div className="bg-card border border-border rounded-xl overflow-hidden   -mx-4 md:mx-0">
                    <div role="region" aria-label="Таблица записей" tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-primary">
                        <table className="w-full text-left min-w-[600px]">
                            <thead>
                                <tr className="bg-secondary/50 text-muted-foreground text-[10px] font-bold uppercase tracking-[0.2em] border-b border-border">
                                    <th className="px-6 py-5">{activeTab === 'submissions' ? 'Тип' : activeTab === 'teachers' ? 'Фото' : 'Предмет'}</th>
                                    <th className="px-6 py-5">Название</th>
                                    <th className="px-6 py-5">{activeTab === 'submissions' ? 'Автор' : activeTab === 'teachers' ? 'Предметы' : 'Курс'}</th>
                                    <th className="px-6 py-5">{activeTab === 'teachers' ? 'Рейтинг' : 'Дата'}</th>
                                    <th className="px-6 py-5 text-right">Действие</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {activeTab === 'submissions' ? (
                                    submissions.map((sub) => (
                                        <tr key={sub.id} data-submission-id={sub.id} className={`hover:bg-muted/30 transition-colors text-sm group ${sub.status === 'draft' ? 'bg-orange-500/5' : ''}`}>
                                            <td className="px-6 py-5">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-secondary rounded-lg group-hover:bg-primary/5 transition-colors">
                                                        {sub.type === 'material' && <FileText size={18} className="text-blue-500" />}
                                                        {sub.type === 'teacher' && <UserPlus size={18} className="text-emerald-500" />}
                                                        {sub.type === 'tool' && <Wrench size={18} className="text-orange-500" />}
                                                    </div>
                                                    {sub.status === 'draft' && (
                                                        <span className="text-[8px] font-bold uppercase tracking-widest bg-orange-500 text-white px-1.5 py-0.5 rounded">Черновик</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-5 font-bold">{sub.title}</td>
                                            <td className="px-6 py-5 font-medium text-muted-foreground">{sub.author} {sub.group && `[${sub.group}]`}</td>
                                            <td className="px-6 py-5 text-muted-foreground text-xs">{new Date(sub.createdAt).toLocaleDateString()}</td>
                                            <td className="px-6 py-5 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <button type="button" aria-label={`Редактировать заявку «${sub.title}»`} title="Редактировать заявку"
                                                        aria-disabled={Boolean(moderating[sub.id])} onClick={() => { if (!pendingRows.current.has(sub.id)) router.push(`/admin/edit/${sub.id}`); }}
                                                        className={`${actionButton} bg-secondary hover:bg-primary hover:text-primary-foreground`}><Edit3 size={18} aria-hidden /></button>
                                                    <button type="button" aria-label={`Одобрить заявку «${sub.title}»`} title="Одобрить заявку"
                                                        aria-disabled={Boolean(moderating[sub.id])} onClick={() => handleModeration(sub.id, sub.title, 'approve')}
                                                        className={`${actionButton} bg-secondary text-primary hover:bg-primary hover:text-primary-foreground`}><Check size={18} aria-hidden /></button>
                                                    <button type="button" aria-label={`Отклонить заявку «${sub.title}»`} title="Отклонить заявку"
                                                        aria-disabled={Boolean(moderating[sub.id])} onClick={() => handleModeration(sub.id, sub.title, 'reject')}
                                                        className={`${actionButton} bg-destructive/10 text-destructive hover:bg-destructive hover:text-destructive-foreground`}><X size={18} aria-hidden /></button>
                                                </div>
                                                {moderating[sub.id] && <p role="status" className="mt-2 text-xs text-muted-foreground">Сохраняем решение…</p>}
                                                {moderationErrors[sub.id] && <p role="alert" className="mt-2 max-w-48 justify-self-end text-xs text-destructive">{moderationErrors[sub.id]}</p>}
                                            </td>
                                        </tr>
                                    ))
                                ) : activeTab === 'materials' ? (
                                    materials.map((m) => (
                                        <tr key={`${m.type}-${m.id}`} className="hover:bg-muted/30 transition-colors text-sm group">
                                            <td className="px-6 py-5 font-bold text-primary">
                                                <div className="flex items-center gap-2">
                                                    {m.type === 'ai' && (
                                                        <span className="bg-primary/20 text-primary text-[8px] px-1.5 py-0.5 rounded font-bold tracking-widest leading-none">ИИ</span>
                                                    )}
                                                    {m.subject || m.category}
                                                </div>
                                            </td>
                                            <td className="px-6 py-5 font-bold">{m.title}</td>
                                            <td className="px-6 py-5 font-bold text-xs uppercase opacity-60">{m.course} {typeof m.course === 'number' ? 'курс' : ''}</td>
                                            <td className="px-6 py-5 text-muted-foreground text-xs">{new Date(m.createdAt).toLocaleDateString()}</td>
                                            <td className="px-6 py-5 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        onClick={() => {
                                                            if (m.type === 'ai' && m.uuid) {
                                                                window.open(`/summary/${m.uuid}`, '_blank');
                                                                return;
                                                            }
                                                            const link = resolveStoredLink(m.fileUrl);
                                                            if (link.kind === 'summary' || link.kind === 'internal') {
                                                                window.open(link.href, '_blank');
                                                                return;
                                                            }
                                                            if (link.kind === 'external') {
                                                                window.open(link.href, '_blank', 'noopener,noreferrer');
                                                                return;
                                                            }
                                                            // Attachment placeholder / empty: show the material page instead.
                                                            window.open(`/material/${m.id}`, '_blank');
                                                        }}
                                                        className="p-2.5 bg-secondary hover:bg-primary hover:text-white rounded-xl transition-all"
                                                    >
                                                        <Eye size={18} />
                                                    </button>
                                                    <button onClick={() => handleDeleteMaterial(m.id, m.type)} className="p-2.5 bg-destructive/10 text-destructive hover:bg-destructive hover:text-white rounded-xl transition-all"><Trash2 size={18} /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : activeTab === 'tools' ? (
                                    tools.map((t) => {
                                        const toolLink = resolveStoredLink(t.url);
                                        const toolHref = toolLink.kind === 'internal' || toolLink.kind === 'external' ? toolLink.href : null;

                                        return (
                                            <tr key={t.id} className="hover:bg-muted/30 transition-colors text-sm group">
                                                <td className="px-6 py-5 font-bold text-orange-500">{t.category}</td>
                                                <td className="px-6 py-5 font-bold">{t.name}</td>
                                                <td className="px-6 py-5 font-medium text-muted-foreground max-w-[200px] truncate">{t.desc}</td>
                                                <td className="px-6 py-5 text-muted-foreground text-xs">{new Date(t.createdAt).toLocaleDateString()}</td>
                                                <td className="px-6 py-5 text-right">
                                                    <div className="flex justify-end gap-2">
                                                        <button
                                                            onClick={() => {
                                                                if (toolHref) window.open(toolHref, '_blank', 'noopener,noreferrer');
                                                            }}
                                                            disabled={!toolHref}
                                                            title={toolHref ? 'Открыть' : 'У инструмента нет валидной ссылки'}
                                                            className="p-2.5 bg-secondary hover:bg-primary hover:text-white rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-secondary disabled:hover:text-current"
                                                        >
                                                            <Eye size={18} />
                                                        </button>
                                                        <button onClick={() => handleDeleteTool(t.id)} className="p-2.5 bg-destructive/10 text-destructive hover:bg-destructive hover:text-white rounded-xl transition-all"><Trash2 size={18} /></button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : activeTab === 'teachers' ? (
                                    teachers.map((t) => (
                                        <tr key={t.id} className="hover:bg-muted/30 transition-colors text-sm group">
                                            <td className="px-6 py-5">
                                                {t.imageUrl ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img
                                                        src={t.imageUrl}
                                                        alt={t.name}
                                                        className="w-10 h-10 rounded-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
                                                        <UserPlus size={16} className="text-emerald-500" />
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-5 font-bold">{t.name}</td>
                                            <td className="px-6 py-5 font-medium text-muted-foreground max-w-[240px]">
                                                <div className="flex flex-wrap gap-1">
                                                    {(t.subjects || '').split(',').map((s: string, i: number) => (
                                                        s.trim() && (
                                                            <span key={i} className="text-xs bg-secondary/60 px-2 py-0.5 rounded-lg">
                                                                {s.trim()}
                                                            </span>
                                                        )
                                                    ))}
                                                </div>
                                            </td>
                                            <td className="px-6 py-5 text-muted-foreground text-xs">
                                                <div className="flex flex-col gap-1">
                                                    <span className="font-bold text-amber-500 font-mono">
                                                        {Number(t.overallRating || 0).toFixed(1)} <span className="text-muted-foreground font-medium">/ 5</span>
                                                    </span>
                                                    <span className="text-[10px]">{t.reviewsCount || 0} отзывов</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        onClick={() => {
                                                            window.open('/teachers', '_blank');
                                                        }}
                                                        className="p-2.5 bg-secondary hover:bg-primary hover:text-white rounded-xl transition-all"
                                                    >
                                                        <Eye size={18} />
                                                    </button>
                                                    <button type="button" aria-label={`Редактировать преподавателя «${t.name}»`} title="Редактировать преподавателя" onClick={() => openEditTeacher(t)}
                                                        className={`${actionButton} bg-secondary hover:bg-primary hover:text-primary-foreground`}><Edit3 size={18} aria-hidden /></button>
                                                    <button type="button" aria-label={`Удалить преподавателя «${t.name}»`} title="Удалить преподавателя" onClick={() => handleDeleteTeacher(t.id)}
                                                        className={`${actionButton} bg-destructive/10 text-destructive hover:bg-destructive hover:text-destructive-foreground`}><Trash2 size={18} aria-hidden /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : null}
                            </tbody>
                        </table>
                    </div>
                    {((activeTab === 'submissions' && submissions.length === 0) || (activeTab === 'materials' && materials.length === 0) || (activeTab === 'tools' && tools.length === 0) || (activeTab === 'teachers' && teachers.length === 0)) && !loading && (
                        <div className="py-24 text-center text-muted-foreground italic font-medium">
                            Тут пока пусто... ☕
                        </div>
                    )}
                </div>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                    { label: 'Всего конспектов', value: stats.materials, icon: FileText },
                    { label: 'Всего преподов', value: stats.teachers, icon: UserPlus },
                    { label: 'Всего решалок', value: tools.length, icon: Wrench },
                ].map(stat => (
                    <div key={stat.label} className="bg-secondary/30 border border-border/50 rounded-2xl p-6 space-y-2">
                        <div className="flex justify-between items-center text-muted-foreground">
                            <span className="text-xs font-bold uppercase tracking-widest">{stat.label}</span>
                            <stat.icon size={16} />
                        </div>
                        <p className="text-3xl font-bold">{stat.value}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}
