import { $ } from '../../shared/platform/bootstrap.js';
import { EXCHANGE, EXCHANGE_CHOICES, saveExchangeChoice } from '../../shared/platform/exchange.js';
/* ---------- Exchange dropdown (watchlist header) ----------
   A listbox button: it shows the exchange this page runs on, the menu lists every registered exchange. Choosing another one stores the choice and
   reloads the page: a page always runs against ONE exchange (see EXCHANGE_ID in bootstrap.js), which keeps requests, sockets and the coin table
   from ever mixing two markets. Keyboard: Enter / Space / ArrowDown open, arrows + Home / End move, Enter / Space choose, Escape closes. */
function bindExchangeDropdown() {
    const button = $('exchangeBtn'), menu = $('exchangeMenu');
    if (!button || !menu) return;
    let activeIndex = 0;

    function renderMenu() {
        menu.replaceChildren(...EXCHANGE_CHOICES.map(choice => {
            const option = document.createElement('button');
            option.type = 'button';
            option.className = 'ex-opt';
            option.setAttribute('role', 'option');
            option.dataset.exchange = choice.id;
            option.setAttribute('aria-selected', String(choice.id === EXCHANGE.id));
            option.tabIndex = -1;
            const name = document.createElement('span');
            name.textContent = choice.label;
            const mark = document.createElement('i');
            mark.className = 'ex-check';
            mark.setAttribute('aria-hidden', 'true');
            option.append(name, mark);
            return option;
        }));
    }
    const options = () => [...menu.children];
    function focusOption(index) {
        const list = options();
        activeIndex = (index + list.length) % list.length;
        list[activeIndex].focus({ preventScroll: true });
    }
    function placeMenu() {
        const r = button.getBoundingClientRect();
        menu.style.insetBlockStart = r.bottom + 4 + 'px';
        menu.style.insetInlineStart = Math.max(4, Math.min(r.left, innerWidth - menu.offsetWidth - 4)) + 'px';
    }
    function openMenu() {
        if (!menu.hidden) return;
        menu.hidden = false;
        button.setAttribute('aria-expanded', 'true');
        placeMenu();
        focusOption(EXCHANGE_CHOICES.findIndex(c => c.id === EXCHANGE.id));
    }
    function closeMenu(returnFocus = false) {
        if (menu.hidden) return;
        menu.hidden = true;
        button.setAttribute('aria-expanded', 'false');
        if (returnFocus) button.focus({ preventScroll: true });
    }
    function choose(id) {
        if (id === EXCHANGE.id) { closeMenu(true); return; }
        if (!saveExchangeChoice(id)) { /* storage blocked: the choice could not survive the reload */
            button.title = 'Could not save the exchange choice (browser storage is blocked)';
            closeMenu(true);
            return;
        }
        closeMenu();
        button.disabled = true;
        button.dataset.busy = 'true';
        $('exchangeLabel').textContent = 'Switching…';
        location.reload();
    }

    renderMenu();
    $('exchangeLabel').textContent = EXCHANGE.shortLabel;
    button.title = `Exchange: ${EXCHANGE.label}`;
    button.onclick = () => (menu.hidden ? openMenu() : closeMenu());
    button.addEventListener('keydown', e => {
        if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); openMenu(); }
    });
    menu.addEventListener('click', e => { const option = e.target.closest('.ex-opt'); if (option) choose(option.dataset.exchange); });
    menu.addEventListener('keydown', e => {
        const key = e.key;
        if (key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(true); }
        else if (key === 'ArrowDown') { e.preventDefault(); focusOption(activeIndex + 1); }
        else if (key === 'ArrowUp') { e.preventDefault(); focusOption(activeIndex - 1); }
        else if (key === 'Home') { e.preventDefault(); focusOption(0); }
        else if (key === 'End') { e.preventDefault(); focusOption(options().length - 1); }
        else if (key === 'Tab') closeMenu();
    });
    document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && !button.contains(e.target)) closeMenu(); }, true);
    addEventListener('resize', () => closeMenu());
    addEventListener('blur', () => closeMenu());
}
bindExchangeDropdown();
