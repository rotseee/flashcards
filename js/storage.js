/*
 * Lokale Datenhaltung – ersetzt das Spring-Boot-Backend.
 * Alle Funktionen sind async, damit später ohne Umbau
 * auf eine Cloud-Datenbank gewechselt werden kann.
 */
const FlashcardStore = (() => {
    const STORAGE_KEY = 'flashcardSets';
    const DEFAULT_COLOR = '#4f46e5';
    const VALID_STATUSES = ['UNRATED', 'KNOWN', 'PARTLY_KNOWN', 'UNKNOWN'];
    const RATING_TO_STATUS = {
        known: 'KNOWN',
        partly: 'PARTLY_KNOWN',
        unknown: 'UNKNOWN'
    };

    function generateId() {
        if (window.crypto?.randomUUID) {
            return crypto.randomUUID();
        }
        return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    }

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function loadSets() {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return [];
        }
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    }

    function saveSets(sets) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sets));
    }

    function findSet(sets, setId) {
        const set = sets.find(existingSet => existingSet.id === setId);
        if (!set) {
            throw new Error(`Set nicht gefunden: ${setId}`);
        }
        return set;
    }

    function findCard(set, flashcardId) {
        const card = set.flashcards.find(existingCard => existingCard.id === flashcardId);
        if (!card) {
            throw new Error(`Karteikarte nicht gefunden: ${flashcardId}`);
        }
        return card;
    }

    function normalizeColor(color) {
        const trimmed = typeof color === 'string' ? color.trim() : '';
        return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : DEFAULT_COLOR;
    }

    function normalizeFlashcard(card) {
        const type = card.type === 'MULTIPLE_CHOICE' ? 'MULTIPLE_CHOICE' : 'TEXT';
        const options = type === 'MULTIPLE_CHOICE' && Array.isArray(card.options)
            ? card.options.map(option => ({
                text: String(option?.text ?? ''),
                correct: Boolean(option?.correct)
            }))
            : [];

        return {
            id: card.id || generateId(),
            question: String(card.question ?? ''),
            answer: type === 'TEXT' ? String(card.answer ?? '') : null,
            status: VALID_STATUSES.includes(card.status) ? card.status : 'UNRATED',
            type,
            options
        };
    }

    function prepareImportedSet(rawSet) {
        if (!rawSet || typeof rawSet.name !== 'string' || !rawSet.name.trim()) {
            throw new Error('Der Name des importierten Sets darf nicht leer sein.');
        }
        const flashcards = Array.isArray(rawSet.flashcards) ? rawSet.flashcards : [];
        return {
            id: generateId(),
            name: rawSet.name.trim(),
            color: normalizeColor(rawSet.color),
            flashcards: flashcards.map(card => normalizeFlashcard({ ...card, id: generateId() }))
        };
    }

    return {
        async getAllSets() {
            return clone(loadSets());
        },

        async createSet(name, color) {
            const sets = loadSets();
            const newSet = {
                id: generateId(),
                name: String(name ?? '').trim(),
                color: normalizeColor(color),
                flashcards: []
            };
            sets.push(newSet);
            saveSets(sets);
            return clone(newSet);
        },

        async updateSet(setId, name, color) {
            const trimmedName = String(name ?? '').trim();
            if (!trimmedName) {
                throw new Error('Der Set-Name darf nicht leer sein.');
            }
            const sets = loadSets();
            const set = findSet(sets, setId);
            set.name = trimmedName;
            set.color = normalizeColor(color);
            saveSets(sets);
            return clone(set);
        },

        async deleteSet(setId) {
            const sets = loadSets();
            const remainingSets = sets.filter(set => set.id !== setId);
            if (remainingSets.length === sets.length) {
                throw new Error(`Set nicht gefunden: ${setId}`);
            }
            saveSets(remainingSets);
        },

        async getFlashcards(setId) {
            return clone(findSet(loadSets(), setId).flashcards);
        },

        async createFlashcard(setId, flashcardData) {
            const sets = loadSets();
            const set = findSet(sets, setId);
            const card = normalizeFlashcard({ ...flashcardData, id: generateId(), status: 'UNRATED' });
            set.flashcards.push(card);
            saveSets(sets);
            return clone(card);
        },

        async updateFlashcard(setId, flashcardId, flashcardData) {
            const sets = loadSets();
            const card = findCard(findSet(sets, setId), flashcardId);
            Object.assign(card, normalizeFlashcard({
                ...card,
                question: flashcardData.question ?? card.question,
                answer: flashcardData.answer !== undefined ? flashcardData.answer : card.answer,
                type: flashcardData.type ?? card.type,
                options: flashcardData.options ?? card.options,
                status: card.status
            }));
            saveSets(sets);
            return clone(card);
        },

        async deleteFlashcard(setId, flashcardId) {
            const sets = loadSets();
            const set = findSet(sets, setId);
            findCard(set, flashcardId);
            set.flashcards = set.flashcards.filter(card => card.id !== flashcardId);
            saveSets(sets);
        },

        async deleteAllFlashcards(setId) {
            const sets = loadSets();
            findSet(sets, setId).flashcards = [];
            saveSets(sets);
        },

        async rateFlashcard(setId, flashcardId, rating) {
            const status = RATING_TO_STATUS[rating];
            if (!status) {
                throw new Error(`Unbekannte Bewertung: ${rating}`);
            }
            const sets = loadSets();
            const card = findCard(findSet(sets, setId), flashcardId);
            card.status = status;
            saveSets(sets);
            return clone(card);
        },

        // Akzeptiert ein einzelnes Set ODER ein Array (z. B. die alte flashcard-sets.json)
        async importSets(jsonText) {
            const parsed = JSON.parse(jsonText);
            const rawSets = Array.isArray(parsed) ? parsed : [parsed];
            if (rawSets.length === 0) {
                throw new Error('Die Datei enthält keine Sets.');
            }
            const importedSets = rawSets.map(prepareImportedSet);
            const sets = loadSets();
            sets.push(...importedSets);
            saveSets(sets);
            return clone(importedSets);
        },

        async requestPersistentStorage() {
            try {
                if (navigator.storage?.persist) {
                    return await navigator.storage.persist();
                }
            } catch (error) {
                console.warn('Persistenter Speicher nicht verfügbar:', error);
            }
            return false;
        }
    };
})();