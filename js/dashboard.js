/**
 * Dashboard Module - Manages rendering and filtering of notes
 */

import { getNotes, softDeleteNote, restoreNoteFromTrash, permanentDeleteNote, getFolders, deleteFolder } from './storage.js';

/**
 * Escapes HTML and handles newlines
 */
function escapeHTML(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML.replace(/\n/g, '<br>');
}

/**
 * Renders the notes grid based on filtering
 */
export function renderDashboard(container, options = {}) {
    if (!container) return;
    
    const { 
        view = 'all', 
        searchQuery = '', 
        folderId = null,
        isEvent = false,
        onEdit = () => {}, 
        onRefresh = () => {}
    } = options;
    
    container.innerHTML = '';
    const allNotes = getNotes();

    // Filter notes
    const filteredNotes = allNotes.filter(note => {
        // View filter (trash vs normal)
        if (view === 'trash') {
            if (!note.isDeleted) return false;
        } else {
            if (note.isDeleted) return false;
            
            // Folder filter
            if (folderId && note.folderId !== folderId) return false;

            // Event filter
            if (isEvent && !note.isEvent) return false;
        }

        // Search filter
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            const titleMatch = (note.title || '').toLowerCase().includes(query);
            const transcriptMatch = (note.transcript || '').toLowerCase().includes(query);
            const summaryMatch = (note.summary || '').toLowerCase().includes(query);
            if (!titleMatch && !transcriptMatch && !summaryMatch) return false;
        }

        return true;
    });

    if (filteredNotes.length === 0) {
        let message = 'No notes found.';
        if (view === 'trash') message = 'Trash is empty.';
        else if (folderId) message = `No notes in this folder.`;
        else if (isEvent) message = 'No events found.';
        
        container.innerHTML = `<div class="empty-state"><i class="ph ph-note-blank" style="font-size: 48px; margin-bottom: 16px; display: block; color: var(--text-secondary); opacity: 0.5;"></i> ${message}</div>`;
        return;
    }

    filteredNotes.forEach(note => {
        const card = document.createElement('div');
        card.className = `note-card ${note.isEvent ? 'is-event' : ''}`;
        
        const actionButtons = note.isDeleted 
            ? `
                <div class="note-actions" style="position: absolute; top: 8px; right: 8px; display: flex; gap: 4px; opacity: 0; transition: opacity var(--transition);">
                    <button class="btn-icon-small restore-btn" title="Restore Note" aria-label="Restore Note" data-id="${note.id}"><i class="ph ph-arrow-counter-clockwise"></i></button>
                    <button class="btn-icon-small permanent-delete-btn" title="Delete Permanently" aria-label="Delete Permanently" data-id="${note.id}"><i class="ph ph-warning-circle" style="color: var(--danger);"></i></button>
                </div>
            `
            : `
                <button class="btn-icon-small delete-btn" title="Move to Trash" aria-label="Delete Note" data-id="${note.id}" style="position: absolute; top: 8px; right: 8px; opacity: 0; transition: opacity var(--transition);">
                    <i class="ph ph-trash"></i>
                </button>
            `;

        card.innerHTML = `
            <i class="ph ph-file-text" style="font-size: 40px; color: var(--accent); display: block;"></i>
            <div class="note-card-header" style="width: 100%; display: flex; flex-direction: column; align-items: center;">
                <h3 class="note-card-title">${escapeHTML(note.title || 'Untitled')}</h3>
            </div>
            ${actionButtons}
            ${note.isEvent ? '<div class="event-marker" style="position: absolute; top: 12px; left: 12px; width: 6px; height: 6px; background: var(--accent); border-radius: 50%;"></div>' : ''}
        `;

        card.onmouseenter = () => { if (card.querySelector('.delete-btn')) card.querySelector('.delete-btn').style.opacity = '1'; if (card.querySelector('.note-actions')) card.querySelector('.note-actions').style.opacity = '1'; };
        card.onmouseleave = () => { if (card.querySelector('.delete-btn')) card.querySelector('.delete-btn').style.opacity = '0'; if (card.querySelector('.note-actions')) card.querySelector('.note-actions').style.opacity = '0'; };

        // Edit listener (only if not deleted)
        if (!note.isDeleted) {
            card.addEventListener('click', (e) => {
                if (!e.target.closest('button')) {
                    onEdit(note);
                }
            });
        }

        // Delete listener (soft delete)
        const deleteBtn = card.querySelector('.delete-btn');
        if (deleteBtn) {
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (confirm('Move this note to trash?')) {
                    softDeleteNote(note.id);
                    onRefresh();
                }
            });
        }

        // Restore listener
        const restoreBtn = card.querySelector('.restore-btn');
        if (restoreBtn) {
            restoreBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                restoreNoteFromTrash(note.id);
                onRefresh();
            });
        }

        // Permanent Delete listener
        const permDeleteBtn = card.querySelector('.permanent-delete-btn');
        if (permDeleteBtn) {
            permDeleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (confirm('This will permanently delete the note. This action cannot be undone. Proceed?')) {
                    permanentDeleteNote(note.id);
                    onRefresh();
                }
            });
        }

        container.appendChild(card);
    });
}

/**
 * Renders the folder grid on the dashboard
 */
export function renderFolders(container, options = {}) {
    if (!container) return;
    
    const { activeFolderId, onFolderClick, onRename, onDelete, onCreateFolder } = options;
    const folders = getFolders();
    const allNotes = getNotes().filter(n => !n.isDeleted);
    
    container.innerHTML = `
        <div class="folders-header">
            <h2 class="nav-section-title" style="padding: 0; margin: 0;">Folders</h2>
        </div>
        <div class="folders-grid" id="folders-grid">
            <!-- Folder cards will be injected here -->
        </div>
    `;

    const grid = container.querySelector('#folders-grid');

    folders.forEach(folder => {
        const card = document.createElement('div');
        card.className = `folder-card ${folder.id === activeFolderId ? 'active' : ''}`;
        
        card.innerHTML = `
            <i class="ph ph-folder" style="font-size: 40px; color: var(--accent); display: block;"></i>
            <div class="folder-info">
                <span class="folder-name" title="${folder.name}">${folder.name}</span>
            </div>
            <button class="btn-icon-small folder-delete" title="Delete Folder" data-id="${folder.id}">
                <i class="ph ph-x"></i>
            </button>
        `;
        
        card.onclick = (e) => {
            if (e.target.closest('.folder-delete')) {
                e.stopPropagation();
                onDelete(folder);
            } else {
                onFolderClick(folder.id === activeFolderId ? null : folder.id); // Toggle filter
            }
        };

        grid.appendChild(card);
    });
}
