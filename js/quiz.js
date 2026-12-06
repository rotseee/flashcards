function startFolderQuiz(status) {
    const cardsInFolder = flashcards.filter(card => card.status === status);

    if (cardsInFolder.length === 0) {
        showInfoModal(
            'Keine Karteikarten',
            `Im Ordner "${getStatusLabel(status)}" gibt es keine Karteikarten.`
        );
        return;
    }

    currentQuizCards = shuffleArray([...cardsInFolder]);
    currentQuizIndex = 0;
    currentCard = currentQuizCards[currentQuizIndex];
    answerVisible = false;

    document.getElementById('quizSection').classList.remove('hidden');
    document.getElementById('quizTitle').textContent = `Abfrage: ${getStatusLabel(status)}`;

    renderCurrentQuizCard();

    document.getElementById('quizSection').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

async function startWeightedSetQuiz() {
    if (!currentSet) {
        return;
    }

    if (flashcards.length === 0) {
        await showInfoModal(
            'Keine Karteikarten',
            'In diesem Set gibt es noch keine Karteikarten.'
        );
        return;
    }

    currentQuizCards = buildWeightedQuizCards();
    currentQuizIndex = 0;
    currentCard = currentQuizCards[currentQuizIndex];
    answerVisible = false;

    document.getElementById('quizSection').classList.remove('hidden');
    document.getElementById('quizTitle').textContent = 'Abfrage: Gesamtes Set';

    renderCurrentQuizCard();

    document.getElementById('quizSection').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

function buildWeightedQuizCards() {
    const unratedCards = shuffleArray(
        flashcards.filter(card => card.status === 'UNRATED')
    );

    const groupedCards = {
        UNKNOWN: shuffleArray(flashcards.filter(card => card.status === 'UNKNOWN')),
        PARTLY_KNOWN: shuffleArray(flashcards.filter(card => card.status === 'PARTLY_KNOWN')),
        KNOWN: shuffleArray(flashcards.filter(card => card.status === 'KNOWN'))
    };

    const weightedCards = [];

    while (hasRemainingWeightedCards(groupedCards)) {
        const selectedStatus = pickWeightedStatus(groupedCards);

        if (!selectedStatus) {
            break;
        }

        weightedCards.push(groupedCards[selectedStatus].pop());
    }

    return [
        ...unratedCards,
        ...weightedCards
    ];
}

function hasRemainingWeightedCards(groupedCards) {
    return Object.values(groupedCards).some(cards => cards.length > 0);
}

function pickWeightedStatus(groupedCards) {
    const availableStatuses = Object.keys(WEIGHTED_QUIZ_WEIGHTS)
        .filter(status => groupedCards[status].length > 0);

    if (availableStatuses.length === 0) {
        return null;
    }

    const totalWeight = availableStatuses.reduce((sum, status) => {
        return sum + WEIGHTED_QUIZ_WEIGHTS[status];
    }, 0);

    let randomValue = Math.random() * totalWeight;

    for (const status of availableStatuses) {
        randomValue -= WEIGHTED_QUIZ_WEIGHTS[status];

        if (randomValue <= 0) {
            return status;
        }
    }

    return availableStatuses[availableStatuses.length - 1];
}

function renderCurrentQuizCard() {
    const quizArea = document.getElementById('quizArea');

    if (!currentCard) {
        quizArea.innerHTML = '<p>Keine Karteikarte aktiv.</p>';
        return;
    }

    const answerHtml = currentCard.type === 'MULTIPLE_CHOICE'
        ? renderQuizOptions(currentCard, answerVisible)
        : renderTextQuizAnswer(currentCard, answerVisible);

    quizArea.innerHTML = `
        <p class="quiz-progress">
            Karte ${currentQuizIndex + 1} von ${currentQuizCards.length}
        </p>
        <strong>Frage:</strong>
        <div class="quiz-question">
            ${escapeHtml(currentCard.question)}
        </div>
        ${answerHtml}
    `;
}

function renderTextQuizAnswer(card, revealSolution) {
    if (!revealSolution) {
        return '<p class="quiz-hint">Tippe auf „Antwort anzeigen“, um die Lösung zu sehen.</p>';
    }

    return `
        <div class="quiz-answer">
            <strong>Antwort:</strong>
            <p>${escapeHtml(card.answer)}</p>
        </div>
    `;
}

function renderQuizOptions(card, revealSolution) {
    const optionsHtml = card.options
        .map(option => {
            let stateClass = '';

            if (revealSolution) {
                stateClass = option.correct ? 'quiz-option-correct' : 'quiz-option-dimmed';
            }

            return `
                <li class="quiz-option ${stateClass}">
                    <span>${escapeHtml(option.text)}</span>
                    ${revealSolution && option.correct ? '<span class="quiz-option-badge">✓ richtig</span>' : ''}
                </li>
            `;
        })
        .join('');

    const hintHtml = revealSolution
        ? ''
        : '<p class="quiz-hint">Überlege dir die richtige(n) Antwort(en) und tippe dann auf „Antwort anzeigen“.</p>';

    return `
        <div class="quiz-answer">
            <strong>Antwortmöglichkeiten:</strong>
            <ul class="quiz-options">
                ${optionsHtml}
            </ul>
            ${hintHtml}
        </div>
    `;
}

function showAnswer() {
    if (!currentCard) {
        showInfoModal(
            'Keine aktive Abfrage',
            'Starte zuerst eine Abfrage.'
        );
        return;
    }

    answerVisible = true;
    renderCurrentQuizCard();
}

async function rateCurrentCard(rating) {
    if (!currentCard) {
        await showInfoModal(
            'Keine Karteikarte',
            'Es ist aktuell keine Karteikarte aktiv.'
        );
        return;
    }

    try {
        await FlashcardStore.rateFlashcard(currentSet.id, currentCard.id, rating);
        await loadFlashcards();
        showNextQuizCard();
    } catch (error) {
        console.error(error);
        await showInfoModal(
            'Fehler',
            'Beim Bewerten der Karteikarte ist ein Fehler aufgetreten.'
        );
    }
}

function showNextQuizCard() {
    currentQuizIndex++;

    if (currentQuizIndex >= currentQuizCards.length) {
        currentCard = null;
        currentQuizCards = [];
        currentQuizIndex = 0;
        answerVisible = false;
        document.getElementById('quizArea').innerHTML = '<p>Die Abfrage ist beendet.</p>';
        return;
    }

    currentCard = currentQuizCards[currentQuizIndex];
    answerVisible = false;
    renderCurrentQuizCard();
}

function stopQuiz() {
    currentCard = null;
    currentQuizCards = [];
    currentQuizIndex = 0;
    answerVisible = false;

    document.getElementById('quizSection').classList.add('hidden');
    document.getElementById('quizArea').innerHTML = '';
}