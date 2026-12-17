import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Like the existing suites, transpile fixed checked-in sources for Node 20.
async function moduleUrl(sourceUrl, rewrite = output => output) {
    const source = await readFile(sourceUrl, 'utf8');
    const { outputText } = ts.transpileModule(source, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    });
    return `data:text/javascript;base64,${Buffer.from(rewrite(outputText)).toString('base64')}`;
}

export async function materialLink() {
    return import(await moduleUrl(new URL('../lib/materialLink.ts', import.meta.url)));
}

export async function submissionFile() {
    return import(await moduleUrl(new URL('../lib/submissionFile.ts', import.meta.url)));
}

export async function summaryPublication() {
    // Resolve only the checked-in Irmis module; its network functions are not called.
    const irmis = await moduleUrl(new URL('../lib/irmis.ts', import.meta.url));
    return import(await moduleUrl(new URL('../lib/summaryPublication.ts', import.meta.url),
        output => output.replace(/from ['"]@\/lib\/irmis['"]/, `from ${JSON.stringify(irmis)}`)));
}

export async function irmisSummaryRoute() {
    const irmis = await moduleUrl(new URL('../lib/irmis.ts', import.meta.url));
    return import(await moduleUrl(new URL('../app/api/summaries/[uuid]/route.ts', import.meta.url),
        output => output
            .replace(/from ['"]@\/lib\/irmis['"]/, `from ${JSON.stringify(irmis)}`)
            .replace(/from ['"]next\/server['"]/, `from ${JSON.stringify(import.meta.resolve('next/server.js'))}`)));
}

export async function reviewRatingDraft() {
    return import(await moduleUrl(new URL('../lib/reviewRatingDraft.ts', import.meta.url)));
}
