function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text ?? '';
    return div.innerHTML;
}

function getStatusLabel(status) {
    return STATUS_CONFIG[status]?.label ?? 'Unbekannt';
}

function shuffleArray(array) {
    for (let index = array.length - 1; index > 0; index--) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [array[index], array[randomIndex]] = [array[randomIndex], array[index]];
    }
    return array;
}

/*
 * iPhone: öffnet das Teilen-Menü ("In Dateien sichern", AirDrop, ...).
 * PC: normaler Download.
 */
async function downloadJsonFile(fileName, data) {
    const file = new File(
        [JSON.stringify(data, null, 2)],
        fileName,
        { type: 'application/json' }
    );
    const isTouchDevice = navigator.maxTouchPoints > 0;

    if (isTouchDevice && navigator.canShare?.({ files: [file] })) {
        try {
            await navigator.share({ files: [file], title: fileName });
            return;
        } catch (error) {
            if (error.name === 'AbortError') {
                return;
            }
            // Bei anderen Fehlern auf normalen Download zurückfallen
        }
    }

    const downloadUrl = URL.createObjectURL(file);
    const downloadLink = document.createElement('a');
    downloadLink.href = downloadUrl;
    downloadLink.download = fileName;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
}