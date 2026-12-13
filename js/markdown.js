const CODE_FENCE = '`'.repeat(3);

/* primary: true = immer sichtbar, alle anderen liegen hinter dem ⋯-Button */
const MARKDOWN_TOOLBAR_ACTIONS = {
    bold: { labelHtml: '<strong>B</strong>', title: 'Fett', type: 'wrap', marker: '**', placeholder: 'fetter Text', primary: true },
    italic: { labelHtml: '<em>I</em>', title: 'Kursiv', type: 'wrap', marker: '*', placeholder: 'kursiver Text', primary: true },
    underline: { labelHtml: '<u>U</u>', title: 'Unterstrichen', type: 'wrap', marker: '++', placeholder: 'unterstrichener Text', primary: true },
    strike: { labelHtml: '<s>S</s>', title: 'Durchgestrichen', type: 'wrap', marker: '~~', placeholder: 'durchgestrichener Text' },
    code: { labelHtml: '&lt;/&gt;', title: 'Code', type: 'wrap', marker: '`', placeholder: 'code' },
    heading: { labelHtml: 'H', title: 'Überschrift', type: 'line', prefix: '## ', pattern: /^#{1,3}\s+/ },
    bulletList: { labelHtml: '•', title: 'Aufzählung', type: 'line', prefix: '- ', pattern: /^[-*]\s+/ },
    numberedList: { labelHtml: '1.', title: 'Nummerierte Liste', type: 'numbered', pattern: /^\d+\.\s+/ },
    quote: { labelHtml: '❝', title: 'Zitat', type: 'line', prefix: '> ', pattern: /^>\s?/ },
    codeBlock: { labelHtml: '{ }', title: 'Codeblock', type: 'block', before: CODE_FENCE + '\n', after: '\n' + CODE_FENCE, placeholder: 'Code' }
};

/* ---------- Toolbar ---------- */

function renderMarkdownToolbarButton(textareaId, action, config) {
    return `
        <button
            type="button"
            class="md-toolbar-button"
            title="${config.title}"
            aria-label="${config.title}"
            onmousedown="event.preventDefault()"
            onclick="applyMarkdownAction('${textareaId}', '${action}')"
        >${config.labelHtml}</button>
    `;
}

function renderMarkdownToolbar(textareaId) {
    const entries = Object.entries(MARKDOWN_TOOLBAR_ACTIONS);
    const primaryButtons = entries
        .filter(([, config]) => config.primary)
        .map(([action, config]) => renderMarkdownToolbarButton(textareaId, action, config))
        .join('');
    const extraButtons = entries
        .filter(([, config]) => !config.primary)
        .map(([action, config]) => renderMarkdownToolbarButton(textareaId, action, config))
        .join('');
    return `
        <div class="md-toolbar" role="toolbar" aria-label="Formatierung">
            ${primaryButtons}
            <button
                type="button"
                class="md-toolbar-button md-toolbar-more"
                title="Weitere Formatierungen"
                aria-label="Weitere Formatierungen"
                aria-expanded="false"
                onmousedown="event.preventDefault()"
                onclick="toggleMarkdownToolbarMore(this)"
            >⋯</button>
            <div class="md-toolbar-extra">${extraButtons}</div>
        </div>
    `;
}

function toggleMarkdownToolbarMore(button) {
    const toolbar = button.closest('.md-toolbar');
    if (!toolbar) {
        return;
    }
    const isExpanded = toolbar.classList.toggle('md-toolbar-expanded');
    button.setAttribute('aria-expanded', String(isExpanded));
}

function initializeMarkdownToolbars() {
    document.querySelectorAll('[data-markdown-toolbar]').forEach(placeholder => {
        placeholder.outerHTML = renderMarkdownToolbar(placeholder.dataset.markdownToolbar);
    });
}

/* ---------- Toolbar-Aktionen (mit An/Aus-Umschalten) ---------- */

function applyMarkdownAction(textareaId, action) {
    const textarea = document.getElementById(textareaId);
    const config = MARKDOWN_TOOLBAR_ACTIONS[action];
    if (!textarea || !config) {
        return;
    }
    if (config.type === 'wrap') {
        toggleWrapFormatting(textarea, config);
    } else if (config.type === 'block') {
        toggleBlockFormatting(textarea, config);
    } else {
        toggleLineFormatting(textarea, config);
    }
}

function replaceTextareaRange(textarea, rangeStart, rangeEnd, replacement, selectFrom, selectTo) {
    textarea.focus();
    textarea.setRangeText(replacement, rangeStart, rangeEnd, 'end');
    textarea.setSelectionRange(selectFrom, selectTo);
}

/* Zählt gleiche Zeichen ab position; step -1 = nach links, +1 = nach rechts */
function countCharRun(text, position, char, step) {
    let count = 0;
    let index = step < 0 ? position - 1 : position;
    while (index >= 0 && index < text.length && text[index] === char) {
        count++;
        index += step;
    }
    return count;
}

/*
 * Einzelzeichen-Marker (*, `): aktiv bei ungerader Anzahl,
 * damit *kursiv* nicht mit **fett** verwechselt wird (***beides*** = beides aktiv).
 * Doppel-Marker (**, ++, ~~): aktiv ab zwei Zeichen.
 */
function isMarkerRunActive(runLength, markerLength) {
    if (markerLength === 1) {
        return runLength % 2 === 1;
    }
    return runLength >= markerLength;
}

function toggleWrapFormatting(textarea, config) {
    const { selectionStart: start, selectionEnd: end, value } = textarea;
    const marker = config.marker;
    const markerChar = marker[0];
    const markerLength = marker.length;
    const selected = value.slice(start, end);

    // Fall 1: Marker stehen direkt um die Auswahl (z. B. nach dem Einfügen des Platzhalters)
    const runBefore = countCharRun(value, start, markerChar, -1);
    const runAfter = countCharRun(value, end, markerChar, 1);
    if (isMarkerRunActive(runBefore, markerLength) && isMarkerRunActive(runAfter, markerLength)) {
        const newStart = start - markerLength;
        replaceTextareaRange(
            textarea,
            newStart,
            end + markerLength,
            selected,
            newStart,
            newStart + selected.length
        );
        return;
    }

    // Fall 2: Die Auswahl enthält die Marker selbst (z. B. "**Text**" markiert)
    const leadingRun = countCharRun(selected, 0, markerChar, 1);
    const trailingRun = countCharRun(selected, selected.length, markerChar, -1);
    if (
        selected.length > markerLength * 2
        && isMarkerRunActive(leadingRun, markerLength)
        && isMarkerRunActive(trailingRun, markerLength)
    ) {
        const inner = selected.slice(markerLength, selected.length - markerLength);
        replaceTextareaRange(textarea, start, end, inner, start, start + inner.length);
        return;
    }

    // Fall 3: Formatierung hinzufügen
    const inner = selected || config.placeholder;
    replaceTextareaRange(
        textarea,
        start,
        end,
        marker + inner + marker,
        start + markerLength,
        start + markerLength + inner.length
    );
}

function toggleBlockFormatting(textarea, config) {
    const { selectionStart: start, selectionEnd: end, value } = textarea;
    const selected = value.slice(start, end);

    const isWrapped = value.slice(start - config.before.length, start) === config.before
        && value.slice(end, end + config.after.length) === config.after;
    if (isWrapped) {
        const newStart = start - config.before.length;
        replaceTextareaRange(
            textarea,
            newStart,
            end + config.after.length,
            selected,
            newStart,
            newStart + selected.length
        );
        return;
    }

    const inner = selected || config.placeholder;
    let before = config.before;
    if (start > 0 && value[start - 1] !== '\n') {
        before = '\n' + before;
    }
    const selectFrom = start + before.length;
    replaceTextareaRange(
        textarea,
        start,
        end,
        before + inner + config.after,
        selectFrom,
        selectFrom + inner.length
    );
}

function toggleLineFormatting(textarea, config) {
    const { selectionStart: start, selectionEnd: end, value } = textarea;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = value.indexOf('\n', end);
    if (lineEnd === -1) {
        lineEnd = value.length;
    }
    const lines = value.slice(lineStart, lineEnd).split('\n');
    const isActive = lines.every(line => config.pattern.test(line));

    const newLines = isActive
        ? lines.map(line => line.replace(config.pattern, ''))
        : lines.map((line, index) => {
            const cleanLine = line.replace(config.pattern, '');
            const prefix = config.type === 'numbered' ? `${index + 1}. ` : config.prefix;
            return prefix + cleanLine;
        });
    const replacement = newLines.join('\n');
    const cursor = lineStart + replacement.length;
    replaceTextareaRange(textarea, lineStart, lineEnd, replacement, cursor, cursor);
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
