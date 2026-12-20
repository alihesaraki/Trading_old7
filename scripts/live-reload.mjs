import { watch } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

export function liveReload(root) {
    const clients = new Set();
    let revision = Date.now(), timer, building = false, pending = false;
    function schedule() {
        clearTimeout(timer);
        timer = setTimeout(rebuild, 250);
    }
    async function rebuild() {
        if (building) { pending = true; return; }
        building = true;
        const ok = await new Promise(resolve => {
            const child = spawn(process.execPath, ['scripts/build-min.mjs'], { cwd: root, stdio: 'inherit' });
            child.once('error', err => { console.error(err); resolve(false); });
            child.once('close', code => resolve(code === 0));
        });
        building = false;
        if (pending) { pending = false; schedule(); return; }
        if (!ok) return console.warn('Build failed; fix and save to retry.');
        revision++;
        for (const res of clients) res.write(`data: ${revision}\n\n`);
        console.log('Live reload: updated');
    }
    function monitor(dir, recursive, match) {
        try {
            watch(join(root, dir), { recursive }, (_, name) => {
                if (name && match.test(name)) schedule();
            }).on('error', console.warn);
        } catch (err) { console.warn('Watcher unavailable:', err.message); }
    }
    monitor('src', true, /\.(?:js|mjs|css|json)$/i);
    monitor('assets/js', false, /\.js$/i);
    monitor('.', false, /^index\.html$/);
    monitor('scripts', false, /^manifest\.mjs$/);
    console.log('Live reload enabled');
    return function handle(req, res, html) {
        const end = (type, body) => res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' }).end(body);
        if (html !== undefined) return end('text/html', html.replace(/<\/body>/i, `<script src="/__dev/reload.js?v=${revision}"></script></body>`));
        if (req.url.startsWith('/__dev/reload.js?')) return end('text/javascript', `(() => {
            if (/^[1-3]$/.test(new URLSearchParams(location.search).get('pane'))) return;
            const version = new URL(document.currentScript.src).searchParams.get('v');
            const events = new EventSource('/__dev/events');
            events.onmessage = e => { if (e.data !== version) { events.close(); location.reload(); } };
        })();`);
        if (req.url !== '/__dev/events') return false;
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.write(`data: ${revision}\n\n`);
        clients.add(res);
        res.once('close', () => clients.delete(res));
        return true;
    };
}
