const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const KEY = 'mindtree_v11';

let maps = [];
let active = null;
let selected = null;
let scale = 1;
let drag = null;
let toastTimer;

const id = () => Math.random().toString(36).slice(2, 10);

const colors = ['violet', 'teal', 'amber', 'rose'];

const starter = () => ({
    id: id(),
    title: 'Meu projeto',
    nodes: [
        {
            id: 'root',
            parent: null,
            title: 'Meu projeto',
            note: 'Objetivo principal',
            tag: 'OBJETIVO',
            color: 'violet',
            collapsed: false
        },
        {
            id: 'a',
            parent: 'root',
            title: 'Planejamento',
            note: 'Organizar as etapas',
            tag: 'ETAPA',
            color: 'teal',
            collapsed: false
        },
        {
            id: 'b',
            parent: 'root',
            title: 'Execução',
            note: 'Colocar em prática',
            tag: 'ETAPA',
            color: 'amber',
            collapsed: false
        },
        {
            id: 'c',
            parent: 'a',
            title: 'Pesquisa',
            note: 'Referências e requisitos',
            tag: 'TAREFA',
            color: 'rose',
            collapsed: false
        },
        {
            id: 'd',
            parent: 'a',
            title: 'Cronograma',
            note: 'Prazos e prioridades',
            tag: 'TAREFA',
            color: 'teal',
            collapsed: false
        },
        {
            id: 'e',
            parent: 'b',
            title: 'Desenvolvimento',
            note: 'Construção do projeto',
            tag: 'TAREFA',
            color: 'violet',
            collapsed: false
        }
    ],
    updated: Date.now()
});

function current() {
    return maps.find(m => m.id === active);
}

function save() {
    localStorage.setItem(KEY, JSON.stringify(maps));
    $('#saveStatus').textContent = '● Salvo';
}

function changed() {
    $('#saveStatus').textContent = '● Salvando…';

    clearTimeout(window.st);

    window.st = setTimeout(save, 350);
}

function notify(t) {
    let el = $('#toast');

    el.textContent = t;
    el.classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        el.classList.remove('show');
    }, 1900);
}

function esc(s = '') {
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
}

function descendants(nid) {
    let out = [];

    function walk(p) {
        current().nodes
            .filter(n => n.parent === p)
            .forEach(n => {
                out.push(n.id);
                walk(n.id);
            });
    }

    walk(nid);

    return out;
}

function visibleNodes() {
    let hidden = new Set();

    current().nodes.forEach(n => {
        if (n.collapsed) {
            descendants(n.id).forEach(x => hidden.add(x));
        }
    });

    return current().nodes.filter(n => !hidden.has(n.id));
}

// NOVO SISTEMA DE DISTRIBUIÇÃO AUTOMÁTICA
function layout() {
    const m = current();
    const visible = visibleNodes();
    const byParent = new Map();

    visible.forEach(n => {
        const key = n.parent ?? null;

        if (!byParent.has(key)) {
            byParent.set(key, []);
        }

        byParent.get(key).push(n);
    });

    const children = parent => byParent.get(parent) || [];
    const roots = children(null);

    const xGap = 245;
    const yGap = 145;
    const topPadding = 90;

    let cursor = 0;

    function measure(node) {
        const kids = children(node.id);

        if (!kids.length) {
            node._layoutLeaves = 1;
            return 1;
        }

        const total = kids.reduce(
            (sum, child) => sum + measure(child),
            0
        );

        node._layoutLeaves = total;

        return total;
    }

    roots.forEach(measure);

    function place(node, depth, top) {
        const kids = children(node.id);

        node.x = 90 + depth * xGap;

        if (!kids.length) {
            node.y = topPadding + cursor * yGap;
            cursor++;
            return;
        }

        let childTop = top;

        kids.forEach(child => {
            place(child, depth + 1, childTop);

            childTop += child._layoutLeaves * yGap;
        });

        const first = kids[0];
        const last = kids[kids.length - 1];

        node.y = (first.y + last.y) / 2;
    }

    let rootTop = 0;

    roots.forEach(root => {
        place(root, 0, rootTop);

        rootTop += root._layoutLeaves * yGap + yGap * 0.45;
    });

    if (roots.length) {
        const minY = Math.min(...roots.map(root => root.y));

        const shift = Math.max(
            0,
            topPadding + 35 - minY
        );

        if (shift) {
            roots.forEach(root => {
                const subtreeIds = new Set([
                    root.id,
                    ...descendants(root.id)
                ]);

                visible.forEach(node => {
                    if (subtreeIds.has(node.id)) {
                        node.y += shift;
                    }
                });
            });
        }
    }

    visible.forEach(n => {
        delete n._layoutLeaves;
    });

    return visible;
}
