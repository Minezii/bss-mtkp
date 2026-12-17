'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { Plus, Trash2, Eye, EyeOff, ArrowLeft, RotateCcw } from 'lucide-react';
import FlowHeading from '@/components/FlowHeading';
import Link from 'next/link';
import { compileMathExpression, MAX_MATH_LENGTH } from '@/lib/mathExpression';

interface Plot {
    id: string;
    expression: string;
    color: string;
    visible: boolean;
}

const MAX_PLOTS = 8;
const MAX_SAMPLES = 800;
const COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

export default function GraphCalcPage() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [plots, setPlots] = useState<Plot[]>([
        { id: '1', expression: 'x^2', color: COLORS[0], visible: true }
    ]);
    const [viewport, setViewport] = useState({ xMin: -10, xMax: 10, yMin: -10, yMax: 10 });
    const [isDragging, setIsDragging] = useState(false);
    const [lastPos, setLastPos] = useState({ x: 0, y: 0 });

    const compiled = useMemo(() => plots.map(plot => ({
        ...plot,
        ...compileMathExpression(plot.expression),
    })), [plots]);

    const addPlot = () => {
        setPlots(current => current.length >= MAX_PLOTS ? current : [
            ...current, { id: crypto.randomUUID(), expression: '', color: COLORS[current.length % COLORS.length], visible: true },
        ]);
    };

    const removePlot = (id: string) => {
        if (plots.length > 1) {
            setPlots(plots.filter(p => p.id !== id));
        }
    };

    const updatePlot = (id: string, updates: Partial<Plot>) => {
        setPlots(plots.map(p => p.id === id ? { ...p, ...updates } : p));
    };

    const draw = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const width = canvas.width;
        const height = canvas.height;

        ctx.clearRect(0, 0, width, height);

        const xToPixel = (x: number) => (x - viewport.xMin) * (width / (viewport.xMax - viewport.xMin));
        const yToPixel = (y: number) => height - (y - viewport.yMin) * (height / (viewport.yMax - viewport.yMin));

        // Draw Grid
        ctx.strokeStyle = '#e2e8f0'; // slate-200
        ctx.lineWidth = 1;

        // Vertical lines
        const xStep = Math.pow(10, Math.floor(Math.log10(viewport.xMax - viewport.xMin)) - 1);
        for (let x = Math.floor(viewport.xMin / xStep) * xStep; x <= viewport.xMax; x += xStep) {
            ctx.beginPath();
            ctx.moveTo(xToPixel(x), 0);
            ctx.lineTo(xToPixel(x), height);
            ctx.stroke();
        }

        // Horizontal lines
        const yStep = Math.pow(10, Math.floor(Math.log10(viewport.yMax - viewport.yMin)) - 1);
        for (let y = Math.floor(viewport.yMin / yStep) * yStep; y <= viewport.yMax; y += yStep) {
            ctx.beginPath();
            ctx.moveTo(0, yToPixel(y));
            ctx.lineTo(width, yToPixel(y));
            ctx.stroke();
        }

        // Draw Axes
        ctx.strokeStyle = '#64748b'; // slate-500
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(xToPixel(0), 0);
        ctx.lineTo(xToPixel(0), height);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, yToPixel(0));
        ctx.lineTo(width, yToPixel(0));
        ctx.stroke();

        // A single, bounded stream of samples per curve for strokes and zero markers.
        const samples = Math.min(MAX_SAMPLES, Math.ceil(width / 2));
        if (samples < 1) return;
        compiled.forEach(plot => {
            if (!plot.visible || !plot.evaluate) return;
            const evaluate = plot.evaluate;
            const roots: number[] = [];
            let previous: { x: number; y: number; px: number; py: number } | null = null;
            ctx.beginPath();
            ctx.strokeStyle = plot.color;
            ctx.lineWidth = 3;
            ctx.lineJoin = 'round';
            for (let step = 0; step <= samples; step++) {
                const px = (step / samples) * width;
                const x = viewport.xMin + (step / samples) * (viewport.xMax - viewport.xMin);
                const y = evaluate(x);
                const py = yToPixel(y);
                if (!Number.isFinite(py)) { previous = null; continue; }

                // Avoid streaking across very steep discontinuities.
                if (!previous || Math.abs(py - previous.py) > height * 2) {
                    ctx.moveTo(px, py);
                } else {
                    ctx.lineTo(px, py);
                    if (roots.length < 20 && ((previous.y < 0 && y >= 0) || (previous.y > 0 && y <= 0))) {
                        const ratio = -previous.y / (y - previous.y);
                        const cross = previous.px + (px - previous.px) * ratio;
                        const value = evaluate(previous.x + (x - previous.x) * ratio);
                        if (Number.isFinite(value) && Math.abs(value) <= Math.min(Math.abs(previous.y), Math.abs(y))) {
                            roots.push(cross);
                        }
                    }
                }
                previous = { x, y, px, py };
            }
            ctx.stroke();

            ctx.fillStyle = plot.color;
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 2;
            for (const root of roots) {
                ctx.beginPath();
                ctx.arc(root, yToPixel(0), 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
        });
    };

    useEffect(() => {
        const handleResize = () => {
            if (canvasRef.current) {
                canvasRef.current.width = canvasRef.current.parentElement?.clientWidth || 800;
                canvasRef.current.height = canvasRef.current.parentElement?.clientHeight || 600;
                draw();
            }
        };
        window.addEventListener('resize', handleResize);
        handleResize();
        return () => window.removeEventListener('resize', handleResize);
    }, [compiled, viewport]);

    function zoomBy(factor: number) {
        setViewport(current => {
            const xSpan = current.xMax - current.xMin;
            const ySpan = current.yMax - current.yMin;
            const scale = Math.max(0.1 / Math.min(xSpan, ySpan), Math.min(factor, 100000 / Math.max(xSpan, ySpan)));
            const dx = xSpan * (scale - 1) / 2;
            const dy = ySpan * (scale - 1) / 2;
            return { xMin: current.xMin - dx, xMax: current.xMax + dx, yMin: current.yMin - dy, yMax: current.yMax + dy };
        });
    }

    const handleWheel = (e: React.WheelEvent) => {
        if (e.deltaY !== 0) zoomBy(e.deltaY > 0 ? 1.1 : 1 / 1.1);
    };

    function panBy(xFraction: number, yFraction: number) {
        setViewport(current => {
            const dx = (current.xMax - current.xMin) * xFraction;
            const dy = (current.yMax - current.yMin) * yFraction;
            return { xMin: current.xMin + dx, xMax: current.xMax + dx, yMin: current.yMin + dy, yMax: current.yMax + dy };
        });
    }

    const handleMouseDown = (e: React.MouseEvent) => {
        setIsDragging(true);
        setLastPos({ x: e.clientX, y: e.clientY });
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDragging) return;
        const dx = e.clientX - lastPos.x;
        const dy = e.clientY - lastPos.y;

        const bounds = canvasRef.current?.getBoundingClientRect();
        panBy(-dx / (bounds?.width || 1), dy / (bounds?.height || 1));
        setLastPos({ x: e.clientX, y: e.clientY });
    };

    const resetViewport = () => {
        setViewport({ xMin: -10, xMax: 10, yMin: -10, yMax: 10 });
    };

    return (
        <div className="space-y-5">
            <Link href="/tools" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline"><ArrowLeft size={17} /> Все инструменты</Link>
            <FlowHeading label="Практикум / Математика" title="Графики функций">Вводи формулы с переменной x и сравнивай кривые на одной координатной плоскости.</FlowHeading>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
                {/* Sidebar - Function List */}
                <aside className="min-w-0 bg-card border border-border rounded-xl flex flex-col overflow-hidden">
                    <div className="p-6 border-b border-border flex items-center justify-between bg-secondary/20">
                        <h2 className="font-semibold text-lg">Функции</h2>
                        <button
                            onClick={addPlot}
                            aria-label="Добавить функцию"
                            disabled={plots.length >= MAX_PLOTS}
                            className="p-2 bg-primary text-primary-foreground rounded-lg hover:scale-110 active:scale-95 transition-all"
                        >
                            <Plus size={18} />
                        </button>
                    </div>

                    <div className="max-h-[34rem] overflow-y-auto p-4 space-y-3">
                        {compiled.map((plot, idx) => (
                            <div key={plot.id} className="p-4 bg-secondary/30 rounded-lg border border-border space-y-3 group transition-all hover:border-primary/20">
                                <div className="flex items-center gap-3">
                                    <div
                                        className="w-4 h-4 rounded-full flex-shrink-0"
                                        style={{ backgroundColor: plot.color, boxShadow: `0 0 10px ${plot.color}44` }}
                                    />
                                    <input
                                        type="text"
                                        aria-label={`Функция ${idx + 1}`}
                                        value={plot.expression}
                                        onChange={(e) => updatePlot(plot.id, { expression: e.target.value })}
                                        placeholder="Например, sin(x)"
                                        maxLength={MAX_MATH_LENGTH}
                                        aria-invalid={Boolean(plot.error)}
                                        aria-describedby={plot.error ? `plot-error-${plot.id}` : undefined}
                                        className="min-w-0 flex-1 bg-transparent border-none outline-none font-bold text-lg placeholder:font-normal"
                                    />
                                </div>
                                {plot.error && <p id={`plot-error-${plot.id}`} aria-live="polite" className="text-sm text-destructive">{plot.error}</p>}
                                <div className="flex items-center justify-between pt-2 border-t border-border/50">
                                    <div className="flex gap-1">
                                        {COLORS.map(c => (
                                            <button
                                                key={c}
                                                aria-label={`Цвет ${c}`}
                                                aria-pressed={plot.color === c}
                                                onClick={() => updatePlot(plot.id, { color: c })}
                                                className={`w-5 h-5 rounded-md transition-all hover:scale-110 ${plot.color === c ? 'ring-2 ring-primary ring-offset-2' : ''}`}
                                                style={{ backgroundColor: c }}
                                            />
                                        ))}
                                    </div>
                                    <div className="flex gap-1 items-center ">
                                        <button
                                            aria-label={plot.visible ? "Скрыть функцию" : "Показать функцию"}
                                            onClick={() => updatePlot(plot.id, { visible: !plot.visible })}
                                            className="p-1.5 hover:bg-background rounded-lg text-muted-foreground"
                                        >
                                            {plot.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                                        </button>
                                        <button
                                            aria-label={plots.length === 1 ? 'Нельзя удалить последнюю функцию' : 'Удалить функцию'}
                                            disabled={plots.length === 1}
                                            onClick={() => removePlot(plot.id)}
                                            className="p-1.5 enabled:hover:bg-red-500/10 enabled:hover:text-red-500 rounded-lg text-muted-foreground disabled:opacity-40"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="p-4 bg-secondary/10 text-[10px] text-muted-foreground uppercase font-semibold tracking-tighter text-center">
                        x, pi, e · + − * / ^ · sin, cos, tan, sqrt, exp, log, abs · до {MAX_PLOTS} функций
                    </div>
                </aside>

                {/* Main Graph Area */}
                <section aria-label="Область графика" className="min-w-0 space-y-3">
                    <div className="relative h-[22rem] overflow-hidden rounded-xl border border-border bg-white sm:h-[32rem]">
                    <canvas
                        ref={canvasRef}
                        onWheel={handleWheel}
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onMouseUp={() => setIsDragging(false)}
                        onMouseLeave={() => setIsDragging(false)}
                        className="w-full h-full block"
                    />

                    </div>
                    {/* Viewport Info Overlay */}
                    <div role="status" aria-atomic="true" className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-3 py-2">
                        <div className="flex items-center gap-2 border-r border-border pr-3">
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase">X</span>
                            <span className="font-bold tabular-nums text-sm">[{viewport.xMin.toFixed(1)}, {viewport.xMax.toFixed(1)}]</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase">Y</span>
                            <span className="font-bold tabular-nums text-sm">[{viewport.yMin.toFixed(1)}, {viewport.yMax.toFixed(1)}]</span>
                        </div>
                    </div>

                    <p className="text-sm text-muted-foreground">Перемещай область просмотра кнопками или перетаскивай график мышью.</p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div role="group" aria-label="Перемещение области просмотра" className="flex flex-wrap gap-2">
                            {([
                                ['←', 'Влево', -0.2, 0],
                                ['→', 'Вправо', 0.2, 0],
                                ['↑', 'Вверх', 0, 0.2],
                                ['↓', 'Вниз', 0, -0.2],
                            ] as const).map(([arrow, label, dx, dy]) => (
                                <button key={label} type="button" className="inline-flex min-h-11 min-w-11 items-center gap-1 rounded-lg border border-input px-2 text-sm hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" onClick={() => panBy(dx, dy)}>
                                    <span aria-hidden="true">{arrow}</span> {label}
                                </button>
                            ))}
                        </div>
                        <div role="group" aria-label="Масштаб графика" className="flex flex-wrap gap-2">
                            <button type="button" className="min-h-11 min-w-11 rounded-lg border border-input text-lg hover:border-primary" aria-label="Приблизить график" onClick={() => zoomBy(0.8)}>+</button>
                            <button type="button" className="min-h-11 min-w-11 rounded-lg border border-input text-lg hover:border-primary" aria-label="Отдалить график" onClick={() => zoomBy(1.25)}>−</button>
                            <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-input px-3 hover:border-primary" onClick={resetViewport}><RotateCcw size={16}/> Сбросить вид</button>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}
