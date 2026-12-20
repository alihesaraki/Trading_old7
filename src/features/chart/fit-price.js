export function fitPriceLabel(el, text, width) {
    el.textContent = text;
    el.style.fontFamily = 'Arial,sans-serif';
    const digits = text.replace(/\D/g, '').length;
    const units = digits + (text.length - digits) * 0.5;
    el.style.fontSize = Math.min(11, (width - 6) / (0.56 * Math.max(8.5, units))) + 'px';
}
