function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');

    if (sidebar.classList.contains('hidden')) {
        openSidebar();
    } else {
        closeSidebar();
    }
}

function openSidebar() {
    document.getElementById('sidebar').classList.remove('hidden');
    document.getElementById('sidebarOverlay').classList.remove('hidden');
}

function closeSidebar() {
    document.getElementById('sidebar').classList.add('hidden');
    document.getElementById('sidebarOverlay').classList.add('hidden');
}

function goHomeFromSidebar() {
    closeSidebar();
    showSetMenu();
}

function triggerImportSet() {
    closeSidebar();
    document.getElementById('importSetFileInput').click();
}

async function handleImportSetFile(event) {
    const file = event.target.files[0];

    if (!file) {
        return;
    }

    try {
        const importedSets = await FlashcardStore.importSets(await file.text());
        await loadFlashcardSets();

        if (importedSets.length === 1) {
            await showInfoModal(
                'Import erfolgreich',
                `Das Set "${importedSets[0].name}" wurde erfolgreich importiert.`
            );
            await openFlashcardSet(importedSets[0].id);
        } else {
            await showInfoModal(
                'Import erfolgreich',
                `${importedSets.length} Sets wurden erfolgreich importiert.`
            );
        }
    } catch (error) {
        console.error(error);
        await showInfoModal(
            'Import fehlgeschlagen',
            'Die ausgewählte Datei konnte nicht importiert werden.'
        );
    } finally {
        event.target.value = '';
    }
}

async function showExportSetSelection() {
    closeSidebar();
    await loadFlashcardSets();

    if (flashcardSets.length === 0) {
        await showInfoModal(
            'Keine Sets vorhanden',
            'Es gibt aktuell kein Karteikarten-Set zum Exportieren.'
        );
        return;
    }

    const selectedSetId = await showExportSetModal();

    if (!selectedSetId) {
        return;
    }

    await exportFlashcardSet(selectedSetId);
}

function showExportSetModal() {
    return new Promise(resolve => {
        activeModalResolver = resolve;

        const optionsHtml = flashcardSets
            .map(set => `
                <option value="${escapeHtml(set.id)}">
                    ${escapeHtml(set.name)}
                </option>
            `)
            .join('');

        openModal({
            title: 'Set exportieren',
            bodyHtml: `
                <label for="exportSetSelect">Karteikarten-Set auswählen</label>
                <select id="exportSetSelect" class="select-input">
                    ${optionsHtml}
                </select>
            `,
            actions: `
                <button type="button" class="secondary" onclick="closeModal(null)">
                    Abbrechen
                </button>
                <button type="button" onclick="confirmExportSetModal()">
                    Exportieren
                </button>
            `
        });
    });
}

function confirmExportSetModal() {
    const selectedSetId = document.getElementById('exportSetSelect').value;
    closeModal(selectedSetId);
}

async function exportFlashcardSet(setId) {
    const selectedSet = flashcardSets.find(set => set.id === setId);

    if (!selectedSet) {
        await showInfoModal(
            'Fehler',
            'Das ausgewählte Set wurde nicht gefunden.'
        );
        return;
    }

    await downloadJsonFile(`${createSafeFileName(selectedSet.name)}.json`, selectedSet);
}

async function exportAllFlashcardSets() {
    closeSidebar();
    await loadFlashcardSets();

    if (flashcardSets.length === 0) {
        await showInfoModal(
            'Keine Sets vorhanden',
            'Es gibt aktuell keine Karteikarten-Sets zum Exportieren.'
        );
        return;
    }

    await downloadJsonFile('alle-karteikarten-sets.json', flashcardSets);
}

function createSafeFileName(name) {
    return name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9äöüß]+/gi, '-')
        .replace(/^-+|-+$/g, '') || 'karteikarten-set';
}