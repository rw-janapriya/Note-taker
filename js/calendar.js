/**
 * Calendar Module - Manages the system calendar view and syncing
 */

import { getNotes, getEvents } from './storage.js';

let calendarDate = new Date();
let importedEvents = [];

export function openCalendar(modal, daysGrid, monthLabel, onEdit) {
    modal.classList.add('open');
    renderCalendar(daysGrid, monthLabel, { onEdit, onClose: () => closeCalendar(modal) });
}

export function closeCalendar(modal) {
    modal.classList.remove('open');
}

export function navigateMonth(offset, daysGrid, monthLabel, onEdit, modal) {
    calendarDate.setMonth(calendarDate.getMonth() + offset);
    renderCalendar(daysGrid, monthLabel, { onEdit, onClose: () => closeCalendar(modal) });
}

export function renderCalendar(daysGrid, monthLabel, options = {}) {
    if (!daysGrid || !monthLabel) return;
    
    const notes = getNotes();
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    
    monthLabel.textContent = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(calendarDate);
    
    daysGrid.innerHTML = '';
    
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();
    
    // Previous month days
    for (let i = firstDay - 1; i >= 0; i--) {
        const div = document.createElement('div');
        div.className = 'calendar-day other-month';
        div.innerHTML = `<span class="day-number">${prevMonthDays - i}</span>`;
        daysGrid.appendChild(div);
    }
    
    // Current month days
    const today = new Date();
    for (let i = 1; i <= daysInMonth; i++) {
        const div = document.createElement('div');
        const isToday = today.getDate() === i && today.getMonth() === month && today.getFullYear() === year;
        div.className = `calendar-day ${isToday ? 'today' : ''}`;
        div.innerHTML = `<span class="day-number">${i}</span>`;
        
        const dayDate = new Date(year, month, i);
        const dayDateString = dayDate.toDateString();
        const optionsOnEdit = options.onEdit || (() => {});
        const optionsOnClose = options.onClose || (() => {});
        
        // Add Notes (Marked as Events)
        notes.forEach(note => {
            if (note.isEvent && new Date(note.date).toDateString() === dayDateString && !note.isDeleted) {
                const tag = document.createElement('div');
                tag.className = 'event-tag note';
                tag.textContent = note.title || 'Note';
                tag.onclick = (e) => {
                    e.stopPropagation();
                    optionsOnClose(); // Close calendar modal
                    optionsOnEdit(note); // Open note modal
                };
                div.appendChild(tag);
            }
        });

        // Add Manual Events
        const manualEvents = getEvents();
        manualEvents.forEach(event => {
            if (new Date(event.date).toDateString() === dayDateString) {
                const tag = document.createElement('div');
                tag.className = 'event-tag manual';
                tag.style.background = 'rgba(46, 204, 113, 0.2)';
                tag.style.borderLeft = '3px solid #2ecc71';
                tag.textContent = event.title;
                tag.onclick = (e) => {
                    e.stopPropagation();
                    if (event.noteId) {
                        const note = notes.find(n => n.id === event.noteId);
                        if (note) {
                            optionsOnClose();
                            optionsOnEdit(note);
                        }
                    }
                };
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
        
        daysGrid.appendChild(div);
    }
    
    // Next month days
    const totalSlots = 42; 
    const currentSlots = firstDay + daysInMonth;
    for (let i = 1; i <= totalSlots - currentSlots; i++) {
        const div = document.createElement('div');
        div.className = 'calendar-day other-month';
        div.innerHTML = `<span class="day-number">${i}</span>`;
        daysGrid.appendChild(div);
    }
}

export function parseICS(data) {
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
    return events;
}
