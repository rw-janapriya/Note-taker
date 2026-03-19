/**
 * API Integration Module
 * You can add your API keys here when you are ready.
 */

const API_CONFIG = {
    apiKey: 'YOUR_API_KEY_HERE',
    baseUrl: 'https://api.example.com/v1' 
};

// Mock data to start with
let localNotes = [
    {
        id: '1',
        title: 'Project Ideas',
        content: '1. Build a new AI agent\n2. Learn WebGL for cool 3D effects\n3. Write a blog post about CSS Grid and Subgrid.',
        date: new Date().toISOString(),
        isDeleted: false,
        deletedAt: null
    },

    {
        id: '2',
        title: 'Meeting Notes: Q3 Sync',
        content: 'Discussed the Q3 roadmap. Key takeaways:\n- Focus on UX\n- Improve performance by 20%\n- Ship the new authentication flow',
        date: new Date(Date.now() - 86400000).toISOString(),
        isDeleted: false,
        deletedAt: null
    }
];

// Helper to save to localStorage
function saveToStorage() {
    localStorage.setItem('notetaker_notes', JSON.stringify(localNotes));
}

// Helper to load from localStorage
function loadFromStorage() {
    const data = localStorage.getItem('notetaker_notes');
    if (data) {
        localNotes = JSON.parse(data);
    }
}

// Initialize from storage on module load
loadFromStorage();

export async function fetchNotes() {
    // Return a promise resolving to local data
    return new Promise(resolve => setTimeout(() => resolve([...localNotes]), 400));
}

export async function createNote(note) {
    const newNote = {
        ...note,
        id: Date.now().toString(),
        date: new Date().toISOString(),
        isDeleted: false,
        deletedAt: null
    };
    localNotes.unshift(newNote); // Add to beginning
    saveToStorage();
    return new Promise(resolve => setTimeout(() => resolve(newNote), 300));
}

export async function updateNote(id, updates) {
    const index = localNotes.findIndex(n => n.id === id);
    if (index > -1) {
        localNotes[index] = { ...localNotes[index], ...updates };
        saveToStorage();
        return new Promise(resolve => setTimeout(() => resolve(localNotes[index]), 300));
    }
    throw new Error('Note not found');
}

export async function deleteNote(id) {
    // Soft delete: Move to trash
    const index = localNotes.findIndex(n => n.id === id);
    if (index > -1) {
        localNotes[index].isDeleted = true;
        localNotes[index].deletedAt = new Date().toISOString();
        saveToStorage();
        return new Promise(resolve => setTimeout(() => resolve(true), 300));
    }
    throw new Error('Note not found');
}

export async function restoreNote(id) {
    const index = localNotes.findIndex(n => n.id === id);
    if (index > -1) {
        localNotes[index].isDeleted = false;
        localNotes[index].deletedAt = null;
        saveToStorage();
        return new Promise(resolve => setTimeout(() => resolve(true), 300));
    }
    throw new Error('Note not found');
}

export async function permanentDeleteNote(id) {
    localNotes = localNotes.filter(n => n.id !== id);
    saveToStorage();
    return new Promise(resolve => setTimeout(() => resolve(true), 300));
}

