const THEME_STORAGE_KEY = 'flashcardAppTheme';

function initializeTheme() {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);

    if (savedTheme === 'dark') {
        enableDarkMode();
        return;
    }

    enableLightMode();
}

function toggleTheme() {
    const isDarkMode = document.body.classList.contains('dark-mode');

    if (isDarkMode) {
        enableLightMode();
    } else {
        enableDarkMode();
    }
}

function enableDarkMode() {
    document.body.classList.add('dark-mode');
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    updateThemeToggleButton(true);
}

function enableLightMode() {
    document.body.classList.remove('dark-mode');
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    updateThemeToggleButton(false);
}

function updateThemeToggleButton(isDarkMode) {
    const themeToggleButton = document.getElementById('themeToggleButton');

    if (!themeToggleButton) {
        return;
    }

    themeToggleButton.textContent = isDarkMode ? '☀️' : '🌙';

    themeToggleButton.setAttribute(
        'aria-label',
        isDarkMode ? 'Whitemode aktivieren' : 'Darkmode aktivieren'
    );

    themeToggleButton.setAttribute(
        'title',
        isDarkMode ? 'Whitemode aktivieren' : 'Darkmode aktivieren'
    );
}