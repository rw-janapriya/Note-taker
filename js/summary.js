/**
 * Summary Module - Manages live summarization of transcripts
 */

export function summarizeTranscript(text) {
    // Return 100% raw, exact transcription instead of summarized or interpreted text.
    // Disabled any NLP/summarization logic to return the full transcript exactly as spoken as per existing behavior.
    if (!text || text.trim().length === 0) return "Waiting for audio...";
    return text;
}

export function updateLiveSummary(text, container) {
    if (!container) return;
    
    const summary = summarizeTranscript(text);
    if (summary && !summary.includes("No significant content to summarize yet.")) {
        container.innerHTML = summary.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
        // Trigger streaming flash animation
        container.classList.remove('summary-updating');
        // Force reflow so re-adding the class restarts the animation
        void container.offsetWidth;
        container.classList.add('summary-updating');
    }
}
