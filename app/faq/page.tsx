import { ChevronDown, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import FlowHeading from '@/components/FlowHeading';

const scholarshipSchedule = [
    { month: 'Январь', range: '02.02.2026 – 13.02.2026' },
    { month: 'Февраль', range: '02.03.2026 – 17.03.2026' },
    { month: 'Март', range: '27.03.2026 – 15.04.2026' },
    { month: 'Апрель', range: '24.04.2026 – 15.05.2026' },
    { month: 'Май', range: '29.05.2026 – 16.06.2026' },
    { month: 'Июнь', range: '19.06.2026 – 05.07.2026' },
    { month: 'Июль', range: '29.07.2026 – 17.08.2026' },
    { month: 'Август', range: '28.08.2026 – 10.09.2026' },
    { month: 'Сентябрь', range: '02.10.2026 – 20.10.2026' },
    { month: 'Октябрь', range: '29.10.2026 – 13.11.2026' },
    { month: 'Ноябрь', range: '27.11.2026 – 11.12.2026' },
    { month: 'Декабрь', range: '16.12.2026 – 25.12.2026' },
];

const faqs = [
    {
        q: 'Что такое БСС?',
        a: 'БСС (большая студенческая система) это сайт, направленный на упрощение жизни студентов и систематизацию имеющихся знаний. Основные функции это хранение конспектов и доступ к ним любому желающему, облегчение поиска нужных для учебы инструментов и информации о преподавателях колледжа.'
    },
    {
        q: 'Как добавить свой конспект?',
        a: 'Для добавления конспекта есть два основных способа:\n1) На главной странице нажать на кнопку "предложить свой" и заполнить форму\n2) Открыть вкладку "Ирмис" (конспекты) и вставить ссылку на готовый конспект из https://earmiss.ru'
    },
    {
        q: 'Я могу предложить свой инструмент?',
        a: 'Да! Делается это во вкладке "инструменты", нужно пролистать вниз и нажать кнопку "предложить свой инструмент", а затем заполнить форму.'
    },
    {
        q: 'Как отследить статус своей заявки?',
        a: 'Для отслеживания статуса достаточно войти в свой аккаунт — все твои заявки появятся в разделе "Статус" автоматически. Если ты отправлял заявку без регистрации, ты всё еще можешь проверить её по уникальному UUID, который был выдан в конце.'
    }
];

export default function FAQPage() {
    return (
        <div className="space-y-7">
            <FlowHeading label="Справочная" title="Помощь студенту">Как пользоваться БСС, предложить материал и найти график стипендии.</FlowHeading>
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <section className="space-y-4" aria-labelledby="faq-questions">
                    <h2 id="faq-questions" className="text-xl font-semibold">Частые вопросы</h2>
                    <div className="divide-y divide-border rounded-xl border border-border bg-card">
                        {faqs.map((item, index) => (
                            <details key={item.q} className="group px-4 sm:px-5">
                                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 font-semibold [&::-webkit-details-marker]:hidden">
                                    <span className="font-mono text-xs font-medium text-primary">{String(index + 1).padStart(2, '0')}</span>
                                    <span className="flex-1">{item.q}</span>
                                    <ChevronDown className="shrink-0 text-muted-foreground group-open:rotate-180" size={17} />
                                </summary>
                                <p className="whitespace-pre-line pb-4 pl-7 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                            </details>
                        ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                        <Link href="/submit" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">Новая заявка <ArrowRight size={16} /></Link>
                        <Link href="/check-status" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">Статус заявок <ArrowRight size={16} /></Link>
                    </div>
                </section>
                <section className="rounded-xl border border-border bg-card px-4 py-5 sm:px-5" aria-labelledby="scholarship">
                    <h2 id="scholarship" className="text-xl font-semibold">Стипендия</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Ориентировочный график выплат на 2026 год</p>
                    <table className="mt-4 w-full text-sm">
                        <caption className="sr-only">График выплат на 2026 год</caption>
                        <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="pb-2 pr-2" scope="col">Месяц</th><th className="pb-2" scope="col">Период зачисления</th></tr></thead>
                        <tbody className="divide-y divide-border">{scholarshipSchedule.map(item => (
                            <tr key={item.month}><th className="py-2 pr-3 text-left font-medium" scope="row">{item.month}</th><td className="py-2 tabular-nums text-muted-foreground">{item.range}</td></tr>
                        ))}</tbody>
                    </table>
                    <p className="mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">Если выплата задерживается, обратись в бухгалтерию.</p>
                </section>
            </div>
        </div>
    );
}
