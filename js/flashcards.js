async function loadFlashcards() {
    if (!currentSet) {
        return;
    }

    try {
        flashcards = await FlashcardStore.getFlashcards(currentSet.id);
        renderFlashcards();
    } catch (error) {
        console.error(error);
        await showInfoModal(
            'Fehler',
            'Beim Laden der Karteikarten ist ein Fehler aufgetreten.'
        );
    }
}

async function createFlashcard() {
    if (!currentSet) {
        return;
    }

    const questionInput = document.getElementById('questionInput');
    const answerInput = document.getElementById('answerInput');
    const question = questionInput.value.trim();

    if (!question) {
        await showInfoModal(
            'Eingabe fehlt',
            'Bitte eine Frage eingeben.'
        );
        return;
    }

    let requestBody;

    if (createCardType === 'TEXT') {
        const answer = answerInput.value.trim();

        if (!answer) {
            await showInfoModal(
                'Eingabe fehlt',
                'Bitte eine Antwort eingeben.'
            );
            return;
        }

        requestBody = {
            question,
            answer,
            type: 'TEXT',
            options: []
        };
    } else {
        const options = collectMultipleChoiceOptions();

        if (options.length < 2) {
            await showInfoModal(
                'Zu wenige Antwortmöglichkeiten',
                'Bitte mindestens zwei Antwortmöglichkeiten hinzufügen.'
            );
            return;
        }

        const hasCorrectOption = options.some(option => option.correct);

        if (!hasCorrectOption) {
            await showInfoModal(
                'Keine richtige Antwort',
                'Bitte mindestens eine Antwortmöglichkeit als richtig markieren.'
            );
            return;
        }

        requestBody = {
            question,
            answer: null,
            type: 'MULTIPLE_CHOICE',
            options
        };
    }

    try {
        await FlashcardStore.createFlashcard(currentSet.id, requestBody);
        resetCreateFlashcardForm();
        await loadFlashcards();
    } catch (error) {
        console.error(error);
        await showInfoModal(
            'Fehler',
            'Beim Erstellen der Karteikarte ist ein Fehler aufgetreten.'
        );
    }
}

function renderFlashcards() {
    const searchTerm = normalizeSearchText(flashcardSearchTerm);
    const isSearching = Boolean(searchTerm);
    const matchingCards = flashcards.filter(card => matchesFlashcardSearch(card, searchTerm));
    Object.keys(STATUS_CONFIG).forEach(status => {
        const totalInFolder = flashcards.filter(card => card.status === status).length;
        const cards = matchingCards.filter(card => card.status === status);
        const sortedCards = sortCards(cards, folderSortModes[status]);
        const container = document.getElementById(STATUS_CONFIG[status].listId);
        renderFlashcardGroup(container, sortedCards, status, isSearching);
        updateFolderCount(status, cards.length, isSearching ? totalInFolder : null);
    });
    updateFlashcardSearchSummary(isSearching, matchingCards.length);
}

function renderFlashcardGroup(container, cards, status, isSearching = false) {
    container.innerHTML = '';
    renderFolderControls(container, status);
    if (cards.length === 0) {
        const emptyText = isSearching
            ? 'Keine Treffer in diesem Ordner.'
            : 'Keine Karteikarten in diesem Ordner.';
        container.insertAdjacentHTML(
            'beforeend',
            `<p class="folder-empty">${emptyText}</p>`
        );
        return;
    }
    const visibleCount = folderVisibleCounts[status];
    const visibleCards = cards.slice(0, visibleCount);
    visibleCards.forEach(card => {
        const item = document.createElement('div');
        item.className = 'question-list-item';
        const formattedQuestionHtml = hasMarkdownFormatting(card.question)
            ? `<strong>Frage:</strong>${renderMarkdown(card.question)}`
            : '';
        item.innerHTML = `
            <button type="button" class="question-row" onclick="toggleFlashcardDetails('${card.id}')">
                <span>${escapeHtml(stripMarkdown(card.question))}</span>
                <span class="question-row-icon">▾</span>
            </button>
            <div id="details-${card.id}" class="flashcard-details hidden">
                ${formattedQuestionHtml}
                ${renderFlashcardAnswerPreview(card)}
                <small>Status: ${getStatusLabel(card.status)}</small>
                <div class="flashcard-actions">
                    <button type="button" class="secondary" onclick="editFlashcard('${card.id}')">
                        Bearbeiten
                    </button>
                    <button type="button" class="danger" onclick="deleteFlashcard('${card.id}')">
                        Löschen
                    </button>
                </div>
            </div>
        `;
        container.appendChild(item);
    });
    if (visibleCount < cards.length) {
        const loadMoreButton = document.createElement('button');
        loadMoreButton.type = 'button';
        loadMoreButton.className = 'secondary load-more-button';
        loadMoreButton.textContent = `5 weitere anzeigen (${cards.length - visibleCount} übrig)`;
        loadMoreButton.onclick = () => showMoreCardsInFolder(status);
        container.appendChild(loadMoreButton);
    }
}


function renderFlashcardAnswerPreview(card) {
    if (card.type === 'MULTIPLE_CHOICE') {
        const optionsHtml = card.options
            .map(option => `
                <li class="${option.correct ? 'correct-option' : ''}">
                    ${escapeHtml(option.text)}
                    ${option.correct ? '<span> richtig</span>' : ''}
                </li>
            `)
            .join('');
        return `
            <strong>Antwortmöglichkeiten:</strong>
            <ul class="multiple-choice-preview">
                ${optionsHtml}
            </ul>
        `;
    }
    return `
        <strong>Antwort:</strong>
        ${renderMarkdown(card.answer)}
    `;
}


function renderFolderControls(container, status) {
    const controls = document.createElement('div');
    controls.className = 'folder-controls';

    controls.innerHTML = `
        <label for="sort-${status}">Sortierung</label>
        <select
            id="sort-${status}"
            class="folder-sort-select"
            onchange="changeFolderSort('${status}', this.value)"
        >
            <option value="newest" ${folderSortModes[status] === 'newest' ? 'selected' : ''}>
                Neueste zuerst
            </option>
            <option value="oldest" ${folderSortModes[status] === 'oldest' ? 'selected' : ''}>
                Älteste zuerst
            </option>
            <option value="questionAsc" ${folderSortModes[status] === 'questionAsc' ? 'selected' : ''}>
                Frage A–Z
            </option>
            <option value="questionDesc" ${folderSortModes[status] === 'questionDesc' ? 'selected' : ''}>
                Frage Z–A
            </option>
        </select>
    `;

    container.appendChild(controls);
}

function changeFolderSort(status, sortMode) {
    folderSortModes[status] = sortMode;
    folderVisibleCounts[status] = FOLDER_PAGE_SIZE;
    renderFlashcards();
}

function showMoreCardsInFolder(status) {
    folderVisibleCounts[status] += FOLDER_PAGE_SIZE;
    renderFlashcards();
}

function sortCards(cards, sortMode) {
    const cardsCopy = [...cards];
    switch (sortMode) {
        case 'oldest':
            return cardsCopy;
        case 'questionAsc':
            return cardsCopy.sort((firstCard, secondCard) =>
                stripMarkdown(firstCard.question).localeCompare(stripMarkdown(secondCard.question), 'de')
            );
        case 'questionDesc':
            return cardsCopy.sort((firstCard, secondCard) =>
                stripMarkdown(secondCard.question).localeCompare(stripMarkdown(firstCard.question), 'de')
            );
        case 'newest':
        default:
            return cardsCopy.reverse();
    }
}

function matchesFlashcardSearch(card, normalizedSearchTerm) {
    if (!normalizedSearchTerm) {
        return true;
    }
    return normalizeSearchText(stripMarkdown(card.question)).includes(normalizedSearchTerm);
}

function updateFolderCount(status, count, totalCount = null) {
    const countElement = document.getElementById(STATUS_CONFIG[status].countId);
    if (!countElement) {
        return;
    }
    if (totalCount !== null) {
        countElement.textContent = `${count} von ${totalCount === 1 ? '1 Karte' : `${totalCount} Karten`}`;
        return;
    }
    countElement.textContent = count === 1 ? '1 Karte' : `${count} Karten`;
}

function toggleFlashcardDetails(id) {
    document.querySelectorAll('.flashcard-details').forEach(details => {
        if (details.id !== `details-${id}`) {
            details.classList.add('hidden');
        }
    });

    const selectedDetails = document.getElementById(`details-${id}`);

    if (selectedDetails) {
        selectedDetails.classList.toggle('hidden');
    }
}

function toggleCreateCardType(button) {
    if (createCardType === 'TEXT') {
        createCardType = 'MULTIPLE_CHOICE';

        document.getElementById('textAnswerArea').classList.add('hidden');
        document.getElementById('multipleChoiceArea').classList.remove('hidden');
        document.getElementById('answerModeLabel').textContent = 'Antwortmöglichkeiten';
        button.textContent = 'Zu Texteingabe wechseln';
        document.getElementById('answerInput').value = '';

        if (document.getElementById('multipleChoiceOptions').children.length === 0) {
            addMultipleChoiceOption();
            addMultipleChoiceOption();
        }

        return;
    }

    createCardType = 'TEXT';

    document.getElementById('textAnswerArea').classList.remove('hidden');
    document.getElementById('multipleChoiceArea').classList.add('hidden');
    document.getElementById('answerModeLabel').textContent = 'Antwort';
    button.textContent = 'Zu Multiple Choice wechseln';
    document.getElementById('multipleChoiceOptions').innerHTML = '';
    multipleChoiceOptionCounter = 0;
}

function addMultipleChoiceOption(text = '', correct = false) {
    multipleChoiceOptionCounter++;

    const optionId = `mc-option-${multipleChoiceOptionCounter}`;
    const container = document.getElementById('multipleChoiceOptions');
    const optionElement = document.createElement('div');

    optionElement.className = 'multiple-choice-option';
    optionElement.dataset.optionId = optionId;

    optionElement.innerHTML = `
        <input
            type="checkbox"
            id="${optionId}-correct"
            class="multiple-choice-checkbox"
            ${correct ? 'checked' : ''}
        >
        <input
            type="text"
            id="${optionId}-text"
            placeholder="Antwortmöglichkeit"
            value="${escapeHtml(text)}"
        >
        <button
            type="button"
            class="danger small-button"
            onclick="removeMultipleChoiceOption('${optionId}')"
        >
            Entfernen
        </button>
    `;

    container.appendChild(optionElement);
}

function removeMultipleChoiceOption(optionId) {
    const optionElement = document.querySelector(`[data-option-id="${optionId}"]`);

    if (optionElement) {
        optionElement.remove();
    }
}

function collectMultipleChoiceOptions() {
    const optionElements = document.querySelectorAll('#multipleChoiceOptions .multiple-choice-option');
    return Array.from(optionElements)
        .map(optionElement => {
            const optionId = optionElement.dataset.optionId;
            const textInput = document.getElementById(`${optionId}-text`);
            const correctInput = document.getElementById(`${optionId}-correct`);
            return {
                text: textInput.value.trim(),
                correct: correctInput.checked
            };
        })
        .filter(option => option.text);
}

function resetCreateFlashcardForm() {
    document.getElementById('questionInput').value = '';
    document.getElementById('answerInput').value = '';
    document.getElementById('multipleChoiceOptions').innerHTML = '';

    createCardType = 'TEXT';
    multipleChoiceOptionCounter = 0;

    document.getElementById('textAnswerArea').classList.remove('hidden');
    document.getElementById('multipleChoiceArea').classList.add('hidden');
    document.getElementById('answerModeLabel').textContent = 'Antwort';

    const switchButton = document.getElementById('cardTypeToggleButton');

    if (switchButton) {
        switchButton.textContent = 'Zu Multiple Choice wechseln';
    }
}

async function editFlashcard(id) {
    const card = flashcards.find(card => card.id === id);
    if (!card) {
        return;
    }
    const isMultipleChoice = card.type === 'MULTIPLE_CHOICE';
    const updatedCard = isMultipleChoice
        ? await showEditMultipleChoiceModal(card)
        : await showEditFlashcardModal(card);
    if (!updatedCard) {
        return;
    }
    const updateData = isMultipleChoice
        ? {
            question: updatedCard.question,
            answer: null,
            type: 'MULTIPLE_CHOICE',
            options: updatedCard.options
        }
        : {
            question: updatedCard.question,
            answer: updatedCard.answer
        };
    try {
        await FlashcardStore.updateFlashcard(currentSet.id, id, updateData);
        await loadFlashcards();
    } catch (error) {
        console.error(error);
        await showInfoModal(
            'Fehler',
            'Beim Bearbeiten der Karteikarte ist ein Fehler aufgetreten.'
        );
    }
}

async function deleteFlashcard(id) {
    const shouldDelete = await showConfirmModal(
        'Karteikarte löschen',
        'Soll diese Karteikarte wirklich gelöscht werden?',
        'Löschen',
        true
    );

    if (!shouldDelete) {
        return;
    }

    try {
        await FlashcardStore.deleteFlashcard(currentSet.id, id);

        if (currentCard && currentCard.id === id) {
            stopQuiz();
        }

        await loadFlashcards();
    } catch (error) {
        console.error(error);
        await showInfoModal(
            'Fehler',
            'Beim Löschen der Karteikarte ist ein Fehler aufgetreten.'
        );
    }
}

async function deleteAllFlashcards() {
    if (!currentSet) {
        return;
    }

    if (flashcards.length === 0) {
        await showInfoModal(
            'Keine Karteikarten',
            'Es gibt aktuell keine Karteikarten zum Löschen.'
        );
        return;
    }

    const shouldDeleteAll = await showConfirmModal(
        'Alle Karteikarten löschen',
        `Sollen wirklich alle ${flashcards.length} Karteikarten aus "${currentSet.name}" gelöscht werden?`,
        'Alle löschen',
        true
    );

    if (!shouldDeleteAll) {
        return;
    }

    try {
        stopQuiz();
        await FlashcardStore.deleteAllFlashcards(currentSet.id);
        await loadFlashcards();
    } catch (error) {
        console.error(error);
        await showInfoModal(
            'Fehler',
            'Beim Löschen aller Karteikarten ist ein Fehler aufgetreten.'
        );
    }
}

function changeFlashcardSearch(value) {
    flashcardSearchTerm = value;
    Object.keys(folderVisibleCounts).forEach(status => {
        folderVisibleCounts[status] = FOLDER_PAGE_SIZE;
    });
    renderFlashcards();
}

function normalizeSearchText(text) {
    return String(text ?? '').trim().toLocaleLowerCase('de');
}

function updateFlashcardSearchSummary(isSearching, matchCount) {
    const summary = document.getElementById('flashcardSearchSummary');
    if (!summary) {
        return;
    }
    if (!isSearching) {
        summary.classList.add('hidden');
        summary.textContent = '';
        return;
    }
    const term = flashcardSearchTerm.trim();
    summary.textContent = matchCount === 0
        ? `Keine Karten gefunden für „${term}“.`
        : `${matchCount === 1 ? '1 Treffer' : `${matchCount} Treffer`} für „${term}“`;
    summary.classList.remove('hidden');
}

function resetFlashcardSearch() {
    flashcardSearchTerm = '';
    const searchInput = document.getElementById('flashcardSearchInput');
    if (searchInput) {
        searchInput.value = '';
    }
}