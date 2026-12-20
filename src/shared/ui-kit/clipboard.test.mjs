import test from 'node:test';
import assert from 'node:assert/strict';
import { copyText } from './clipboard.js';

function install(t, key, value) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
        if (original) Object.defineProperty(globalThis, key, original);
        else delete globalThis[key];
    });
}
test('native clipboard receives exact text', async t => {
    let copied;
    install(t, 'navigator', { clipboard: { writeText(text) { copied = text; } } });
    assert.equal(await copyText('#abc123'), true);
    assert.equal(copied, '#abc123');
});
for (const success of [true, false]) {
    test(`denied clipboard cleans up after fallback (success=${success})`, async t => {
        let removed = false;
        const field = { style: {}, select() {}, remove() { removed = true; } };
        install(t, 'navigator', { clipboard: { writeText: async () => { throw Error('Denied'); } } });
        install(t, 'document', {
            createElement: () => field, body: { appendChild() {} },
            execCommand() { if (!success) throw Error('Blocked'); return true; }
        });
        assert.equal(await copyText('42'), success);
        assert.equal(field.value, '42');
        assert.equal(removed, true);
    });
}
