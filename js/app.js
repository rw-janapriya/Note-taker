import { fetchNotes, createNote, updateNote, deleteNote, permanentDeleteNote, restoreNote } from './api.js';

document.addEventListener('DOMContentLoaded', async () => {
    const notesGrid = document.getElementById('notes-grid');
    const btnNewNote = document.getElementById('btn-new-note');
    const modal = document.getElementById('note-modal');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const btnCancelNote = document.getElementById('btn-cancel-note');
    const btnSaveNote = document.getElementById('btn-save-note');
    const titleInput = document.getElementById('note-title-input');
    const bodyInput = document.getElementById('note-body-input');
    const themeToggle = document.getElementById('theme-toggle');

    // Navigation elements
    const navAllNotes = document.getElementById('nav-all-notes');
    const navTrash = document.getElementById('nav-trash');

    // View state
    let currentView = 'all'; // 'all' or 'trash'

    // Dictation and Export elements
    const btnDictate = document.getElementById('btn-dictate-note');

    const exportDropdownContainer = document.getElementById('export-dropdown-container');
    const btnExport = document.getElementById('btn-export-note');
    const exportMenu = document.getElementById('export-menu');
    const exportItems = document.querySelectorAll('.dropdown-item');
    const btnSaveAs = document.getElementById('btn-save-as');


    // Font Editing Elements
    const fontDropdownRoot = document.getElementById('font-dropdown-root');
    const btnFontEdit = document.getElementById('btn-font-edit');
    const inputFontSizeNum = document.getElementById('input-font-size-num');
    const selectFontFamilySys = document.getElementById('select-font-family-sys');

    // Integrations & Meetings elements
    const btnRecordMeeting = document.getElementById('btn-record-meeting');
    const btnCalendar = document.getElementById('btn-calendar');
    const meetingSetupModal = document.getElementById('meeting-setup-modal');

    const btnCloseMeetingSetup = document.getElementById('btn-close-meeting-setup');
    const btnCancelMeeting = document.getElementById('btn-cancel-meeting');
    const btnStartRecording = document.getElementById('btn-start-recording');
    const meetingTopicInput = document.getElementById('meeting-topic');
    const meetingParticipantsInput = document.getElementById('meeting-participants');

    // Active Recording elements
    const activeRecordingModal = document.getElementById('active-recording-modal');
    const btnStopRecording = document.getElementById('btn-stop-recording');
    const activeMeetingTitle = document.getElementById('active-meeting-title');
    const activeMeetingTime = document.getElementById('active-meeting-time');
    const activeMeetingParticipants = document.getElementById('active-meeting-participants');
    const liveTranscriptContainer = document.getElementById('live-transcript-container');
    const vadIndicator = document.getElementById('vad-indicator');
    const speakerSelectorContainer = document.getElementById('speaker-selector-container');
    const sidebar = document.getElementById('sidebar');
    const btnToggleSidebar = document.getElementById('btn-toggle-sidebar');
    const calendarModal = document.getElementById('calendar-modal');
    const btnCloseCalendar = document.getElementById('btn-close-calendar');
    const calendarDaysGrid = document.getElementById('calendar-days');
    const calendarCurrentMonth = document.getElementById('calendar-current-month');
    const btnPrevMonth = document.getElementById('btn-prev-month');
    const btnNextMonth = document.getElementById('btn-next-month');
    const btnImportICS = document.getElementById('btn-import-ics');
    const icsFileInput = document.getElementById('ics-file-input');
    const btnTestMic = document.getElementById('btn-test-mic');
    const btnTestSystem = document.getElementById('btn-test-system');
    const btnConnectMic = document.getElementById('btn-connect-mic');
    const btnConnectSystem = document.getElementById('btn-connect-system');
    const micLevelBar = document.getElementById('mic-level-bar');
    const systemLevelBar = document.getElementById('system-level-bar');
    const micStatusDot = document.getElementById('mic-status-dot');
    const systemStatusDot = document.getElementById('system-status-dot');
    const captureInstructions = document.getElementById('capture-instructions');
    const recordingStatus = document.getElementById('recording-status');
    const activeAudioSource = document.getElementById('active-audio-source');
    const transcriptionStatusDot = document.getElementById('transcription-status-dot');
    const liveSummaryContainer = document.getElementById('live-summary-container');


    let currentEditingId = null;
    let isLoggedIn = true; // Set to true by default since login is removed
    let isMeetingRecording = false;
    let meetingTranscript = '';
    let meetingInterval = null;
    let mediaRecorder = null;
    let audioChunks = [];

    // Calendar State
    let calendarDate = new Date();
    let importedEvents = []; // To store events from .ics

    // Speaker Identification State
    let participantsList = [];
    let currentSpeaker = 'Me'; // Default
    let lastSpeakerInTranscript = null;
    let interimElement = null; // Track the element showing interim results

    // Shared Audio State
    let sharedAudioContext = null;
    let activeMicStream = null;
    let activeSystemStream = null;
    let visualizerAnimationId = null;

    function getSharedAudioContext() {
        if (!sharedAudioContext) {
            sharedAudioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (sharedAudioContext.state === 'suspended') {
            sharedAudioContext.resume();
        }
        return sharedAudioContext;
    }

    // Speech Recognition Setup
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;
    let isListening = false;
    
    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
            isListening = true;
            btnDictate.classList.add('listening');
            if (transcriptionStatusDot) transcriptionStatusDot.style.background = '#2ecc71';
        };

        recognition.onresult = (event) => {
            let interimTranscript = '';
            let finalTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                } else {
                    interimTranscript += event.results[i][0].transcript;
                }
            }
            
            if (finalTranscript) {
                const activeEl = document.activeElement;
                if (activeEl === titleInput) {
                    titleInput.value += (titleInput.value ? ' ' : '') + finalTranscript;
                } else {
                    bodyInput.value += (bodyInput.value ? ' ' : '') + finalTranscript;
                    bodyInput.scrollTop = bodyInput.scrollHeight;
                }
            }
        };

        recognition.onerror = (event) => {
            console.error("Speech recognition error:", event.error);
            if (transcriptionStatusDot) transcriptionStatusDot.style.background = '#e74c3c';
            
            let errMsg = `Transcription Error: ${event.error}`;
            if (event.error === 'network') errMsg = "Transcription Network Error. Check your internet connection.";
            if (event.error === 'not-allowed') errMsg = "Microphone Permission Denied for Transcription.";
            if (event.error === 'service-not-allowed') {
                errMsg = "Speech Service Not Allowed (Check browser settings). This often means the Web Speech API service (Google Cloud) is unavailable or blocked.";
                if (!isMeetingRecording) {
                    alert("Web Speech API service unavailable. Please check your browser settings or try again later.");
                }
            }
            
            if (isMeetingRecording) {
                const errDiv = document.createElement('div');
                errDiv.style.color = 'var(--danger)';
                errDiv.style.fontWeight = 'bold';
                errDiv.textContent = `[System]: ${errMsg}`;
                liveTranscriptContainer.appendChild(errDiv);
            } else {
                alert(errMsg);
            }
            stopDictation();
        };

        recognition.onend = () => {
            if (isMeetingRecording) {
                if (transcriptionStatusDot) transcriptionStatusDot.style.background = '#ccc';
                // Handled in specialized meeting onend logic below
            } else {
                if (transcriptionStatusDot) transcriptionStatusDot.style.background = '#ccc';
                stopDictation();
            }
        };
    } else {
        btnDictate.style.display = 'none'; // Hide if not supported
        console.warn("Speech Recognition API not supported in this browser.");
    }

    function toggleDictation() {
        if (!recognition) return;
        if (isListening) {
            stopDictation();
        } else {
            startDictation();
        }
    }

    function startDictation() {
        if (!recognition) return;
        try {
            // Check if already listening to avoid DOMException
            if (isListening) return;
            recognition.start();
            console.log("Speech recognition started");
        } catch(e) {
            console.error("Could not start recognition:", e);
            // If already started, just sync the state
            if (e.name === 'InvalidStateError') {
                isListening = true;
                btnDictate.classList.add('listening');
            }
        }
    }

    function stopDictation() {
        if (!recognition) return;
        isListening = false;
        btnDictate.classList.remove('listening');
        try {
            recognition.stop();
        } catch(e) {}
    }



    async function cleanOldTrash(notes) {
        const fortyDaysInMs = 40 * 24 * 60 * 60 * 1000;
        const now = new Date().getTime();
        
        for (const note of notes) {
            if (note.isDeleted && note.deletedAt) {
                const deletedTime = new Date(note.deletedAt).getTime();
                if (now - deletedTime > fortyDaysInMs) {
                    await permanentDeleteNote(note.id);
                }
            }
        }
    }

    async function loadNotes() {
        notesGrid.innerHTML = '<div class="loading"><i class="ph ph-spinner ph-spin" style="font-size: 24px; margin-bottom: 8px; display: block;"></i> Loading notes...</div>';
        try {
            const notes = await fetchNotes();
            renderNotes(notes);
        } catch (error) {
            notesGrid.innerHTML = '<div class="error">Failed to load notes. Please check the console.</div>';
            console.error(error);
        }
    }

    function renderNotes(notes) {
        notesGrid.innerHTML = '';
        
        // Filter notes based on current view
        const filteredNotes = notes.filter(note => {
            if (currentView === 'trash') {
                return note.isDeleted;
            } else {
                return !note.isDeleted;
            }
        });

        if (filteredNotes.length === 0) {
            const message = currentView === 'trash' ? 'Trash is empty.' : 'No notes found. Create a new one to get started!';
            notesGrid.innerHTML = `<div class="empty-state"><i class="ph ph-note-blank" style="font-size: 48px; margin-bottom: 16px; display: block; color: var(--text-secondary); opacity: 0.5;"></i> ${message}</div>`;
            return;
        }

        filteredNotes.forEach(note => {
            const card = document.createElement('div');
            card.className = 'note-card';
            
            const dateStr = new Date(note.date).toLocaleDateString(undefined, {
                year: 'numeric', month: 'short', day: 'numeric'
            });

            const actionButtons = currentView === 'trash' 
                ? `
                    <div style="display: flex; gap: 8px;">
                        <button class="btn-icon restore-btn" title="Restore Note" aria-label="Restore Note" data-id="${note.id}"><i class="ph ph-arrow-counter-clockwise"></i></button>
                        <button class="btn-icon permanent-delete-btn" title="Delete Permanently" aria-label="Delete Permanently" data-id="${note.id}"><i class="ph ph-warning-circle" style="color: var(--danger);"></i></button>
                    </div>
                `
                : `
                    <button class="btn-icon delete-btn" title="Move to Trash" aria-label="Delete Note" data-id="${note.id}"><i class="ph ph-trash"></i></button>
                `;

            card.innerHTML = `
                <div class="note-card-header">
                    <h3 class="note-card-title">${escapeHTML(note.title || 'Untitled')}</h3>
                    ${actionButtons}
                </div>
                <div class="note-card-body" style="white-space: pre-wrap; max-height: 120px; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 5; -webkit-box-orient: vertical;">${note.summary ? escapeHTML(note.summary) : escapeHTML(note.content || 'Empty note')}</div>
                <div class="note-card-footer">
                    <span class="note-date">${dateStr} ${note.isDeleted ? '(Deleted)' : ''}</span>
                </div>
            `;

            // Edit listener (only if not deleted)
            if (!note.isDeleted) {
                card.addEventListener('click', (e) => {
                    if (!e.target.closest('.btn-icon')) {
                        openModal(note);
                    }
                });
            }

            // Delete listener (soft delete)
            const deleteBtn = card.querySelector('.delete-btn');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    if (confirm('Move this note to trash?')) {
                        card.style.opacity = '0.5';
                        card.style.pointerEvents = 'none';
                        try {
                            await deleteNote(note.id);
                            loadNotes();
                        } catch (err) {
                            console.error("Failed to delete", err);
                            card.style.opacity = '1';
                            card.style.pointerEvents = 'auto';
                        }
                    }
                });
            }

            // Restore listener
            const restoreBtn = card.querySelector('.restore-btn');
            if (restoreBtn) {
                restoreBtn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    card.style.opacity = '0.5';
                    card.style.pointerEvents = 'none';
                    try {
                        await restoreNote(note.id);
                        loadNotes();
                    } catch (err) {
                        console.error("Failed to restore", err);
                        card.style.opacity = '1';
                        card.style.pointerEvents = 'auto';
                    }
                });
            }

            // Permanent Delete listener
            const permDeleteBtn = card.querySelector('.permanent-delete-btn');
            if (permDeleteBtn) {
                permDeleteBtn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    if (confirm('This will permanently delete the note. This action cannot be undone. Proceed?')) {
                        card.style.opacity = '0.5';
                        card.style.pointerEvents = 'none';
                        try {
                            await permanentDeleteNote(note.id);
                            loadNotes();
                        } catch (err) {
                            console.error("Failed to permanently delete", err);
                            card.style.opacity = '1';
                            card.style.pointerEvents = 'auto';
                        }
                    }
                });
            }

            notesGrid.appendChild(card);
        });
    }

    // Modal Operations
    function openModal(note = null) {
        if (note) {
            currentEditingId = note.id;
            titleInput.value = note.title;
            bodyInput.value = note.content;
        } else {
            currentEditingId = null;
            titleInput.value = '';
            bodyInput.value = '';
        }
        modal.classList.add('open');
        titleInput.focus();
    }

    function closeModal() {
        modal.classList.remove('open');
        exportDropdownContainer.classList.remove('open');
        currentEditingId = null;
        if (isListening) stopDictation();
    }

    async function saveNote() {
        const title = titleInput.value.trim();
        const content = bodyInput.value.trim();
        
        if (!title && !content) {
            closeModal();
            return;
        }

        btnSaveNote.disabled = true;
        btnSaveNote.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Saving...';

        try {
            if (currentEditingId) {
                await updateNote(currentEditingId, { title, content });
            } else {
                await createNote({ title, content });
            }
            closeModal();
            loadNotes();
        } catch (error) {
            console.error("Error saving note:", error);
            alert("Failed to save the note.");
        } finally {
            btnSaveNote.disabled = false;
            btnSaveNote.innerHTML = 'Save Note';
        }
    }

    // Search Filtering (Client-side)
    const searchInput = document.getElementById('search-input');
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        const cards = document.querySelectorAll('.note-card');
        
        cards.forEach(card => {
            const title = card.querySelector('.note-card-title').textContent.toLowerCase();
            const content = card.querySelector('.note-card-body').textContent.toLowerCase();
            if (title.includes(query) || content.includes(query)) {
                card.style.display = 'flex';
            } else {
                card.style.display = 'none';
            }
        });
    });

    // Event Listeners
    btnNewNote.addEventListener('click', () => openModal());
    btnCloseModal.addEventListener('click', closeModal);
    btnCancelNote.addEventListener('click', closeModal);
    btnSaveNote.addEventListener('click', saveNote);

    // Theme Toggle Listener
    themeToggle.addEventListener('click', () => {
        const isLight = document.body.classList.toggle('light-theme');
        localStorage.setItem('theme', isLight ? 'light' : 'dark');
        themeToggle.innerHTML = isLight ? '<i class="ph ph-sun"></i>' : '<i class="ph ph-moon"></i>';
    });

    // Sidebar Toggle Listener
    btnToggleSidebar.addEventListener('click', () => {
        const collapsed = sidebar.classList.toggle('collapsed');
        localStorage.setItem('sidebarCollapsed', collapsed);
    });

    // Navigation Listeners
    navAllNotes.addEventListener('click', (e) => {
        e.preventDefault();
        currentView = 'all';
        navAllNotes.classList.add('active');
        navTrash.classList.remove('active');
        loadNotes();
    });

    navTrash.addEventListener('click', (e) => {
        e.preventDefault();
        currentView = 'trash';
        navTrash.classList.add('active');
        navAllNotes.classList.remove('active');
        loadNotes();
    });

    // Dedicated Font Editor Listeners
    btnFontEdit.addEventListener('click', (e) => {
        e.stopPropagation();
        fontDropdownRoot.classList.toggle('open');
    });

    inputFontSizeNum.addEventListener('input', (e) => {
        bodyInput.style.fontSize = e.target.value + 'px';
    });

    selectFontFamilySys.addEventListener('change', (e) => {
        bodyInput.style.fontFamily = e.target.value;
    });

    // Close font dropdown on outside click
    document.addEventListener('click', (e) => {
        if (!fontDropdownRoot.contains(e.target)) {
            fontDropdownRoot.classList.remove('open');
        }
    });

    // System Font Detection Attempt
    async function initFontList() {
        if ('queryLocalFonts' in window) {
            try {
                const fonts = await window.queryLocalFonts();
                // Filter and add unique fonts to the select
                const uniqueFamilies = [...new Set(fonts.map(f => f.family))].sort();
                uniqueFamilies.slice(0, 50).forEach(family => {
                    const option = document.createElement('option');
                    option.value = family;
                    option.textContent = family;
                    selectFontFamilySys.appendChild(option);
                });
            } catch (err) {
                console.warn('System font access denied or failed:', err);
            }
        }
    }
    initFontList();

    btnDictate.addEventListener('click', (e) => {
        toggleDictation();
    });

    // Save As Listener
    btnSaveAs.addEventListener('click', () => {
        saveAsFile();
    });

    async function saveAsFile() {
        const title = titleInput.value.trim() || 'Untitled Note';
        const content = bodyInput.value.trim() || '';

        if (!content && !title) {
            alert("Note is empty. Nothing to save.");
            return;
        }

        const dateStr = new Date().toISOString().split('T')[0];
        const safeTitle = title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        const filename = `${safeTitle}_${dateStr}.txt`;

        // Check for File System Access API support
        if ('showSaveFilePicker' in window) {
            try {
                const handle = await window.showSaveFilePicker({
                    suggestedName: filename,
                    types: [{
                        description: 'Text file',
                        accept: { 'text/plain': ['.txt'] },
                    }],
                });
                const writable = await handle.createWritable();
                await writable.write(`${title}\n\n${content}`);
                await writable.close();
                console.log('File saved successfully using File System Access API');
            } catch (err) {
                if (err.name !== 'AbortError') {
                    console.error('Save As failed:', err);
                    alert('Failed to save file.');
                }
            }
        } else {
            // Fallback to traditional download if showSaveFilePicker is not supported
            exportAsTxt(title, content, filename.replace('.txt', ''));
        }
    }

    // Calendar Listener
    btnCalendar.addEventListener('click', () => {
        openCalendar();
    });

    btnCloseCalendar.addEventListener('click', () => {
        calendarModal.classList.remove('open');
    });

    btnPrevMonth.addEventListener('click', () => {
        calendarDate.setMonth(calendarDate.getMonth() - 1);
        renderCalendar();
    });

    btnNextMonth.addEventListener('click', () => {
        calendarDate.setMonth(calendarDate.getMonth() + 1);
        renderCalendar();
    });

    btnImportICS.addEventListener('click', () => {
        icsFileInput.click();
    });

    icsFileInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            const content = event.target.result;
            parseICS(content);
            renderCalendar();
            alert('Calendar synced successfully!');
        };
        reader.readAsText(file);
    });

    function openCalendar() {
        calendarModal.classList.add('open');
        renderCalendar();
    }

    async function renderCalendar() {
        const notes = await fetchNotes();
        const year = calendarDate.getFullYear();
        const month = calendarDate.getMonth();
        
        calendarCurrentMonth.textContent = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(calendarDate);
        
        calendarDaysGrid.innerHTML = '';
        
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const prevMonthDays = new Date(year, month, 0).getDate();
        
        // Previous month days
        for (let i = firstDay - 1; i >= 0; i--) {
            const div = document.createElement('div');
            div.className = 'calendar-day other-month';
            div.innerHTML = `<span class="day-number">${prevMonthDays - i}</span>`;
            calendarDaysGrid.appendChild(div);
        }
        
        // Current month days
        const today = new Date();
        for (let i = 1; i <= daysInMonth; i++) {
            const div = document.createElement('div');
            const isToday = today.getDate() === i && today.getMonth() === month && today.getFullYear() === year;
            div.className = `calendar-day ${isToday ? 'today' : ''}`;
            div.innerHTML = `<span class="day-number">${i}</span>`;
            
            const dayDateString = new Date(year, month, i).toDateString();
            
            // Add Notes to this day
            notes.forEach(note => {
                if (new Date(note.date).toDateString() === dayDateString && !note.isDeleted) {
                    const tag = document.createElement('div');
                    tag.className = 'event-tag note';
                    tag.textContent = note.title || 'Note';
                    div.appendChild(tag);
                }
            });

            // Add Imported Events
            importedEvents.forEach(event => {
                if (new Date(event.start).toDateString() === dayDateString) {
                    const tag = document.createElement('div');
                    tag.className = 'event-tag imported';
                    tag.textContent = event.summary;
                    div.appendChild(tag);
                }
            });
            
            calendarDaysGrid.appendChild(div);
        }
        
        // Next month days
        const totalSlots = 42; // 6 rows
        const currentSlots = firstDay + daysInMonth;
        for (let i = 1; i <= totalSlots - currentSlots; i++) {
            const div = document.createElement('div');
            div.className = 'calendar-day other-month';
            div.innerHTML = `<span class="day-number">${i}</span>`;
            calendarDaysGrid.appendChild(div);
        }
    }

    function parseICS(data) {
        const events = [];
        const lines = data.split(/\r?\n/);
        let currentEvent = null;

        for (let line of lines) {
            if (line.startsWith('BEGIN:VEVENT')) {
                currentEvent = {};
            } else if (line.startsWith('END:VEVENT')) {
                if (currentEvent && currentEvent.summary && currentEvent.start) {
                    events.push(currentEvent);
                }
                currentEvent = null;
            } else if (currentEvent) {
                if (line.startsWith('SUMMARY:')) {
                    currentEvent.summary = line.substring(8);
                } else if (line.startsWith('DTSTART:')) {
                    let dateStr = line.substring(8);
                    // Minimal parsing for YYYYMMDDTHHMMSSZ
                    if (dateStr.length >= 8) {
                        const y = dateStr.substring(0, 4);
                        const m = dateStr.substring(4, 6);
                        const d = dateStr.substring(6, 8);
                        currentEvent.start = new Date(`${y}-${m}-${d}`);
                    }
                }
            }
        }
        importedEvents = events;
    }

    // Export Dropdown Listeners

    btnExport.addEventListener('click', (e) => {
        e.stopPropagation();
        exportDropdownContainer.classList.toggle('open');
    });
    
    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (!exportDropdownContainer.contains(e.target)) {
            exportDropdownContainer.classList.remove('open');
        }
    });

    exportItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.stopPropagation();
            const format = e.target.getAttribute('data-format');
            exportNote(format);
            exportDropdownContainer.classList.remove('open');
        });
    });

    function exportNote(format) {
        const title = titleInput.value.trim() || 'Untitled Note';
        const content = bodyInput.value.trim() || '';
        
        if (!content && !title) {
            alert("Note is empty. Nothing to export.");
            return;
        }

        const dateStr = new Date().toISOString().split('T')[0];
        const safeTitle = title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        const filename = `${safeTitle}_${dateStr}`;

        try {
            if (format === 'txt') {
                exportAsTxt(title, content, filename);
            } else if (format === 'pdf') {
                exportAsPdf(title, content, filename);
            } else if (format === 'docx') {
                exportAsDocx(title, content, filename);
            }
        } catch (err) {
            console.error("Export failed:", err);
            alert(`Failed to export as ${format.toUpperCase()}`);
        }
    }

    function exportAsTxt(title, content, filename) {
        const textToSave = `${title}\n\n${content}`;
        const blob = new Blob([textToSave], { type: "text/plain;charset=utf-8" });
        window.saveAs(blob, `${filename}.txt`);
    }

    function exportAsPdf(title, content, filename) {
        try {
            // Robust initialization for different jsPDF builds (UMD/Browser/ESM)
            let pdfInstance;
            if (typeof window.jspdf !== 'undefined' && window.jspdf.jsPDF) {
                pdfInstance = new window.jspdf.jsPDF();
            } else if (typeof window.jsPDF !== 'undefined') {
                pdfInstance = new window.jsPDF();
            } else {
                throw new Error("jsPDF library not found in global scope. Please ensure you are connected to the internet.");
            }

            const doc = pdfInstance;
            
            // Settings
            const margin = 20;
            const pageWidth = doc.internal.pageSize.width;
            const maxLineWidth = pageWidth - margin * 2;
            let cursorY = margin;

            // Title
            doc.setFontSize(18);
            doc.setFont("helvetica", "bold");
            const titleLines = doc.splitTextToSize(title, maxLineWidth);
            titleLines.forEach(line => {
                if (cursorY > 280) { doc.addPage(); cursorY = margin; }
                doc.text(line, margin, cursorY);
                cursorY += 8;
            });
            cursorY += 5;

            // Content
            doc.setFontSize(12);
            doc.setFont("helvetica", "normal");
            const contentLines = doc.splitTextToSize(content || "", maxLineWidth);
            contentLines.forEach(line => {
                if (cursorY > 280) { doc.addPage(); cursorY = margin; }
                doc.text(line, margin, cursorY);
                cursorY += 6;
            });

            // Ensure filename has .pdf extension
            const safeFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
            
            // IMPORTANT: Use FileSaver.js (window.saveAs) for better Linux compatibility
            // as doc.save() can sometimes produce corrupt blobs in certain environments.
            const blob = doc.output('blob');
            if (window.saveAs) {
                window.saveAs(blob, safeFilename);
            } else {
                doc.save(safeFilename); // Fallback
            }
            
            console.log(`Successfully exported PDF: ${safeFilename}`);
        } catch (err) {
            console.error("PDF Export Error:", err);
            alert("Failed to export PDF: " + err.message + "\n- Check your internet connection (CDN might be blocked).\n- Try a common browser like Chrome/Firefox.");
        }
    }

    async function exportAsDocx(title, content, filename) {
        const { Document, Packer, Paragraph, TextRun, HeadingLevel } = window.docx;
        
        // Split content by newlines to create separate paragraphs
        const paragraphs = content.split('\n').map(text => {
            return new Paragraph({
                children: [new TextRun(text)],
                spacing: { after: 200 }
            });
        });

        const doc = new Document({
            sections: [{
                properties: {},
                children: [
                    new Paragraph({
                        text: title,
                        heading: HeadingLevel.HEADING_1,
                        spacing: { after: 400 }
                    }),
                    ...paragraphs
                ]
            }]
        });

        const blob = await Packer.toBlob(doc);
        window.saveAs(blob, `${filename}.docx`);
    }

    // Close modal on outside click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });
    
    // --- Meeting Recording Logic --- //

    btnRecordMeeting.addEventListener('click', () => {
        meetingTopicInput.value = '';
        meetingParticipantsInput.value = '';
        resetAudioStatus();
        meetingSetupModal.classList.add('open');
    });

    function resetAudioStatus() {
        if (activeSystemStream) {
            activeSystemStream.getTracks().forEach(t => t.stop());
            activeSystemStream = null;
        }
        if (activeMicStream) {
            activeMicStream.getTracks().forEach(t => t.stop());
            activeMicStream = null;
        }
        recordingStatus.innerHTML = '';
        recordingStatus.style.color = 'var(--text-primary)';
        
        // Reset dots and bars
        if (micStatusDot) micStatusDot.style.background = '#ccc';
        if (systemStatusDot) systemStatusDot.style.background = '#ccc';
        if (micLevelBar) micLevelBar.style.width = '0%';
        if (systemLevelBar) systemLevelBar.style.width = '0%';
        
        if (btnConnectMic) {
            btnConnectMic.textContent = 'Connect';
            btnConnectMic.classList.remove('btn-success');
        }
        if (btnConnectSystem) {
            btnConnectSystem.textContent = 'Connect';
            btnConnectSystem.classList.remove('btn-success');
        }
    }

    // --- Audio Connection Handlers --- //

    async function connectMicrophone() {
        try {
            if (activeMicStream) {
                activeMicStream.getTracks().forEach(t => t.stop());
                activeMicStream = null;
            }

            activeMicStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            if (micStatusDot) micStatusDot.style.background = '#2ecc71';
            if (btnConnectMic) {
                btnConnectMic.textContent = 'Connected';
                btnConnectMic.classList.add('btn-success');
            }
            
            monitorStreamLevel(activeMicStream, micLevelBar);
            return true;
        } catch (err) {
            console.error("Mic connection failed:", err);
            alert("Microphone access denied or error.");
            if (micStatusDot) micStatusDot.style.background = '#e74c3c';
            return false;
        }
    }

    async function connectSystemAudio() {
        try {
            if (activeSystemStream) {
                activeSystemStream.getTracks().forEach(t => t.stop());
                activeSystemStream = null;
            }

            activeSystemStream = await navigator.mediaDevices.getDisplayMedia({ 
                video: true, 
                audio: true 
            });

            if (activeSystemStream.getAudioTracks().length === 0) {
                activeSystemStream.getTracks().forEach(t => t.stop());
                activeSystemStream = null;
                alert("Please ensure you check the 'Share system audio' box.");
                if (systemStatusDot) systemStatusDot.style.background = '#ccc';
                return false;
            }

            if (systemStatusDot) systemStatusDot.style.background = '#2ecc71';
            if (btnConnectSystem) {
                btnConnectSystem.textContent = 'Connected';
                btnConnectSystem.classList.add('btn-success');
            }

            monitorStreamLevel(activeSystemStream, systemLevelBar);
            return true;
        } catch (err) {
            console.warn("System audio skipped/denied:", err);
            if (systemStatusDot) systemStatusDot.style.background = '#ccc';
            return false;
        }
    }

       async function monitorStreamLevel(stream, levelBar) {
        if (!stream || !levelBar) return;
        
        try {
            const ctx = getSharedAudioContext();
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            
            const dataArray = new Uint8Array(analyser.frequencyBinCount);
            
            function updateLevel() {
                if (!stream.active) {
                    levelBar.style.width = '0%';
                    source.disconnect();
                    return;
                }
                if (isMeetingRecording) {
                    levelBar.style.width = '0%';
                    source.disconnect();
                    return;
                }
                
                analyser.getByteFrequencyData(dataArray);
                let sum = 0;
                for (let i = 0; i < dataArray.length; i++) {
                    sum += dataArray[i];
                }
                let average = sum / dataArray.length;
                let level = Math.min(100, (average / 128) * 100);
                levelBar.style.width = level + '%';
                
                requestAnimationFrame(updateLevel);
            }
            updateLevel();
        } catch (err) {
            console.error("Level monitoring failed:", err);
        }
    }

    btnConnectMic.addEventListener('click', connectMicrophone);
    btnTestMic.addEventListener('click', connectMicrophone);
    btnConnectSystem.addEventListener('click', connectSystemAudio);
    btnTestSystem.addEventListener('click', connectSystemAudio);

    btnCloseMeetingSetup.addEventListener('click', () => {
        meetingSetupModal.classList.remove('open');
        resetAudioStatus();
    });

    btnCancelMeeting.addEventListener('click', () => {
        meetingSetupModal.classList.remove('open');
        resetAudioStatus();
    });

    btnStartRecording.addEventListener('click', async () => {
        const topic = meetingTopicInput.value.trim() || 'Untitled Meeting';
        const participants = meetingParticipantsInput.value.trim() || 'None provided';

        // Close the current manual note modal if open
        modal.classList.remove('open');

        if (!activeMicStream && !activeSystemStream) {
            recordingStatus.innerHTML = '<i class="ph ph-warning"></i> Please connect at least one source.';
            recordingStatus.style.color = 'var(--accent)';
            return;
        }

        recordingStatus.innerHTML = '<i class="ph ph-check-circle"></i> Starting Recording...';
        recordingStatus.style.color = '#2ecc71';

        try {
            let finalStream;
            if (activeMicStream && activeSystemStream) {
                finalStream = await mixAudioStreams(activeMicStream, activeSystemStream);
            } else if (activeSystemStream) {
                finalStream = activeSystemStream;
            } else {
                finalStream = activeMicStream;
            }

            // Resume context if needed
            const ctx = getSharedAudioContext();
            if (ctx.state === 'suspended') await ctx.resume();

            startVAD(finalStream);
            
            setTimeout(() => {
                closeMeetingSetup();
                startMeetingRecordingFlow(topic, participants, finalStream);
            }, 800);
        } catch (err) {
            console.error("Audio start failed:", err);
            alert("Could not start recording. Check permissions.");
            recordingStatus.innerHTML = '<i class="ph ph-warning-circle"></i> Error.';
        }
    });

    async function mixAudioStreams(micStream, systemStream) {
        const context = getSharedAudioContext();
        if (context.state === 'suspended') await context.resume();
        
        const destination = context.createMediaStreamDestination();
        let hasAudio = false;

        if (micStream && micStream.getAudioTracks().length > 0) {
            const micSource = context.createMediaStreamSource(micStream);
            micSource.connect(destination);
            hasAudio = true;
            console.log("Mic stream connected to mixer.");
        }

        if (systemStream && systemStream.getAudioTracks().length > 0) {
            const systemSource = context.createMediaStreamSource(systemStream);
            systemSource.connect(destination);
            hasAudio = true;
            console.log("System stream connected to mixer.");
        }

        if (!hasAudio) {
            console.warn("No audio tracks found to mix!");
            // Return an empty stream or the original if requested
            return micStream || systemStream || new MediaStream();
        }

        const mixedStream = destination.stream;
        
        // Add video track if present for potential future use (though we focus on audio)
        if (systemStream) {
            const videoTrack = systemStream.getVideoTracks()[0];
            if (videoTrack) {
                mixedStream.addTrack(videoTrack);
            }
        }
        
        return mixedStream;
    }

    function startVAD(stream) {
        try {
            const context = getSharedAudioContext();
            const analyser = context.createAnalyser();
            const source = context.createMediaStreamSource(stream);
            const javascriptNode = context.createScriptProcessor(2048, 1, 1);

            analyser.smoothingTimeConstant = 0.8;
            analyser.fftSize = 1024;

            source.connect(analyser);
            analyser.connect(javascriptNode);
            javascriptNode.connect(context.destination);

            javascriptNode.onaudioprocess = () => {
                const array = new Uint8Array(analyser.frequencyBinCount);
                analyser.getByteFrequencyData(array);
                let values = 0;
                for (let i = 0; i < array.length; i++) {
                    values += array[i];
                }
                const average = values / array.length;
                if (average > 20) {
                    vadIndicator.style.background = '#2ecc71';
                    vadIndicator.style.boxShadow = '0 0 10px rgba(46, 204, 113, 0.5)';
                } else {
                    vadIndicator.style.background = '#ccc';
                    vadIndicator.style.boxShadow = 'none';
                }
            };

            const canvas = document.getElementById('audio-visualizer');
            if (canvas) {
                const canvasCtx = canvas.getContext('2d');
                const bufferLength = analyser.frequencyBinCount;
                const dataArray = new Uint8Array(bufferLength);

                function draw() {
                    visualizerAnimationId = requestAnimationFrame(draw);
                    analyser.getByteFrequencyData(dataArray);
                    canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
                    const barWidth = (canvas.width / bufferLength) * 2.5;
                    let x = 0;
                    for (let i = 0; i < bufferLength; i++) {
                        const barHeight = (dataArray[i] / 255) * canvas.height;
                        canvasCtx.fillStyle = `rgb(107, 76, ${Math.min(255, dataArray[i] + 100)})`;
                        canvasCtx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
                        x += barWidth + 1;
                    }
                }
                draw();
            }
        } catch (e) {
            console.error("VAD initialization failed:", e);
        }
    }

    function stopVAD() {
        if (visualizerAnimationId) {
            cancelAnimationFrame(visualizerAnimationId);
            visualizerAnimationId = null;
        }
        // Don't close the shared sharedAudioContext, just let it idle or suspend it if desired
        // sharedAudioContext.suspend(); 
        
        vadIndicator.style.background = '#ccc';
        vadIndicator.style.boxShadow = 'none';
    }

    async function startMeetingRecordingFlow(topic, participants, stream) {
        isMeetingRecording = true;
        meetingTranscript = '';
        liveTranscriptContainer.innerHTML = '';
        if (liveSummaryContainer) liveSummaryContainer.textContent = 'Waiting for enough content to summarize...';
        interimElement = null;
        lastSpeakerInTranscript = null;
        
        participantsList = participants.split(',').map(p => p.trim()).filter(p => p.length > 0);
        if (!participantsList.includes('Me')) participantsList.unshift('Me');
        currentSpeaker = participantsList[0];

        const isDual = (activeSystemStream && activeSystemStream.getAudioTracks().length > 0) && (activeMicStream && activeMicStream.getAudioTracks().length > 0);
        const sourceText = isDual ? 'Mic + System' : (activeSystemStream ? 'System Only' : 'Mic Only');
        if (activeAudioSource) activeAudioSource.textContent = `Audio: ${sourceText}`;
        
        activeMeetingTitle.textContent = topic; // Focus on the topic as the "Note" title
        activeMeetingParticipants.textContent = escapeHTML(participantsList.join(', '));
        
        setupSpeakerSelector();
        updateMeetingTime();
        meetingInterval = setInterval(() => {
            updateMeetingTime();
            updateLiveSummary();
        }, 10000); // Update summary every 10 seconds for more "live" feel

        try {
            audioChunks = [];
            
            // Use the stream parameter directly — already mixed by btnStartRecording handler.
            // Re-mixing would route audio through another AudioContext destination, potentially losing tracks.
            const recordingStream = stream;
            
            // Verify the stream has audio tracks before recording
            if (!recordingStream || recordingStream.getAudioTracks().length === 0) {
                console.error("Recording stream has no audio tracks!");
                alert("Recording failed: No audio tracks found in the stream.");
                return;
            }
            console.log(`Recording stream has ${recordingStream.getAudioTracks().length} audio track(s).`);
            
            // Use audio/webm, letting the browser decide the optimal supported codec
            const mimeType = 'audio/webm';
            
            mediaRecorder = new MediaRecorder(recordingStream, { mimeType });
            console.log(`MediaRecorder created with default webm format.`);
            
            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunks.push(event.data);
                    console.log(`Data available: ${event.data.size} bytes. Total chunks: ${audioChunks.length}`);
                }
            };
            
            mediaRecorder.onerror = (event) => {
                console.error("MediaRecorder error:", event.error);
                liveTranscriptContainer.innerHTML += `<div style="color:var(--danger)">Recorder Error: ${event.error.name}</div>`;
            };
            
            mediaRecorder.onstop = async () => {
                console.log(`MediaRecorder stopped. Finalizing ${audioChunks.length} chunks...`);
                if (audioChunks.length === 0) {
                    console.error("No audio data captured!");
                    alert("Recording failed: No audio data was captured. Please check your mic/system audio.");
                    return;
                }
                
                const blob = new Blob(audioChunks, { type: mimeType });
                const filename = `${topic.replace(/[^a-z0-9]/gi, '_')}_recording.webm`;
                
                console.log(`Blob created: ${blob.size} bytes. Saving to Downloads...`);
                
                // Force download the audio file to the local Downloads folder
                try {
                    if (window.saveAs) {
                        window.saveAs(blob, filename);
                        console.log("Audio saved via FileSaver.js");
                    } else {
                        // Fallback: create a temporary <a> link and click it
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.style.display = 'none';
                        a.href = url;
                        a.download = filename;
                        document.body.appendChild(a);
                        a.click();
                        setTimeout(() => {
                            document.body.removeChild(a);
                            window.URL.revokeObjectURL(url);
                        }, 200);
                        console.log("Audio saved via download link fallback");
                    }
                } catch (e) {
                    console.error("Download trigger failed:", e);
                    alert("Failed to automatically download the audio file. Please check browser settings.");
                }
                
                // Release audio tracks AFTER recording is finalized
                if (activeMicStream) {
                    activeMicStream.getTracks().forEach(t => { t.stop(); t.enabled = false; });
                }
                if (activeSystemStream) {
                    activeSystemStream.getTracks().forEach(t => { t.stop(); t.enabled = false; });
                }
                activeMicStream = null;
                activeSystemStream = null;
                resetAudioStatus();

                // Toggle sidebar buttons
                if (document.getElementById('btn-record-meeting')) {
                    document.getElementById('btn-record-meeting').style.display = 'flex';
                }
                if (document.getElementById('btn-stop-recording-sidebar')) {
                    document.getElementById('btn-stop-recording-sidebar').style.display = 'none';
                }
            };
            
            // Use 1-second timeslice so ondataavailable fires periodically.
            // This prevents data loss on unexpected stops or browser crashes.
            mediaRecorder.start(1000); 
            console.log("MediaRecorder started with 1s timeslice for reliable capture.");
        } catch (e) {
            console.error("MediaRecorder failed to start:", e);
            liveTranscriptContainer.innerHTML += `<div style="color:var(--danger)">Critical: Recorder failed to initialize. ${e.message}</div>`;
        }

        activeRecordingModal.classList.add('open');
        window.addEventListener('keydown', handleSpeakerKeyboardShortcut);

        // Toggle sidebar buttons
        btnRecordMeeting.style.display = 'none';
        if (document.getElementById('btn-stop-recording-sidebar')) {
            document.getElementById('btn-stop-recording-sidebar').style.display = 'flex';
        }

        if (recognition) {
            recognition.onresult = handleMeetingRecognitionResult;
            try {
                // If it was somehow already running, stop it and restart
                if (isListening) recognition.stop();
                setTimeout(() => {
                    try {
                        recognition.start();
                    } catch (e) {
                        console.error("SpeechRecognition start error:", e);
                        liveTranscriptContainer.innerHTML += `<div style="color:var(--danger)">Transcription failed to start.</div>`;
                    }
                }, 100);
            } catch (e) {
                console.error("Could not start meeting recognition:", e);
            }
        } else {
            liveTranscriptContainer.innerHTML = '<div style="color:var(--danger)">Speech Recognition API not supported in this browser.</div>';
        }
    }

    function setupSpeakerSelector() {
        // Setup speaker selector
        speakerSelectorContainer.innerHTML = '';
        participantsList.forEach((p, index) => {
            const btn = document.createElement('button');
            btn.className = `btn-speaker ${p === currentSpeaker ? 'active' : ''}`;
            btn.innerHTML = `<span class="speaker-shortcut">${index + 1}</span> ${escapeHTML(p)}`;
            btn.addEventListener('click', () => switchSpeaker(p));
            speakerSelectorContainer.appendChild(btn);
        });
    }

    function switchSpeaker(speaker) {
        currentSpeaker = speaker;
        document.querySelectorAll('.btn-speaker').forEach(btn => {
            if (btn.textContent.includes(speaker)) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        // When speaker changes, force next text to start with new speaker label
        lastSpeakerInTranscript = null; 
    }

    function stopMeetingRecording() {
        if (!isMeetingRecording) return;

        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
            // onstop handler is defined in startMeetingRecordingFlow
        }
    }

    function handleSpeakerKeyboardShortcut(e) {
        if (!isMeetingRecording) return;
        const num = parseInt(e.key);
        if (!isNaN(num) && num > 0 && num <= participantsList.length) {
            switchSpeaker(participantsList[num - 1]);
        }
    }

    function updateMeetingTime() {
        const now = new Date();
        activeMeetingTime.textContent = 'Time: ' + now.toLocaleTimeString();
    }

    function updateLiveSummary() {
        if (!isMeetingRecording) return;
        
        // Use both final and current interim text for a truly "live" summary
        const currentInterim = interimElement ? interimElement.textContent : '';
        const combinedText = meetingTranscript + ' ' + currentInterim;
        
        const summary = summarizeTranscript(combinedText.trim());
        if (summary && !summary.includes("No significant content to summarize yet.")) {
            if (liveSummaryContainer) {
                liveSummaryContainer.innerHTML = summary.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
            }
        }
    }

    function handleMeetingRecognitionResult(event) {
        let interimTranscript = '';
        let finalSegment = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
                finalSegment += event.results[i][0].transcript;
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }
        
        if (interimTranscript) {
            if (!interimElement) {
                interimElement = document.createElement('div');
                interimElement.className = 'transcript-interim';
                liveTranscriptContainer.appendChild(interimElement);
            }
            interimElement.textContent = (lastSpeakerInTranscript !== currentSpeaker ? `[${currentSpeaker}]: ` : '') + interimTranscript;
            liveTranscriptContainer.scrollTop = liveTranscriptContainer.scrollHeight;
        }

        if (finalSegment) {
            if (interimElement) {
                interimElement.remove();
                interimElement = null;
            }

            const formattedSegment = (lastSpeakerInTranscript !== currentSpeaker ? `[${currentSpeaker}]: ` : '') + finalSegment;
            meetingTranscript += formattedSegment + ' ';
            
            const p = document.createElement('div');
            p.textContent = formattedSegment;
            p.className = 'transcript-segment';
            if (lastSpeakerInTranscript !== currentSpeaker) {
                p.classList.add('new-speaker');
            }
            
            liveTranscriptContainer.appendChild(p);
            liveTranscriptContainer.scrollTop = liveTranscriptContainer.scrollHeight;
            lastSpeakerInTranscript = currentSpeaker;

            // Trigger proactive summary update
            updateLiveSummary();
        }
    }

    // Consolidated recognition.onend — handles both meeting auto-restart and normal dictation.
    // This replaces the global handler set earlier and must be the single onend definition.
    if (recognition) {
        recognition.onend = () => {
            if (isMeetingRecording) {
                console.log("Speech recognition ended during meeting, auto-restarting...");
                if (transcriptionStatusDot) transcriptionStatusDot.style.background = '#f39c12'; // orange = restarting
                try {
                    setTimeout(() => {
                        if (isMeetingRecording) {
                            recognition.start();
                            console.log("Recognition restarted.");
                        }
                    }, 200); // Small delay to avoid rapid restart loops
                } catch (e) {
                    console.error("Recognition restart failed:", e);
                    if (transcriptionStatusDot) transcriptionStatusDot.style.background = '#e74c3c';
                }
            } else {
                if (transcriptionStatusDot) transcriptionStatusDot.style.background = '#ccc';
                stopDictation();
            }
        };
    }

    const handleStopRecordingFlow = async () => {
        if (!isMeetingRecording) return;
        
        try {
            stopMeetingRecording();
            isMeetingRecording = false;
            clearInterval(meetingInterval);
            if (activeRecordingModal) {
                activeRecordingModal.classList.remove('open');
            }
            
            window.removeEventListener('keydown', handleSpeakerKeyboardShortcut);
            stopVAD();

            if (recognition) {
                try {
                    recognition.stop();
                } catch (e) {
                    console.warn("Recognition stop failed:", e);
                }
                // Restore original handler
                recognition.onresult = (event) => {
                    let finalTranscript = '';
                    for (let i = event.resultIndex; i < event.results.length; ++i) {
                        if (event.results[i].isFinal) {
                            finalTranscript += event.results[i][0].transcript;
                        }
                    }
                    if (finalTranscript) {
                        const activeEl = document.activeElement;
                        if (activeEl === titleInput) {
                            titleInput.value += (titleInput.value ? ' ' : '') + finalTranscript;
                        } else {
                            bodyInput.value += (bodyInput.value ? ' ' : '') + finalTranscript;
                            bodyInput.scrollTop = bodyInput.scrollHeight;
                        }
                    }
                };
            }

            // Wait a brief moment to ensure MediaRecorder onstop has triggered and assembled the blob
            setTimeout(async () => {
                // Save the full transcript and summary with requested structure
                const topic = activeMeetingTitle ? activeMeetingTitle.textContent : 'Meeting';
                const participants = activeMeetingParticipants ? activeMeetingParticipants.textContent : '';
                const recordDate = new Date().toLocaleString();
                
                // Generate Final Summary
                const summary = summarizeTranscript(meetingTranscript);

                await createNote({
                    title: `Meeting Note - ${recordDate}`,
                    transcript: meetingTranscript || '[No audio was transcribed during this session.]',
                    summary: summary,
                    content: `Meeting: ${topic}\nDate: ${recordDate}\nParticipants: ${participants}\n\n--- Summary ---\n${summary}\n\n--- Full Transcript ---\n\n${meetingTranscript || '[No audio was transcribed during this session.]'}`
                });
                
                // Update Dashboard immediately
                loadNotes();
                alert('Meeting recording finished!\n1. Audio saved to your system "Downloads" folder.\n2. Note added successfully.');
            }, 500);

        } catch (error) {
            console.error("Failed to stop or save recording:", error);
            alert("There was an error stopping or saving the recording. The modal will close now.");
            activeRecordingModal.classList.remove('open');
            isMeetingRecording = false;
            clearInterval(meetingInterval);
        }
    };

    btnStopRecording.addEventListener('click', handleStopRecordingFlow);
    
    // Attempt to attach to sidebar button if it exists
    const tryAttachSidebarStop = setInterval(() => {
        const sidebarStop = document.getElementById('btn-stop-recording-sidebar');
        if (sidebarStop) {
            sidebarStop.addEventListener('click', handleStopRecordingFlow);
            clearInterval(tryAttachSidebarStop);
        }
    }, 500);


    function summarizeTranscript(text) {
        const threshold = isMeetingRecording ? 20 : 50; 
        if (!text || text.trim().length < threshold) return "No significant content to summarize yet.";

        // Split by punctuation OR a fallback separator (long pauses, "and", "but") if no punctuation exists
        let sentences = text.match(/[^.!?]+[.!?]+/g);
        
        if (!sentences) {
            // Fallback for non-punctuated text: split by common conjunctions or length
            sentences = text.split(/\s(?:and|but|so|then)\s/i);
            if (sentences.length <= 1 && text.length > 50) {
                // Last resort: split roughly into chunks
                const words = text.split(/\s+/);
                sentences = [];
                for (let i = 0; i < words.length; i += 15) {
                    sentences.push(words.slice(i, i + 15).join(' '));
                }
            }
        }
        
        if (!sentences || sentences.length <= 1) return text;

        const actionKeywords = ['need', 'action', 'must', 'should', 'will', 'do', 'go', 'send', 'email', 'schedule'];
        const discussionKeywords = ['discussed', 'talked', 'think', 'idea', 'maybe', 'consider', 'about', 'decided'];
        
        let actions = [];
        let discussions = [];
        let keyPoints = [];
        
        sentences.forEach(s => {
            const lowerS = s.toLowerCase();
            let isAction = false;
            let isDiscussion = false;
            
            for (let word of actionKeywords) {
                if (lowerS.includes(word)) { actions.push(s.trim()); isAction = true; break; }
            }
            if (!isAction) {
                for (let word of discussionKeywords) {
                    if (lowerS.includes(word)) { discussions.push(s.trim()); isDiscussion = true; break; }
                }
            }
            if (!isAction && !isDiscussion) {
                keyPoints.push(s.trim());
            }
        });

        // Limit lists to look like a summary
        keyPoints = keyPoints.slice(0, 3);
        discussions = discussions.slice(0, 3);
        actions = actions.slice(0, 3);

        let formattedSummary = `**Key points:**\n`;
        formattedSummary += keyPoints.length > 0 ? keyPoints.map(k => `- ${k}`).join('\n') : '- Discussed ongoing topics.';
        
        formattedSummary += `\n\n**Important discussions:**\n`;
        formattedSummary += discussions.length > 0 ? discussions.map(d => `- ${d}`).join('\n') : '- General conversation points.';
        
        formattedSummary += `\n\n**Action items:**\n`;
        formattedSummary += actions.length > 0 ? actions.map(a => `- ${a}`).join('\n') : '- No specific action items identified yet.';
        
        return formattedSummary;
    }

    // Helpers
    function escapeHTML(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML.replace(/\n/g, '<br>');
    }

    // Startup Execution
    (async () => {
        try {
            // Theme initialization
            const savedTheme = localStorage.getItem('theme') || 'dark';
            if (savedTheme === 'light') {
                document.body.classList.add('light-theme');
                if (themeToggle) themeToggle.innerHTML = '<i class="ph ph-sun"></i>';
            } else {
                document.body.classList.remove('light-theme');
                if (themeToggle) themeToggle.innerHTML = '<i class="ph ph-moon"></i>';
            }

            // Sidebar initialization
            const isSidebarCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
            if (isSidebarCollapsed && sidebar) {
                sidebar.classList.add('collapsed');
            }

            // Load initial notes and clean trash
            const initialNotes = await fetchNotes();
            await cleanOldTrash(initialNotes);
            await loadNotes();
            
            console.log("App initialized successfully");
        } catch (err) {
            console.error("App initialization failed:", err);
        }
    })();
});
