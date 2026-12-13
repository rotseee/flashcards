function initializeModalEvents() {
    document.getElementById('modalOverlay').addEventListener('click', event => {
        if (event.target.id === 'modalOverlay') {
            closeModal(null);
        }
    });

    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') {
            return;
        }

        const modalIsOpen = !document
            .getElementById('modalOverlay')
            .classList
            .contains('hidden');

        if (modalIsOpen) {
            closeModal(null);
        }
    });
}

function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
        return;
    }

    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(error => {
            console.error('Service Worker konnte nicht registriert werden:', error);
        });
    });
}

async function initializeApp() {
    registerServiceWorker();
    FlashcardStore.requestPersistentStorage();
    initializeModalEvents();
    initializeTheme();
    initializeMarkdownToolbars();
    await loadFlashcardSets();
    await restoreLastOpenedSet();
}

initializeApp();