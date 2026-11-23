/**
 * CONFIGURATION
 * Google Sheet hosted on the Biblioteka Google account ("Anyone with the link" -> Viewer).
 */
const SHEET_ID = '1zl6_bYFixtMKgmQr2JdjEunpFzvxB3pNQCYJPX8Jw2A';

/**
 * Separate Google Sheet tabs for Polish and Foreign ("Światowa") authors.
 */
const CATALOG_TABS = {
    polish: {
        gid: '1517421410', // Polska1
        label: 'Spis książek polskich autorów',
    },
    foreign: {
        gid: '1647123130', // Swiatowa 1
        label: 'Spis książek zagranicznych autorów',
    },
};

// Elements
const bookListElement = document.getElementById('bookList');
const searchInput = document.getElementById('searchInput');
const loadingElement = document.getElementById('loading');
const errorElement = document.getElementById('error');
const bookCountElement = document.getElementById('bookCount');
const catalogPanel = document.getElementById('catalog-panel');
const tabButtons = Array.from(document.querySelectorAll('.tab-btn'));

const catalogs = {
    polish: [],
    foreign: [],
};
let activeCatalogKey = 'polish';

/**
 * Builds the CSV export URL for a specific Google Sheet tab gid.
 */
function buildSheetUrl(gid) {
    const base = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv`;
    return gid !== undefined && gid !== null && gid !== '' ? `${base}&gid=${encodeURIComponent(gid)}` : base;
}

/**
 * Parses an RFC-4180 CSV string into a 2D array of cell strings.
 */
function parseCSVRows(csvText) {
    const rows = [];
    let currentRow = [];
    let currentField = '';
    let inQuotes = false;

    for (let i = 0; i < csvText.length; i++) {
        const char = csvText[i];

        if (inQuotes) {
            if (char === '"') {
                if (csvText[i + 1] === '"') {
                    currentField += '"';
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                currentField += char;
            }
            continue;
        }

        if (char === '"') {
            inQuotes = true;
        } else if (char === ',') {
            currentRow.push(currentField.trim());
            currentField = '';
        } else if (char === '\r') {
            if (csvText[i + 1] === '\n') i++;
            currentRow.push(currentField.trim());
            rows.push(currentRow);
            currentRow = [];
            currentField = '';
        } else if (char === '\n') {
            currentRow.push(currentField.trim());
            rows.push(currentRow);
            currentRow = [];
            currentField = '';
        } else {
            currentField += char;
        }
    }

    if (currentField.length > 0 || currentRow.length > 0) {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
    }

    return rows;
}

/**
 * Normalizes a string for diacritic-insensitive matching and header detection.
 */
function normalizeString(str) {
    return (str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/ł/g, 'l')
        .replace(/Ł/g, 'l');
}

/**
 * Detects header row and column indices across the different sheet layouts.
 */
function detectColumns(rows) {
    const defaultMapping = {
        dataStartIndex: 0,
        nr: 0,
        lastName: 1,
        firstName: 2,
        title: 3,
        year: 4,
    };

    const searchLimit = Math.min(3, rows.length);
    for (let r = 0; r < searchLimit; r++) {
        const normalizedRow = rows[r].map(normalizeString);
        const hasTitle = normalizedRow.some(cell => cell === 'tytul');
        const hasLastName = normalizedRow.some(cell => cell === 'nazwisko');

        if (hasTitle || hasLastName) {
            const findCol = (names, fallback) => {
                const idx = normalizedRow.findIndex(cell => names.includes(cell));
                return idx !== -1 ? idx : fallback;
            };

            return {
                dataStartIndex: r + 1,
                nr: findCol(['nr.', 'nr', 'numer'], 0),
                lastName: findCol(['nazwisko'], 1),
                firstName: findCol(['imie'], 2),
                title: findCol(['tytul'], 3),
                year: findCol(['rok wydania', 'wydania', 'rok'], 4),
            };
        }
    }

    // Fallback for headerless sheets (e.g. `Swiatowa 1` with only `AUTOR` in row 1)
    if (rows.length > 0 && normalizeString(rows[0][1]) === 'autor') {
        return { ...defaultMapping, dataStartIndex: 1 };
    }

    return defaultMapping;
}

/**
 * Converts CSV text from a single tab into normalized, sorted book objects.
 */
function parseBooksFromCSV(csvText) {
    const rows = parseCSVRows(csvText);
    if (rows.length === 0) return [];

    const cols = detectColumns(rows);
    const parsed = [];

    for (let i = cols.dataStartIndex; i < rows.length; i++) {
        const row = rows[i];
        const nr = row[cols.nr] || '';
        const lastName = row[cols.lastName] || '';
        const firstName = row[cols.firstName] || '';
        const title = row[cols.title] || '';
        const year = row[cols.year] || '';

        if (!title && !lastName && !firstName) continue;

        const searchText = normalizeString(`${nr} ${lastName} ${firstName} ${lastName} ${title}`);
        parsed.push({
            nr,
            lastName,
            firstName,
            title: title || 'Nieznany tytuł',
            year,
            searchText,
        });
    }

    parsed.sort((a, b) => {
        const nameA = `${a.lastName} ${a.firstName}`.trim();
        const nameB = `${b.lastName} ${b.firstName}`.trim();
        const authorCmp = nameA.localeCompare(nameB, 'pl', { sensitivity: 'base' });
        return authorCmp !== 0 ? authorCmp : a.title.localeCompare(b.title, 'pl', { sensitivity: 'base' });
    });

    return parsed;
}

/**
 * Renders the filtered list of books for the active catalog using safe DOM APIs.
 */
function renderBooks(filteredBooks, totalCount) {
    bookListElement.replaceChildren();

    if (bookCountElement) {
        bookCountElement.textContent = totalCount > 0
            ? (filteredBooks.length === totalCount
                ? `Pozycji: ${totalCount.toLocaleString('pl-PL')}`
                : `Znaleziono: ${filteredBooks.length.toLocaleString('pl-PL')} z ${totalCount.toLocaleString('pl-PL')}`)
            : '';
    }

    if (filteredBooks.length === 0) {
        const emptyMsg = document.createElement('p');
        emptyMsg.style.textAlign = 'center';
        emptyMsg.style.color = '#888';
        emptyMsg.style.padding = '20px';
        emptyMsg.textContent = 'Nie znaleziono książek pasujących do wyszukiwania.';
        bookListElement.appendChild(emptyMsg);
        return;
    }

    const fragment = document.createDocumentFragment();

    filteredBooks.forEach(book => {
        const card = document.createElement('div');
        card.className = 'book-card';

        const nrSpan = document.createElement('span');
        nrSpan.className = 'book-nr';
        nrSpan.textContent = book.nr;

        const authorSpan = document.createElement('span');
        authorSpan.className = 'book-author-col';
        authorSpan.textContent = `${book.lastName} ${book.firstName}`.trim();

        const titleSpan = document.createElement('span');
        titleSpan.className = 'book-title-col';
        titleSpan.textContent = book.title;

        if (book.year) {
            const yearSpan = document.createElement('span');
            yearSpan.className = 'book-year';
            yearSpan.textContent = `(${book.year})`;
            titleSpan.appendChild(document.createTextNode(' '));
            titleSpan.appendChild(yearSpan);
        }

        card.append(nrSpan, authorSpan, titleSpan);
        fragment.appendChild(card);
    });

    bookListElement.appendChild(fragment);
}

/**
 * Applies the current search input against the active catalog tab and renders it.
 */
function renderActiveCatalog() {
    const activeBooks = catalogs[activeCatalogKey] || [];
    const query = normalizeString(searchInput.value).trim();

    if (!query) {
        renderBooks(activeBooks, activeBooks.length);
        return;
    }

    const terms = query.split(/\s+/);
    const filtered = activeBooks.filter(book =>
        terms.every(term => book.searchText.includes(term))
    );
    renderBooks(filtered, activeBooks.length);
}

/**
 * Switches the active tab (`polish` or `foreign`) and updates ARIA state + view.
 */
function setActiveTab(catalogKey) {
    if (!CATALOG_TABS[catalogKey]) return;
    activeCatalogKey = catalogKey;

    tabButtons.forEach(btn => {
        const isActive = btn.dataset.catalog === catalogKey;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', String(isActive));
        if (isActive && catalogPanel) {
            catalogPanel.setAttribute('aria-labelledby', btn.id);
        }
    });

    renderActiveCatalog();
}

/**
 * Fetches both catalog tabs in parallel from Google Sheets and initializes the view.
 */
async function init() {
    try {
        const entries = await Promise.all(
            Object.entries(CATALOG_TABS).map(async ([key, tab]) => {
                const response = await fetch(buildSheetUrl(tab.gid));
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status} (${tab.label})`);
                }
                const csvText = await response.text();
                return [key, parseBooksFromCSV(csvText)];
            })
        );

        entries.forEach(([key, parsedBooks]) => {
            catalogs[key] = parsedBooks;
        });

        loadingElement.style.display = 'none';
        setActiveTab(activeCatalogKey);
    } catch (err) {
        console.error('Error fetching or parsing data:', err);
        loadingElement.style.display = 'none';
        errorElement.style.display = 'block';
        errorElement.textContent = `Nie udało się załadować katalogu: ${err.message}`;
    }
}

tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        setActiveTab(btn.dataset.catalog);
    });
});

searchInput.addEventListener('input', renderActiveCatalog);

init();
