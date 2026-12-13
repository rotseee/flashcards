const CURRENT_SET_STORAGE_KEY = 'currentFlashcardSetId';

async function loadFlashcardSets() {
    try {
        flashcardSets = await FlashcardStore.getAllSets();
        renderFlashcardSets();
    } catch (error) {
        console.error(error);
        await showInfoModal(
            'Fehler',
            'Beim Laden der Karteikarten-Sets ist ein Fehler aufgetreten.'
        );
    }
}

function renderFlashcardSets() {
    const setList = document.getElementById('setList');
    setList.innerHTML = '';

    if (flashcardSets.length === 0) {
        setList.innerHTML = '<p class="folder-empty">Noch keine Karteikarten-Sets vorhanden.</p>';
        return;
    }

    flashcardSets.forEach(set => {
        const progress = calculateSetProgress(set);
        const setCard = document.createElement('div');

        setCard.className = 'set-card';
        setCard.style.setProperty('--set-color', set.color || '#4f46e5');
        setCard.onclick = () => openFlashcardSet(set.id);

        setCard.innerHTML = `
            <div class="set-color-strip"></div>
            <div class="set-card-content">
                <div class="set-card-header">
                    <h3>${escapeHtml(set.name)}</h3>
                    <div class="set-card-actions">
                        <button
                            type="button"
                            class="secondary small-button"
                            onclick="editFlashcardSet(event, '${set.id}')"
                        >
                            Bearbeiten
                        </button>
                        <button
                            type="button"
                            class="danger small-button"
                            onclick="deleteFlashcardSet(event, '${set.id}')"
                        >
                            Set löschen
                        </button>
                    </div>
                </div>
                <div class="set-progress">
                    ${progress}% gelernt
                </div>
                <p>${set.flashcards.length === 1 ? '1 Karte' : `${set.flashcards.length} Karten`}</p>
            </div>
        `;

        setList.appendChild(setCard);
    });
}

function calculateSetProgress(set) {
    const totalCards = set.flashcards?.length ?? 0;

    if (totalCards === 0) {
        return 0;
    }

    const knownCards = set.flashcards.filter(
        card => card.status === 'KNOWN'
    ).length;

    return Math.round((knownCards / totalCards) * 100);
}

async function createFlashcardSet() {
    const setData = await showSetFormModal(
        'Neues Karteikarten-Set',
        '',
        '#4f46e5',
        'Erstellen'
    );

    if (!setData) {
        return;
    }

    try {
        const createdSet = await FlashcardStore.createSet(setData.name, setData.color);
        flashcardSets.push(createdSet);
        await openFlashcardSet(createdSet.id);
    } catch (error) {
        console.error(error);
        await showInfoModal(
            'Fehler',
            'Beim Erstellen des Karteikarten-Sets ist ein Fehler aufgetreten.'
        );
    }
}

async function openFlashcardSet(setId) {
    currentSet = flashcardSets.find(set => set.id === setId);
    if (!currentSet) {
        await showInfoModal(
            'Fehler',
            'Karteikarten-Set wurde nicht gefunden.'
        );
        return;
    }
    localStorage.setItem(CURRENT_SET_STORAGE_KEY, setId);
    resetFlashcardSearch();
    document.getElementById('setMenuView').classList.add('hidden');
    document.getElementById('flashcardAppView').classList.remove('hidden');
    document.getElementById('currentSetName').textContent = currentSet.name;
    await loadFlashcards();
}

function showSetMenu() {
    stopQuiz();
    localStorage.removeItem(CURRENT_SET_STORAGE_KEY);

    currentSet = null;
    flashcards = [];

    document.getElementById('flashcardAppView').classList.add('hidden');
    document.getElementById('setMenuView').classList.remove('hidden');
    document.getElementById('currentSetName').textContent = 'Wähle ein Karteikarten-Set aus';

    loadFlashcardSets();
}

async function deleteFlashcardSet(event, setId) {
    event.stopPropagation();

    const set = flashcardSets.find(set => set.id === setId);

    if (!set) {
        return;
    }

    const shouldDelete = await showConfirmModal(
        'Set löschen',
        `Soll das Karteikarten-Set "${set.name}" wirklich gelöscht werden? Alle enthaltenen Karten werden ebenfalls gelöscht.`,
        'Set löschen',
        true
    );

    if (!shouldDelete) {
        return;
    }

    try {
        await FlashcardStore.deleteSet(setId);

        if (currentSet && currentSet.id === setId) {
            currentSet = null;
            flashcards = [];
            stopQuiz();
        }

        await loadFlashcardSets();
    } catch (error) {
        console.error(error);
        await showInfoModal(
            'Fehler',
            'Beim Löschen des Karteikarten-Sets ist ein Fehler aufgetreten.'
        );
    }
}

async function restoreLastOpenedSet() {
    const lastSetId = localStorage.getItem(CURRENT_SET_STORAGE_KEY);

    if (!lastSetId) {
        return false;
    }

    const setExists = flashcardSets.some(set => set.id === lastSetId);

    if (!setExists) {
        localStorage.removeItem(CURRENT_SET_STORAGE_KEY);
        return false;
    }

    await openFlashcardSet(lastSetId);
    return true;
}

async function editFlashcardSet(event, setId) {
    event.stopPropagation();

    const set = flashcardSets.find(set => set.id === setId);

    if (!set) {
        return;
    }

    const updatedSetData = await showSetFormModal(
        'Set bearbeiten',
        set.name,
        set.color || '#4f46e5',
        'Speichern'
    );

    if (!updatedSetData) {
        return;
    }

    try {
        const updatedSet = await FlashcardStore.updateSet(
            setId,
            updatedSetData.name,
            updatedSetData.color
        );

        flashcardSets = flashcardSets.map(existingSet => {
            if (existingSet.id === updatedSet.id) {
                return {
                    ...existingSet,
                    name: updatedSet.name,
                    color: updatedSet.color
                };
            }
            return existingSet;
        });

        if (currentSet && currentSet.id === updatedSet.id) {
            currentSet.name = updatedSet.name;
            currentSet.color = updatedSet.color;
            document.getElementById('currentSetName').textContent = updatedSet.name;
        }

        renderFlashcardSets();
    } catch (error) {
        console.error(error);
        await showInfoModal(
            'Fehler',
            'Beim Bearbeiten des Sets ist ein Fehler aufgetreten.'
        );
    }
}