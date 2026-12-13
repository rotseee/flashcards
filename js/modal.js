function openModal({ title, bodyHtml, actions }) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = bodyHtml;
    document.getElementById('modalActions').innerHTML = actions;
    document.getElementById('modalOverlay').classList.remove('hidden');
}

function closeModal(result = null) {
    document.getElementById('modalOverlay').classList.add('hidden');

    if (activeModalResolver) {
        activeModalResolver(result);
        activeModalResolver = null;
    }
}

function showInfoModal(title, message) {
    return new Promise(resolve => {
        activeModalResolver = resolve;

        openModal({
            title,
            bodyHtml: `<p class="modal-message">${escapeHtml(message)}</p>`,
            actions: `
                <button type="button" onclick="closeModal(true)">
                    OK
                </button>
            `
        });
    });
}

function showConfirmModal(title,
                          message,
                          confirmText = 'Bestätigen',
                          danger = false) {
    return new Promise(resolve => {
        activeModalResolver = resolve;

        openModal({
            title,
            bodyHtml: `<p class="modal-message">${escapeHtml(message)}</p>`,
            actions: `
                <button type="button" class="secondary" onclick="closeModal(false)">
                    Abbrechen
                </button>
                <button type="button" class="${danger ? 'danger' : ''}" onclick="closeModal(true)">
                    ${escapeHtml(confirmText)}
                </button>
            `
        });
    });
}

function showTextInputModal(title,
                            label,
                            placeholder = '',
                            initialValue = '',
                            confirmText = 'Erstellen') {
    return new Promise(resolve => {
        activeModalResolver = resolve;

        openModal({
            title,
            bodyHtml: `
                <label for="modalTextInput">${escapeHtml(label)}</label>
                <input
                    id="modalTextInput"
                    type="text"
                    placeholder="${escapeHtml(placeholder)}"
                    value="${escapeHtml(initialValue)}"
                >
                <p id="modalValidationMessage" class="modal-validation-message hidden">
                    Bitte gib einen Namen ein.
                </p>
            `,
            actions: `
                <button type="button" class="secondary" onclick="closeModal(null)">
                    Abbrechen
                </button>
                <button type="button" onclick="confirmTextInputModal()">
                    ${escapeHtml(confirmText)}
                </button>
            `
        });

        setTimeout(() => {
            document.getElementById('modalTextInput')?.focus();
        }, 0);
    });
}

function confirmTextInputModal() {
    const input = document.getElementById('modalTextInput');
    const validationMessage = document.getElementById('modalValidationMessage');
    const value = input.value.trim();

    if (!value) {
        input.focus();
        input.classList.add('input-error');
        validationMessage?.classList.remove('hidden');
        return;
    }

    closeModal(value);
}

function showEditFlashcardModal(card) {
    return new Promise(resolve => {
        activeModalResolver = resolve;
        openModal({
            title: 'Karteikarte bearbeiten',
            bodyHtml: `
                <label for="editQuestionInput">Frage</label>
                <div class="md-editor">
                    ${renderMarkdownToolbar('editQuestionInput')}
                    <textarea id="editQuestionInput">${escapeHtml(card.question)}</textarea>
                </div>
                <label for="editAnswerInput">Antwort</label>
                <div class="md-editor">
                    ${renderMarkdownToolbar('editAnswerInput')}
                    <textarea id="editAnswerInput">${escapeHtml(card.answer)}</textarea>
                </div>
                <p id="editValidationMessage" class="modal-validation-message hidden">
                    Frage und Antwort dürfen nicht leer sein.
                </p>
            `,
            actions: `
                <button type="button" class="secondary" onclick="closeModal(null)">
                    Abbrechen
                </button>
                <button type="button" onclick="confirmEditFlashcardModal()">
                    Speichern
                </button>
            `
        });
    });
}


function confirmEditFlashcardModal() {
    const questionInput = document.getElementById('editQuestionInput');
    const answerInput = document.getElementById('editAnswerInput');
    const validationMessage = document.getElementById('editValidationMessage');

    const question = questionInput.value.trim();
    const answer = answerInput.value.trim();

    if (!question || !answer) {
        questionInput.classList.toggle('input-error', !question);
        answerInput.classList.toggle('input-error', !answer);
        validationMessage?.classList.remove('hidden');
        return;
    }

    closeModal({
        question,
        answer
    });
}

function showEditMultipleChoiceModal(card) {
    return new Promise(resolve => {
        activeModalResolver = resolve;
        openModal({
            title: 'Multiple-Choice-Karte bearbeiten',
            bodyHtml: `
                <label for="editQuestionInput">Frage</label>
                <div class="md-editor">
                    ${renderMarkdownToolbar('editQuestionInput')}
                    <textarea id="editQuestionInput">${escapeHtml(card.question)}</textarea>
                </div>
                <div>
                    <label>Antwortmöglichkeiten</label>
                    <p class="modal-hint">Häkchen setzen = richtige Antwort</p>
                </div>
                <div id="editMultipleChoiceOptions"></div>
                <button
                    type="button"
                    class="secondary modal-add-option-button"
                    onclick="addEditMultipleChoiceOption()"
                >
                    Antwortmöglichkeit hinzufügen
                </button>
                <p id="editValidationMessage" class="modal-validation-message hidden"></p>
            `,
            actions: `
                <button type="button" class="secondary" onclick="closeModal(null)">
                    Abbrechen
                </button>
                <button type="button" onclick="confirmEditMultipleChoiceModal()">
                    Speichern
                </button>
            `
        });
        const options = Array.isArray(card.options) ? card.options : [];
        options.forEach(option => addEditMultipleChoiceOption(option.text, option.correct));
        for (let index = options.length; index < 2; index++) {
            addEditMultipleChoiceOption();
        }
    });
}


function addEditMultipleChoiceOption(text = '', correct = false) {
    const container = document.getElementById('editMultipleChoiceOptions');
    if (!container) {
        return;
    }
    const row = document.createElement('div');
    row.className = 'multiple-choice-option';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'multiple-choice-checkbox';
    checkbox.checked = Boolean(correct);
    checkbox.setAttribute('aria-label', 'Als richtige Antwort markieren');

    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.placeholder = 'Antwortmöglichkeit';
    textInput.value = text ?? '';

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'danger small-button';
    removeButton.textContent = 'Entfernen';
    removeButton.addEventListener('click', () => row.remove());

    row.append(checkbox, textInput, removeButton);
    container.appendChild(row);
}

function confirmEditMultipleChoiceModal() {
    const questionInput = document.getElementById('editQuestionInput');
    const validationMessage = document.getElementById('editValidationMessage');
    const question = questionInput.value.trim();
    const options = Array.from(
        document.querySelectorAll('#editMultipleChoiceOptions .multiple-choice-option')
    )
        .map(row => ({
            text: row.querySelector('input[type="text"]').value.trim(),
            correct: row.querySelector('input[type="checkbox"]').checked
        }))
        .filter(option => option.text);

    let errorMessage = '';
    if (!question) {
        errorMessage = 'Bitte eine Frage eingeben.';
    } else if (options.length < 2) {
        errorMessage = 'Bitte mindestens zwei Antwortmöglichkeiten angeben.';
    } else if (!options.some(option => option.correct)) {
        errorMessage = 'Bitte mindestens eine Antwortmöglichkeit als richtig markieren.';
    }

    questionInput.classList.toggle('input-error', !question);
    if (errorMessage) {
        validationMessage.textContent = errorMessage;
        validationMessage.classList.remove('hidden');
        return;
    }
    closeModal({
        question,
        options
    });
}

function showSetFormModal(title,
                          initialName = '',
                          initialColor = '#4f46e5',
                          confirmText = 'Speichern') {
    return new Promise(resolve => {
        activeModalResolver = resolve;

        openModal({
            title,
            bodyHtml: `
                <label for="setNameInput">Name des Sets</label>
                <input
                    id="setNameInput"
                    type="text"
                    placeholder="z. B. Java Grundlagen"
                    value="${escapeHtml(initialName)}"
                >

                <label for="setColorInput">Farbe des Sets</label>
                <div class="color-input-row">
                    <input
                        id="setColorInput"
                        type="color"
                        value="${escapeHtml(initialColor || '#4f46e5')}"
                    >
                    <span id="setColorPreview" class="color-preview-text">
                        ${escapeHtml(initialColor || '#4f46e5')}
                    </span>
                </div>

                <p id="setFormValidationMessage" class="modal-validation-message hidden">
                    Bitte gib einen Namen ein.
                </p>
            `,
            actions: `
                <button type="button" class="secondary" onclick="closeModal(null)">
                    Abbrechen
                </button>
                <button type="button" onclick="confirmSetFormModal()">
                    ${escapeHtml(confirmText)}
                </button>
            `
        });

        const colorInput = document.getElementById('setColorInput');
        const colorPreview = document.getElementById('setColorPreview');

        colorInput.addEventListener('input', () => {
            colorPreview.textContent = colorInput.value;
        });

        setTimeout(() => {
            document.getElementById('setNameInput')?.focus();
        }, 0);
    });
}

function confirmSetFormModal() {
    const nameInput = document.getElementById('setNameInput');
    const colorInput = document.getElementById('setColorInput');
    const validationMessage = document.getElementById('setFormValidationMessage');

    const name = nameInput.value.trim();
    const color = colorInput.value;

    if (!name) {
        nameInput.focus();
        nameInput.classList.add('input-error');
        validationMessage?.classList.remove('hidden');
        return;
    }

    closeModal({
        name,
        color
    });
}