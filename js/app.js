import * as storage from './storage.js';
import * as audio from './audio.js?v=3';
import * as transcript from './transcript.js';
import * as summary from './summary.js';
import * as calendar from './calendar.js';
import * as exporter from './export.js';
import { renderDashboard, renderFolders } from './dashboard.js';

document.addEventListener('DOMContentLoaded', async () => {
    // --- DOM Elements ---
    const notesGrid = document.getElementById('notes-grid');
    const btnNewNote = document.getElementById('btn-new-note');
    const modal = document.getElementById('note-modal');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const btnCancelNote = document.getElementById('btn-cancel-note');
    const btnSaveNote = document.getElementById('btn-save-note');
    const titleInput = document.getElementById('note-title-input');
    const bodyInput = document.getElementById('note-body-input');
    const themeToggle = document.getElementById('theme-toggle');
    const searchInput = document.getElementById('search-input');

    // Folder & Event UI
    const noteFolderSelect = document.getElementById('note-folder-select');
    const foldersContainer = document.getElementById('folders-container');

    // Manual Event UI
    const eventModal = document.getElementById('event-modal');
    const btnScheduleEvent = document.getElementById('btn-schedule-event');
    const btnCloseEventModal = document.getElementById('btn-close-event-modal');
    const btnCancelEvent = document.getElementById('btn-cancel-event');
    const btnSaveEvent = document.getElementById('btn-save-event');
    const eventTitleInput = document.getElementById('event-title');
    const eventDateInput = document.getElementById('event-date');
    const eventTimeInput = document.getElementById('event-time');
    const eventNoteLinkSelect = document.getElementById('event-note-link');

    // Folder Creation Modal
    const folderModal = document.getElementById('folder-modal');
    const btnCloseFolderModal = document.getElementById('btn-close-folder-modal');
    const btnCancelFolder = document.getElementById('btn-cancel-folder');
    const btnConfirmFolder = document.getElementById('btn-confirm-folder');
    const folderNameInput = document.getElementById('folder-name-input');
    const folderError = document.getElementById('folder-error');

    // Navigation
    const navAllNotes = document.getElementById('nav-all-notes');
    const navTrash = document.getElementById('nav-trash');
    const btnCalendar = document.getElementById('btn-calendar');

    // Meetings
    const btnRecordMeeting = document.getElementById('btn-record-meeting');
    const btnStopRecordingSidebar = document.getElementById('btn-stop-recording-sidebar');
    const meetingSetupModal = document.getElementById('meeting-setup-modal');
    const btnCloseMeetingSetup = document.getElementById('btn-close-meeting-setup');
    const btnCancelMeeting = document.getElementById('btn-cancel-meeting');
    const btnStartRecording = document.getElementById('btn-start-recording');
    const meetingTopicInput = document.getElementById('meeting-topic');
    const meetingParticipantsInput = document.getElementById('meeting-participants');
    const micSelect = document.getElementById('mic-select');
    const btnRefreshMics = document.getElementById('btn-refresh-mics');
    const btnConnectMic = document.getElementById('btn-connect-mic');
    const btnConnectSystem = document.getElementById('btn-connect-system');
    const micStatusDot = document.getElementById('mic-status-dot');
    const systemStatusDot = document.getElementById('system-status-dot');
    const micLevelBar = document.getElementById('mic-level-bar');
    const systemLevelBar = document.getElementById('system-level-bar');
    const recordingStatus = document.getElementById('recording-status');

    // Active Recording
    const activeRecordingModal = document.getElementById('active-recording-modal');
    const btnStopRecording = document.getElementById('btn-stop-recording');
    const activeMeetingTitle = document.getElementById('active-meeting-title');
    const activeMeetingTime = document.getElementById('active-meeting-time');
    const activeMeetingParticipants = document.getElementById('active-meeting-participants');
    const liveTranscriptContainer = document.getElementById('live-transcript-container');
    const liveSummaryContainer = document.getElementById('live-summary-container');
    const vadIndicator = document.getElementById('vad-indicator');
    const activeAudioSource = document.getElementById('active-audio-source');
    const speakerSelectorContainer = document.getElementById('speaker-selector-container');

    // Sidebar
    const sidebar = document.getElementById('sidebar');
    const btnToggleSidebar = document.getElementById('btn-toggle-sidebar');

    // State
    let currentEditingId = null;
    let currentView = 'all';
    let currentFolderId = null;
    let isEventFilter = false;
    let searchQuery = '';
    let isMeetingRecording = false;
    let meetingTranscript = '';
    let participantsList = [];
    let currentSpeaker = 'Me';
    let lastSpeakerInTranscript = null;
    let mediaRecorder = null;
    let audioChunks = [];
    let meetingInterval = null;

    // --- Initialization ---
    const initApp = async () => {
        // Theme
        const savedTheme = localStorage.getItem('theme') || 'dark';
        if (savedTheme === 'light') document.body.classList.add('light-theme');
        updateThemeIcon();

        // Sidebar
        if (localStorage.getItem('sidebarCollapsed') === 'true') sidebar.classList.add('collapsed');

        // Storage & Dashboard
        storage.cleanOldTrash();
        refreshDashboard();
        refreshFolders();
        updateMicList();
    };

    // Calendar
    const calendarModal = document.getElementById('calendar-modal');
    const btnCloseCalendar = document.getElementById('btn-close-calendar');
    const calendarDaysGrid = document.getElementById('calendar-days');
    const calendarCurrentMonth = document.getElementById('calendar-current-month');
    const btnPrevMonth = document.getElementById('btn-prev-month');
    const btnNextMonth = document.getElementById('btn-next-month');
    const btnImportICS = document.getElementById('btn-import-ics');
    const icsFileInput = document.getElementById('ics-file-input');

    // Export
    const exportDropdownContainer = document.getElementById('export-dropdown-container');
    const btnExport = document.getElementById('btn-export-note');
    const exportItems = document.querySelectorAll('.dropdown-item');

    // --- Core Functions ---
    const refreshDashboard = () => {
        // Folders section is visible only in "All Notes" view and when not searching
        if (currentView === 'all' && !searchQuery) {
            foldersContainer.style.display = 'block';
        } else {
            foldersContainer.style.display = 'none';
        }

        renderDashboard(notesGrid, {
            view: currentView,
            searchQuery: searchQuery,
            folderId: currentFolderId,
            isEvent: isEventFilter,
            onEdit: (note) => openNoteModal(note),
            onRefresh: () => refreshDashboard()
        });
    };

    const refreshFolders = () => {
        renderFolders(foldersContainer, {
            activeFolderId: currentFolderId,
            onFolderClick: (id) => {
                currentFolderId = id;
                refreshDashboard();
                refreshFolders();
            },
            onCreateFolder: () => openFolderModal(),
            onDelete: (folder) => {
                if (confirm(`Delete folder "${folder.name}"? Notes will not be deleted.`)) {
                    storage.deleteFolder(folder.id);
                    if (currentFolderId === folder.id) currentFolderId = null;
                    refreshFolders();
                    refreshDashboard();
                }
            }
        });
        updateFolderSelect();
    };

    const updateFolderSelect = () => {
        const folders = storage.getFolders();
        noteFolderSelect.innerHTML = '<option value="">No Folder</option>' + 
            folders.map(f => `<option value="${f.id}">${f.name}</option>`).join('');
    };

    const updateNoteLinkSelect = () => {
        const notes = storage.getNotes().filter(n => !n.isDeleted);
        eventNoteLinkSelect.innerHTML = '<option value="">No link</option>' + 
            notes.map(n => `<option value="${n.id}">${n.title || 'Untitled'}</option>`).join('');
    };

    const openNoteModal = (note = null) => {
        updateFolderSelect();
        if (note) {
            currentEditingId = note.id;
            titleInput.value = note.title;
            bodyInput.value = note.transcript;
            noteFolderSelect.value = note.folderId || '';
        } else {
            currentEditingId = null;
            titleInput.value = '';
            bodyInput.value = '';
            noteFolderSelect.value = '';
        }
        modal.classList.add('open');
        titleInput.focus();
    };

    const closeNoteModal = () => {
        modal.classList.remove('open');
        exportDropdownContainer.classList.remove('open');
        currentEditingId = null;
    };

    const openEventModal = () => {
        updateNoteLinkSelect();
        eventTitleInput.value = '';
        eventDateInput.value = new Date().toISOString().split('T')[0];
        eventTimeInput.value = new Date().toTimeString().split(' ')[0].substring(0, 5);
        eventNoteLinkSelect.value = '';
        eventModal.classList.add('open');
    };

    const closeEventModal = () => {
        eventModal.classList.remove('open');
    };

    const openFolderModal = () => {
        folderNameInput.value = '';
        folderError.style.display = 'none';
        folderModal.classList.add('open');
        folderNameInput.focus();
    };

    const closeFolderModal = () => {
        folderModal.classList.remove('open');
    };

    const handleExport = (format) => {
        const title = titleInput.value.trim() || 'Untitled Note';
        const content = bodyInput.value.trim() || '';
        const filename = `${title.replace(/ /g, '_')}_${new Date().toISOString().split('T')[0]}`;

        if (format === 'txt') exporter.exportAsTxt(title, content, filename);
        else if (format === 'pdf') exporter.exportAsPdf(title, content, filename);
        else if (format === 'docx') exporter.exportAsDocx(title, content, filename);
        
        exportDropdownContainer.classList.remove('open');
    };

    const saveNote = async () => {
        const title = titleInput.value.trim();
        const transcriptText = bodyInput.value.trim();
        const folderId = noteFolderSelect.value || null;
        
        if (!title && !transcriptText) {
            closeNoteModal();
            return;
        }

        // --- IMMEDIATE UI FEEDBACK ---
        closeNoteModal();

        // --- DEFER HEAVY PROCESSING ---
        setTimeout(async () => {
            const note = storage.saveNote({
                id: currentEditingId,
                title,
                transcript: transcriptText,
                summary: transcriptText,
                folderId,
                isEvent: true 
            });

            if (folderId) {
                storage.addNoteToFolder(note.id, folderId);
            }
            refreshDashboard();
            refreshFolders();
        }, 0);
    };

    const saveEvent = () => {
        const title = eventTitleInput.value.trim();
        const date = eventDateInput.value;
        const time = eventTimeInput.value;
        const noteId = eventNoteLinkSelect.value || null;

        if (!title || !date) {
            alert('Please provide at least a title and date.');
            return;
        }

        storage.saveEvent({ title, date, time, noteId });
        closeEventModal();
        calendar.renderCalendar(calendarDaysGrid, calendarCurrentMonth, { onEdit: (note) => openNoteModal(note), onClose: () => calendar.closeCalendar(calendarModal) });
    };

    const createFolder = () => {
        const name = folderNameInput.value.trim();
        if (!name) return;

        try {
            storage.saveFolder({ name });
            closeFolderModal();
            refreshFolders();
            refreshDashboard();
        } catch (e) {
            folderError.textContent = e.message;
            folderError.style.display = 'block';
        }
    };

    const updateThemeIcon = () => {
        const isLight = document.body.classList.contains('light-theme');
        themeToggle.innerHTML = isLight ? '<i class="ph ph-sun"></i>' : '<i class="ph ph-moon"></i>';
    };

    // --- Audio & Recording Flow ---
    const updateMicList = async () => {
        if (!micSelect) return;
        try {
            let devices = await navigator.mediaDevices.enumerateDevices();
            let audioInputs = devices.filter(device => device.kind === 'audioinput');
            
            if (audioInputs.length === 0 || (audioInputs.length > 0 && !audioInputs[0].label)) {
                try {
                    const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                    tempStream.getTracks().forEach(t => t.stop());
                    devices = await navigator.mediaDevices.enumerateDevices();
                    audioInputs = devices.filter(device => device.kind === 'audioinput');
                } catch(e) { console.warn("Mic perm denied"); }
            }
            
            // Detect Virtual Mic
            const hasVirtualMic = audioInputs.some(d => d.label.includes('Virtual_Microphone_Input'));
            const virtualMicHint = document.getElementById('virtual-mic-hint');
            if (virtualMicHint) virtualMicHint.style.display = hasVirtualMic ? 'block' : 'none';

            micSelect.innerHTML = audioInputs.map(device => 
                `<option value="${device.deviceId}" ${device.label.includes('Virtual_Microphone_Input') ? 'selected style="font-weight: bold; color: #2ecc71;"' : ''}>${device.label || 'Microphone'}</option>`
            ).join('') || '<option value="">No microphones found</option>';
        } catch (err) {
            console.error("Failed to list devices:", err);
        }
    };

    const updateLevelMonitor = (stream, levelBar) => {
        const context = audio.getSharedAudioContext();
        const source = context.createMediaStreamSource(stream);
        const analyser = context.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const update = () => {
            if (!stream.active || isMeetingRecording) {
                levelBar.style.width = '0%';
                source.disconnect();
                return;
            }
            analyser.getByteFrequencyData(dataArray);
            let sum = dataArray.reduce((a, b) => a + b, 0);
            let level = Math.min(100, (sum / dataArray.length / 128) * 100);
            levelBar.style.width = level + '%';
            requestAnimationFrame(update);
        };
        update();
    };

    const startMeetingFlow = async () => {
        const topic = meetingTopicInput.value.trim() || 'Untitled Meeting';
        const participants = meetingParticipantsInput.value.trim() || 'Me';

        const { activeMicStream, activeSystemStream } = audio.getActiveStreams();
        if (!activeMicStream && !activeSystemStream) {
            recordingStatus.innerHTML = '<i class="ph ph-warning"></i> Connect a source first.';
            return;
        }

        try {
            const mixedStream = await audio.mixAudioStreams(activeMicStream, activeSystemStream);
            meetingSetupModal.classList.remove('open');
            
            isMeetingRecording = true;
            meetingTranscript = '';
            liveTranscriptContainer.innerHTML = '<span style="color: var(--text-secondary); font-size: 13px;">Connecting to Whisper backend...</span>';
            liveSummaryContainer.textContent = 'Waiting for audio...';
            
            participantsList = participants.split(',').map(p => p.trim());
            if (!participantsList.includes('Me')) participantsList.unshift('Me');
            currentSpeaker = 'Me';
            
            setupSpeakerButtons();
            activeMeetingTitle.textContent = topic;
            activeMeetingParticipants.textContent = participantsList.join(', ');
            activeRecordingModal.classList.add('open');

            // Show sidebar stop button while recording
            if (btnStopRecordingSidebar) btnStopRecordingSidebar.style.display = 'flex';
            if (btnRecordMeeting) btnRecordMeeting.style.display = 'none';

            audio.startVisualizer(mixedStream, document.getElementById('audio-visualizer'), vadIndicator);
            
            transcript.startTranscription(mixedStream, (text) => {
                // Clear the "Connecting..." placeholder on first real transcript
                const placeholder = liveTranscriptContainer.querySelector('span');
                if (placeholder) placeholder.remove();
                appendTranscript(text);
                summary.updateLiveSummary(meetingTranscript, liveSummaryContainer);
            }, (errorMsg) => {
                // Show backend error inside the transcript panel
                liveTranscriptContainer.innerHTML = `<div style="color: #e74c3c; font-size: 13px; padding: 8px; background: rgba(231,76,60,0.08); border-radius: 8px; border: 1px solid rgba(231,76,60,0.3);">${errorMsg}</div>`;
            });

            audioChunks = [];
            mediaRecorder = new MediaRecorder(mixedStream);
            mediaRecorder.ondataavailable = e => { if (e.data.size > 0) audioChunks.push(e.data); };
            mediaRecorder.start(1000);

            meetingInterval = setInterval(() => {
                activeMeetingTime.textContent = 'Time: ' + new Date().toLocaleTimeString();
            }, 1000);

        } catch (err) {
            console.error(err);
            alert("Failed to start recording.");
        }
    };

    const appendTranscript = (text) => {
        if (!text.trim()) return;
        
        const isNewSpeaker = lastSpeakerInTranscript !== currentSpeaker;
        const formatted = (isNewSpeaker ? `[${currentSpeaker}]: ` : '') + text;
        meetingTranscript += (meetingTranscript ? ' ' : '') + formatted;
        
        // --- EFFICIENT RENDERING ---
        // If same speaker, append to last div instead of creating a new one
        if (!isNewSpeaker && liveTranscriptContainer.lastElementChild) {
            liveTranscriptContainer.lastElementChild.textContent += ' ' + text;
        } else {
            const div = document.createElement('div');
            div.className = 'transcript-segment' + (isNewSpeaker ? ' new-speaker' : '');
            div.textContent = formatted;
            liveTranscriptContainer.appendChild(div);
        }
        
        liveTranscriptContainer.scrollTop = liveTranscriptContainer.scrollHeight;
        lastSpeakerInTranscript = currentSpeaker;
    };

    const stopMeetingFlow = async () => {
        if (!isMeetingRecording) return;
        
        // --- IMMEDIATE UI FEEDBACK ---
        isMeetingRecording = false;
        activeRecordingModal.classList.remove('open'); // Close instantly
        clearInterval(meetingInterval);
        
        // Restore sidebar buttons
        if (btnStopRecordingSidebar) btnStopRecordingSidebar.style.display = 'none';
        if (btnRecordMeeting) btnRecordMeeting.style.display = 'flex';

        // --- ASYNC CLEANUP ---
        setTimeout(async () => {
            transcript.stopTranscription();
            audio.stopVisualizer(vadIndicator);
            mediaRecorder.stop();

            // Wait a bit for the last mediaRecorder chunks
            setTimeout(async () => {
                const blob = new Blob(audioChunks, { type: 'audio/webm' });
                const filename = `${activeMeetingTitle.textContent.replace(/ /g, '_')}_recording.webm`;
                
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                a.click();

                if (meetingTranscript.trim()) {
                    openNoteModal({
                        title: activeMeetingTitle.textContent,
                        transcript: meetingTranscript,
                        summary: summary.summarizeTranscript(meetingTranscript),
                        date: new Date().toISOString().split('T')[0],
                        time: new Date().toTimeString().split(' ')[0].substring(0, 5),
                        isEvent: true
                    });
                }

                audio.stopAllStreams();
                refreshDashboard();
                resetAudioUI();
            }, 300);
        }, 0);
    };

    const setupSpeakerButtons = () => {
        speakerSelectorContainer.innerHTML = '';
        participantsList.forEach((p, i) => {
            const btn = document.createElement('button');
            btn.className = `btn-speaker ${p === currentSpeaker ? 'active' : ''}`;
            btn.innerHTML = `<span class="speaker-shortcut">${i + 1}</span> ${p}`;
            btn.onclick = () => {
                currentSpeaker = p;
                lastSpeakerInTranscript = null;
                document.querySelectorAll('.btn-speaker').forEach(b => b.classList.toggle('active', b.textContent.includes(p)));
            };
            speakerSelectorContainer.appendChild(btn);
        });
    };

    const resetAudioUI = () => {
        micStatusDot.style.background = '#ccc';
        systemStatusDot.style.background = '#ccc';
        btnConnectMic.textContent = 'Connect';
        btnConnectMic.classList.remove('btn-success');
        btnConnectSystem.textContent = 'Connect';
        btnConnectSystem.classList.remove('btn-success');
        micLevelBar.style.width = '0%';
        systemLevelBar.style.width = '0%';
    };

    // --- Event Listeners ---
    btnNewNote.onclick = () => openNoteModal();
    btnCloseModal.onclick = closeNoteModal;
    btnCancelNote.onclick = closeNoteModal;
    btnSaveNote.onclick = saveNote;
    
    themeToggle.onclick = () => {
        const isLight = document.body.classList.toggle('light-theme');
        localStorage.setItem('theme', isLight ? 'light' : 'dark');
        updateThemeIcon();
    };

    btnToggleSidebar.onclick = () => {
        const collapsed = sidebar.classList.toggle('collapsed');
        localStorage.setItem('sidebarCollapsed', collapsed);
    };

    navAllNotes.onclick = (e) => {
        e.preventDefault();
        currentView = 'all';
        currentFolderId = null;
        isEventFilter = false;
        navAllNotes.classList.add('active');
        navTrash.classList.remove('active');
        refreshDashboard();
        refreshFolders();
    };

    navTrash.onclick = (e) => {
        e.preventDefault();
        currentView = 'trash';
        currentFolderId = null;
        isEventFilter = false;
        navTrash.classList.add('active');
        navAllNotes.classList.remove('active');
        refreshDashboard();
        refreshFolders();
    };

    searchInput.oninput = (e) => {
        searchQuery = e.target.value;
        refreshDashboard();
    };

    // Export
    btnExport.onclick = (e) => {
        e.stopPropagation();
        exportDropdownContainer.classList.toggle('open');
    };

    exportItems.forEach(item => {
        item.onclick = (e) => {
            e.stopPropagation();
            handleExport(item.getAttribute('data-format'));
        };
    });

    document.addEventListener('click', (e) => {
        if (exportDropdownContainer && !exportDropdownContainer.contains(e.target)) exportDropdownContainer.classList.remove('open');
    });

    // Calendar
    btnCalendar.onclick = () => calendar.openCalendar(calendarModal, calendarDaysGrid, calendarCurrentMonth, (note) => openNoteModal(note));
    btnCloseCalendar.onclick = () => calendar.closeCalendar(calendarModal);
    btnPrevMonth.onclick = () => calendar.navigateMonth(-1, calendarDaysGrid, calendarCurrentMonth, (note) => openNoteModal(note), calendarModal);
    btnNextMonth.onclick = () => calendar.navigateMonth(1, calendarDaysGrid, calendarCurrentMonth, (note) => openNoteModal(note), calendarModal);
    btnImportICS.onclick = () => icsFileInput.click();
    
    icsFileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            calendar.parseICS(event.target.result);
            calendar.renderCalendar(calendarDaysGrid, calendarCurrentMonth, { onEdit: (note) => openNoteModal(note), onClose: () => calendar.closeCalendar(calendarModal) });
            alert('Calendar synced!');
        };
        reader.readAsText(file);
    };

    // Manual Event listeners
    btnScheduleEvent.onclick = openEventModal;
    btnCloseEventModal.onclick = closeEventModal;
    btnCancelEvent.onclick = closeEventModal;
    btnSaveEvent.onclick = saveEvent;

    // Folder Modal listeners
    const btnAddFolderSidebar = document.getElementById('btn-add-folder');
    if (btnAddFolderSidebar) btnAddFolderSidebar.onclick = openFolderModal;
    
    btnCloseFolderModal.onclick = closeFolderModal;
    btnCancelFolder.onclick = closeFolderModal;
    btnConfirmFolder.onclick = createFolder;
    folderNameInput.onkeypress = (e) => { if (e.key === 'Enter') createFolder(); };

    // Meetings
    btnRecordMeeting.onclick = () => {
        meetingTopicInput.value = '';
        meetingParticipantsInput.value = '';
        meetingSetupModal.classList.add('open');
    };

    btnCloseMeetingSetup.onclick = btnCancelMeeting.onclick = () => {
        meetingSetupModal.classList.remove('open');
        audio.stopAllStreams();
        resetAudioUI();
    };

    btnConnectMic.onclick = async () => {
        try {
            const stream = await audio.connectMicrophone(micSelect.value);
            micStatusDot.style.background = '#2ecc71';
            btnConnectMic.textContent = 'Connected';
            btnConnectMic.classList.add('btn-success');
            updateLevelMonitor(stream, micLevelBar);
        } catch (err) { alert("Mic failed"); }
    };

    btnRefreshMics.onclick = async () => {
        btnRefreshMics.style.transform = 'rotate(360deg)';
        btnRefreshMics.style.transition = 'transform 0.5s ease';
        await updateMicList();
        setTimeout(() => {
            btnRefreshMics.style.transform = 'none';
            btnRefreshMics.style.transition = 'none';
        }, 500);
    };

    btnConnectSystem.onclick = async () => {
        try {
            const stream = await audio.connectSystemAudio();
            systemStatusDot.style.background = '#2ecc71';
            btnConnectSystem.textContent = 'Connected';
            btnConnectSystem.classList.add('btn-success');
            updateLevelMonitor(stream, systemLevelBar);
        } catch (err) {
            if (err.message === 'NO_AUDIO_TRACKS') {
                // Try fallback: auto-connect via Virtual Mic if available
                try {
                    const devices = await navigator.mediaDevices.enumerateDevices();
                    const virtualMic = devices.find(d => d.kind === 'audioinput' && d.label.includes('Virtual_Microphone_Input'));
                    
                    if (virtualMic) {
                        const stream = await audio.connectSystemViaVirtualMic(virtualMic.deviceId);
                        systemStatusDot.style.background = '#2ecc71';
                        btnConnectSystem.textContent = 'Connected (Virtual Mic)';
                        btnConnectSystem.classList.add('btn-success');
                        updateLevelMonitor(stream, systemLevelBar);
                        recordingStatus.innerHTML = '<i class="ph ph-check-circle" style="color:#2ecc71;"></i> System audio connected via Virtual Mic — capturing mic + system audio.';
                        return;
                    }
                } catch (fallbackErr) {
                    console.error('Virtual Mic fallback failed:', fallbackErr);
                }
                // No Virtual Mic available — show helpful guidance
                alert("No audio tracks found from screen share.\n\nTo capture system audio on Linux:\n1. Run ./setup_virtual_mic.sh in a terminal\n2. Click the refresh button next to the Microphone dropdown\n3. Select 'Virtual_Microphone_Input' as your mic — it captures both your voice and system audio.\n\nAlternatively, select a Chrome Tab (not Entire Screen) and check 'Share tab audio'.");
            } else {
                alert(err.message);
            }
        }
    };

    btnStartRecording.onclick = startMeetingFlow;
    btnStopRecording.onclick = stopMeetingFlow;
    if (btnStopRecordingSidebar) btnStopRecordingSidebar.onclick = stopMeetingFlow;

    initApp();
});
