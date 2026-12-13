const CODE_FENCE = '`'.repeat(3);

const MARKDOWN_TOOLBAR_ACTIONS = {
    heading: { labelHtml: 'H', title: 'Überschrift', type: 'line', prefix: '## ' },
    bold: { labelHtml: '<strong>B</strong>', title: 'Fett', type: 'wrap', before: '**', after: '**', placeholder: 'fetter Text' },
    italic: { labelHtml: '<em>I</em>', title: 'Kursiv', type: 'wrap', before: '*', after: '*', placeholder: 'kursiver Text' },
    underline: { labelHtml: '<u>U</u>', title: 'Unterstrichen', type: 'wrap', before: '++', after: '++', placeholder: 'unterstrichener Text' },
    strike: { labelHtml: '<s>S</s>', title: 'Durchgestrichen', type: 'wrap', before: '~~', after: '~~', placeholder: 'durchgestrichener Text' },
    code: { labelHtml: '&lt;/&gt;', title: 'Code', type: 'wrap', before: '`', after: '`', placeholder: 'code' },
    codeBlock: { labelHtml: '{ }', title: 'Codeblock', type: 'block', before: CODE_FENCE + '\n', after: '\n' + CODE_FENCE, placeholder: 'Code' },
    bulletList: { labelHtml: '•', title: 'Aufzählung', type: 'line', prefix: '- ' },
    numberedList: { labelHtml: '1.', title: 'Nummerierte Liste', type: 'numbered' },
    quote: { labelHtml: '❝', title: 'Zitat', type: 'line', prefix: '> ' }
};

/* ---------- Toolbar ---------- */

function renderMarkdownToolbar(textareaId) {
    const buttons = Object.entries(MARKDOWN_TOOLBAR_ACTIONS)
        .map(([action, config]) => `
            <button
                type="button"
                class="md-toolbar-button"
                title="${config.title}"
                aria-label="${config.title}"
                onmousedown="event.preventDefault()"
                onclick="applyMarkdownAction('${textareaId}', '${action}')"
            >${config.labelHtml}</button>
        `)
        .join('');
    return `<div class="md-toolbar" role="toolbar" aria-label="Formatierung">${buttons}</div>`;
}

function initializeMarkdownToolbars() {
    document.querySelectorAll('[data-markdown-toolbar]').forEach(placeholder => {
        placeholder.outerHTML = renderMarkdownToolbar(placeholder.dataset.markdownToolbar);
    });
}

function applyMarkdownAction(textareaId, action) {
    const textarea = document.getElementById(textareaId);
    const config = MARKDOWN_TOOLBAR_ACTIONS[action];
    if (!textarea || !config) {
        return;
    }
    const { selectionStart: start, selectionEnd: end, value } = textarea;
    let rangeStart = start;
    let rangeEnd = end;
    let replacement;
    let selectFrom;
    let selectTo;

    if (config.type === 'wrap' || config.type === 'block') {
        const inner = value.slice(start, end) || config.placeholder;
        let before = config.before;
        if (config.type === 'block' && start > 0 && value[start - 1] !== '\n') {
            before = '\n' + before;
        }
        replacement = before + inner + config.after;
        selectFrom = start + before.length;
        selectTo = selectFrom + inner.length;
    } else {
        rangeStart = value.lastIndexOf('\n', start - 1) + 1;
        rangeEnd = value.indexOf('\n', end);
        if (rangeEnd === -1) {
            rangeEnd = value.length;
        }
        replacement = value
            .slice(rangeStart, rangeEnd)
            .split('\n')
            .map((line, index) => (config.type === 'numbered' ? `${index + 1}. ` : config.prefix) + line)
            .join('\n');
        selectFrom = rangeStart + replacement.length;
        selectTo = selectFrom;
    }

    textarea.focus();
    textarea.setRangeText(replacement, rangeStart, rangeEnd, 'end');
    textarea.setSelectionRange(selectFrom, selectTo);
}

/* ---------- Rendering ---------- */

function isCodeFenceLine(line) {
    return /^`{3}/.test(line.trim());
}

function isMarkdownBlockStart(line) {
    return isCodeFenceLine(line)
        || /^#{1,3}\s+/.test(line)
        || /^>/.test(line)
        || /^\s*[-*]\s+/.test(line)
        || /^\s*\d+\.\s+/.test(line);
}

function renderMarkdown(text) {
    const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
    const html = [];
    let index = 0;

    while (index < lines.length) {
        const line = lines[index];

        if (isCodeFenceLine(line)) {
            const codeLines = [];
            index++;
            while (index < lines.length && !isCodeFenceLine(lines[index])) {
                codeLines.push(lines[index]);
                index++;
            }
            index++;
            html.push(`<pre class="md-code-block"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
            continue;
        }

        const heading = line.match(/^(#{1,3})\s+(.*)$/);
        if (heading) {
            html.push(`<p class="md-heading md-h${heading[1].length}">${renderMarkdownInline(heading[2])}</p>`);
            index++;
            continue;
        }

        if (/^>/.test(line)) {
            const quoteLines = [];
            while (index < lines.length && /^>/.test(lines[index])) {
                quoteLines.push(renderMarkdownInline(lines[index].replace(/^>\s?/, '')));
                index++;
            }
            html.push(`<blockquote>${quoteLines.join('<br>')}</blockquote>`);
            continue;
        }

        if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
            const isOrdered = /^\s*\d+\.\s+/.test(line);
            const itemPattern = isOrdered ? /^\s*\d+\.\s+/ : /^\s*[-*]\s+/;
            const items = [];
            while (index < lines.length && itemPattern.test(lines[index])) {
                items.push(`<li>${renderMarkdownInline(lines[index].replace(itemPattern, ''))}</li>`);
                index++;
            }
            const tag = isOrdered ? 'ol' : 'ul';
            html.push(`<${tag}>${items.join('')}</${tag}>`);
            continue;
        }

        if (!line.trim()) {
            index++;
            continue;
        }

        const paragraphLines = [];
        while (index < lines.length && lines[index].trim() && !isMarkdownBlockStart(lines[index])) {
            paragraphLines.push(renderMarkdownInline(lines[index]));
            index++;
        }
        html.push(`<p>${paragraphLines.join('<br>')}</p>`);
    }

    return `<div class="md-content">${html.join('')}</div>`;
}

function renderMarkdownInline(text) {
    const codeSpans = [];
    const withPlaceholders = escapeHtml(text).replace(/`([^`]+)`/g, (match, code) => {
        codeSpans.push(code);
        return `\u0001${codeSpans.length - 1}\u0001`;
    });
    return withPlaceholders
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\+\+(.+?)\+\+/g, '<u>$1</u>')
        .replace(/~~(.+?)~~/g, '<s>$1</s>')
        .replace(/(^|[^*])\*(?!\s)([^*]+?)\*(?!\*)/g, '$1<em>$2</em>')
        .replace(/\u0001(\d+)\u0001/g, (match, codeIndex) =>
            `<code class="md-inline-code">${codeSpans[codeIndex]}</code>`
        );
}

/* Für Listenzeilen, Suche und Sortierung */
function stripMarkdown(text) {
    return String(text ?? '')
        .replace(/`{3}/g, '')
        .replace(/^\s*(#{1,3}|>|[-*]|\d+\.)\s*/gm, '')
        .replace(/\*\*|\+\+|~~|`|\*/g, '')
        .replace(/\s*\n\s*/g, ' ')
        .trim();
}

function hasMarkdownFormatting(text) {
    return stripMarkdown(text) !== String(text ?? '').trim();
}