import { EditorState, Prec, StateField, type Range } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';
const startMarker = /^(?:<!-- rc-start:([^:\r\n]+):(?:\d+|unknown) -->|%% rc-start:([^:\r\n]+):(?:\d+|unknown) %%)$/;
function isGeneratedJournal(state: EditorState): boolean {
    const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(state.sliceDoc(0, 16000))?.[1];
    return !!frontmatter && /^reader-center-book:\s*\S/m.test(frontmatter) && /^cssclasses:[\s\S]*?\breader-center-timeline\b/m.test(frontmatter);
}
/** Own only the managed record boundaries; the document itself is never rewritten. */
export function buildAnnotationEditorDecorations(state: EditorState, livePreview: boolean): DecorationSet {
    if (!livePreview || !isGeneratedJournal(state))
        return Decoration.none;
    const ranges: Range<Decoration>[] = [];
    const hideLine = (number: number) => { const line = state.doc.line(number); ranges.push(Decoration.replace({ block: true, inclusive: false }).range(line.from, Math.min(state.doc.length, line.to + 1))); };
    let expectingBookInfo=false;
    for (let number = 1; number <= state.doc.lines; number++) {
        const first = state.doc.line(number), match = startMarker.exec(first.text.trimEnd());
        if (!match) {
            const text = first.text;
            const selected = state.selection.ranges.some(r => r.from <= first.to && r.to >= first.from);
            const bookInfo=expectingBookInfo&&!!text.trim()&&!text.startsWith('#');
            if(/^# 《[^\r\n]+》$/.test(text))expectingBookInfo=true;else if(text.trim())expectingBookInfo=false;
            const role = bookInfo ? 'book-info' : text === '' && ranges.length && !selected ? 'blank' : /^# 《[^\r\n]+》$/.test(text) ? 'title' : /^### \d{4}\.\d{2}\.\d{2}/.test(text) ? 'date' : /^\d+ 条摘录/.test(text) ? 'summary' : null;
            if (role)
                ranges.push(Decoration.line({ attributes: { class: `rc-journal-${role}` } }).range(first.from));
            if (text === '## 阅读摘录')
                hideLine(number);
            continue;
        }
        const id = match[1] || match[2];
        let end = number + 1;
        for (; end <= state.doc.lines; end++) {
            const text = state.doc.line(end).text.trimEnd();
            if (text === `<!-- rc-end:${id} -->` || text === `%% rc-end:${id} %%`)
                break;
            if (startMarker.test(text)) {
                end = state.doc.lines + 1;
                break;
            }
        }
        if (end > state.doc.lines)
            continue;
        hideLine(number);
        hideLine(end);
        for (let n = number + 1; n < end; n++) {
            const line = state.doc.line(n), text = line.text;
            if (text.trimEnd() === `^rc-${id}`) {
                hideLine(n);
                continue;
            }
            if (!text.startsWith('>'))
                continue;
            const editing = state.selection.ranges.some(r => r.from <= line.to && r.to >= line.from);
            const metadata = /^> \*\*(\d{2}:\d{2})\*\*[\t 　]*/.exec(text);
            const kind = metadata ? 'meta' : /^> >/.test(text) ? 'excerpt' : text === '> *我的想法*' ? 'thought-label' : /^>\s+#/.test(text) ? 'tags' : /^>\s+`[^`]*%`/.test(text) && n + 1 < end && state.doc.line(n + 1).text.trimEnd() === `^rc-${id}` ? 'footer' : /^>\s*$/.test(text) ? 'spacer' : 'thought';
            const attributes: Record<string, string> = { class: `rc-journal-row rc-journal-${kind}${editing ? ' rc-journal-editing' : ''}` };
            if (metadata && !editing)
                attributes['data-rc-time'] = metadata[1];
            ranges.push(Decoration.line({ attributes }).range(line.from));
            if (editing)
                continue;
            // Hide structural quote syntax only outside the line being edited.
            const footer = kind === 'footer' ? /^>\s+`([^`]*%)`[\t 　]*/.exec(text) : null;
            const prefix = metadata?.[0] || footer?.[0] || /^> > ?/.exec(text)?.[0] || /^> ?/.exec(text)?.[0] || '';
            if (prefix)
                ranges.push(Decoration.replace({ inclusive: false }).range(line.from, line.from + prefix.length));
        }
        number = end;
    }
    return Decoration.set(ranges, true);
}
export function createAnnotationEditorExtension(isLivePreview: (state: EditorState) => boolean): StateField<DecorationSet> {
    const field: StateField<DecorationSet> = StateField.define<DecorationSet>({
        create: state => buildAnnotationEditorDecorations(state, isLivePreview(state)),
        update: (value, tr) => tr.docChanged || tr.selection || isLivePreview(tr.startState) !== isLivePreview(tr.state) ? buildAnnotationEditorDecorations(tr.state, isLivePreview(tr.state)) : value,
        provide: field => [
            Prec.highest(EditorView.decorations.from(field)),
            EditorView.atomicRanges.of(view => view.state.field(field)),
        ],
    });
    return field;
}
