// @ts-check
/** @param {string} text @returns {Promise<boolean>} */
export async function copyText(text) {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // Permission denied: try the same fallback as on non-secure pages.
    }
    const field = document.createElement('textarea');
    try {
        field.value = text;
        field.readOnly = true;
        field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
        document.body.appendChild(field);
        field.select();
        return document.execCommand('copy');
    } catch {
        return false;
    } finally {
        field.remove();
    }
}
