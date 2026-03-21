/**
 * Storage Module - Standardizes note data and manages localStorage
 */

const STORAGE_KEY = 'notes';
const FOLDERS_KEY = 'folders';
const EVENTS_KEY = 'events';

/**
 * Standardizes a note object to the required structure
 */
function standardizeNote(note) {
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0].substring(0, 5);

    return {
        id: note.id || Date.now().toString(),
        title: note.title || "Untitled Meeting",
        transcript: note.transcript || note.content || "",
        summary: note.summary || "",
        date: note.date || dateStr,
        time: note.time || timeStr,
        folder: note.folder || null,
        folderId: note.folderId || null,
        isEvent: note.isEvent || false,
        isDeleted: note.isDeleted || false,
        deletedAt: note.deletedAt || null
    };
}

/**
 * Gets all notes from localStorage
 */
export function getNotes() {
    const rawNotes = localStorage.getItem(STORAGE_KEY);
    let notes = JSON.parse(rawNotes);
    
    // Migration from old key if it exists
    if (!notes) {
        const oldNotes = localStorage.getItem('notetaker_notes');
        if (oldNotes) {
            notes = JSON.parse(oldNotes);
            localStorage.removeItem('notetaker_notes'); // Clean up old key
        } else {
            notes = [];
        }
    }
    
    // Auto-migrate on load if needed
    let needsMigration = false;
    const standardizedNotes = notes.map(note => {
        // Simple check if it follows the new structure (e.g., has 'transcript' instead of just 'content')
        if (note.content !== undefined && note.transcript === undefined) {
            needsMigration = true;
        }
        return standardizeNote(note);
    });

    if (needsMigration) {
        saveAllNotes(standardizedNotes);
    }

    return standardizedNotes;
}

/**
 * Saves all notes to localStorage
 */
export function saveAllNotes(notes) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

/**
 * Saves a single note (create or update)
 */
export function saveNote(noteData) {
    const notes = getNotes();
    const standardized = standardizeNote(noteData);
    
    const index = notes.findIndex(n => n.id === standardized.id);
    if (index !== -1) {
        notes[index] = { ...notes[index], ...standardized };
    } else {
        notes.push(standardized);
    }
    
    saveAllNotes(notes);
    return standardized;
}

/**
 * Gets a note by ID
 */
export function getNoteById(id) {
    const notes = getNotes();
    return notes.find(n => n.id === id);
}

/**
 * Soft deletes a note (moves to trash)
 */
export function softDeleteNote(id) {
    const notes = getNotes();
    const note = notes.find(n => n.id === id);
    if (note) {
        note.isDeleted = true;
        note.deletedAt = new Date().toISOString();
        saveAllNotes(notes);
    }
}

/**
 * Restores a note from trash
 */
export function restoreNoteFromTrash(id) {
    const notes = getNotes();
    const note = notes.find(n => n.id === id);
    if (note) {
        note.isDeleted = false;
        note.deletedAt = null;
        saveAllNotes(notes);
    }
}

/**
 * Permanently deletes a note
 */
export function permanentDeleteNote(id) {
    let notes = getNotes();
    notes = notes.filter(n => n.id !== id);
    saveAllNotes(notes);
}

/**
 * Cleans old trash (older than 30 days)
 */
export function cleanOldTrash() {
    const notes = getNotes();
    const thirtyDaysInMs = 30 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    
    const filteredNotes = notes.filter(note => {
        if (note.isDeleted && note.deletedAt) {
            const deletedTime = new Date(note.deletedAt).getTime();
            return (now - deletedTime) <= thirtyDaysInMs;
        }
        return true;
    });

    if (filteredNotes.length !== notes.length) {
        saveAllNotes(filteredNotes);
    }
}

/**
 * Gets all folders from localStorage
 */
export function getFolders() {
    return JSON.parse(localStorage.getItem(FOLDERS_KEY)) || [];
}

/**
 * Saves a folder (create or update)
 */
export function saveFolder(folderData) {
    const folders = getFolders();
    
    // Check for duplicate names (excluding current folder if updating)
    const isDuplicate = folders.some(f => 
        f.name.toLowerCase() === folderData.name.toLowerCase() && f.id !== folderData.id
    );
    if (isDuplicate) {
        throw new Error("Folder name already exists");
    }

    const folder = {
        id: folderData.id || Date.now().toString(),
        name: folderData.name || "New Folder",
        notes: folderData.notes || [],
        createdAt: folderData.createdAt || new Date().toISOString()
    };
    
    const index = folders.findIndex(f => f.id === folder.id);
    if (index !== -1) {
        folders[index] = { ...folders[index], ...folder };
    } else {
        folders.push(folder);
    }
    
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
    return folder;
}

/**
 * Deletes a folder and unassigns notes
 */
export function deleteFolder(id) {
    let folders = getFolders();
    folders = folders.filter(f => f.id !== id);
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
    
    // Unassign notes from this folder
    const notes = getNotes();
    notes.forEach(note => {
        if (note.folderId === id) {
            note.folderId = null;
            note.folder = null;
        }
    });
    saveAllNotes(notes);
}

/**
 * Assigns a note to a folder
 */
export function addNoteToFolder(noteId, folderId) {
    const notes = getNotes();
    const note = notes.find(n => n.id === noteId);
    if (!note) return;
    
    const oldFolderId = note.folderId;
    note.folderId = folderId;
    
    const folders = getFolders();
    
    // Remove from old folder
    if (oldFolderId) {
        const oldFolder = folders.find(f => f.id === oldFolderId);
        if (oldFolder) {
            oldFolder.notes = oldFolder.notes.filter(id => id !== noteId);
        }
    }
    
    // Add to new folder
    if (folderId) {
        const newFolder = folders.find(f => f.id === folderId);
        if (newFolder) {
            note.folder = newFolder.name;
            if (!newFolder.notes.includes(noteId)) {
                newFolder.notes.push(noteId);
            }
        }
    } else {
        note.folder = null;
    }
    
    saveAllNotes(notes);
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
}

/**
 * Gets all manual events from localStorage
 */
export function getEvents() {
    return JSON.parse(localStorage.getItem(EVENTS_KEY)) || [];
}

/**
 * Saves a manual event (create or update)
 */
export function saveEvent(eventData) {
    const events = getEvents();
    const event = {
        id: eventData.id || Date.now().toString(),
        title: eventData.title || "New Event",
        date: eventData.date || "",
        time: eventData.time || "",
        noteId: eventData.noteId || null
    };
    
    const index = events.findIndex(e => e.id === event.id);
    if (index !== -1) {
        events[index] = { ...events[index], ...event };
    } else {
        events.push(event);
    }
    
    localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
    return event;
}
