const WEIGHTED_QUIZ_WEIGHTS = {
    UNKNOWN: 50,
    PARTLY_KNOWN: 30,
    KNOWN: 20
};

let flashcards = [];
let flashcardSets = [];
let createCardType = 'TEXT';
let multipleChoiceOptionCounter = 0;
let currentSet = null;
let currentCard = null;
let currentQuizCards = [];
let currentQuizIndex = 0;
let answerVisible = false;
let flashcardSearchTerm = '';
let activeModalResolver = null;

const STATUS_CONFIG = {
    UNRATED: {
        label: 'Unbearbeitet',
        listId: 'unratedList',
        countId: 'unratedCount'
    },
    KNOWN: {
        label: 'Gewusst',
        listId: 'knownList',
        countId: 'knownCount'
    },
    PARTLY_KNOWN: {
        label: 'Teilweise gewusst',
        listId: 'partlyKnownList',
        countId: 'partlyKnownCount'
    },
    UNKNOWN: {
        label: 'Nicht gewusst',
        listId: 'unknownList',
        countId: 'unknownCount'
    }
};

const FOLDER_PAGE_SIZE = 5;

const folderVisibleCounts = {
    UNRATED: FOLDER_PAGE_SIZE,
    KNOWN: FOLDER_PAGE_SIZE,
    PARTLY_KNOWN: FOLDER_PAGE_SIZE,
    UNKNOWN: FOLDER_PAGE_SIZE
};

const folderSortModes = {
    UNRATED: 'newest',
    KNOWN: 'newest',
    PARTLY_KNOWN: 'newest',
    UNKNOWN: 'newest'
};