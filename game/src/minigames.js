// Three games, three levels each. Resolves 1 when a level is cleared, null on exit.
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);

const el = (parent, tag, text = '', cls = '') => {
  const e = parent.appendChild(document.createElement(tag));
  e.textContent = text;
  e.className = cls;
  return e;
};

export function play(id, level, show, beep, state) {
  return new Promise(resolve => {
    let done = false, timer;

    const finish = score => {
      if (done) return;
      done = true;
      clearInterval(timer);
      window.activityCancel = null;
      resolve(score);
    };

    window.activityCancel = () => finish(null);

    const start = () => {
      clearInterval(timer);

      const title = {
        assignment: ['Paper catch', 'Paper catch', 'Paper catch'],
        exam: ['Memory cards', 'Memory cards', 'Memory cards'],
        group: ['Assign the parts', 'Choose the method', 'Team quiz']
      }[id][level - 1];

      show(`
        <section class="card activity-shell">
          <div class="activity-top">
            <h2>${title}: level ${level}</h2>
            <button id="exitActivity">Exit (Esc)</button>
          </div>
          <div class="activity-body" id="body"></div>
          <p id="status" aria-live="polite"></p>
        </section>
      `);

      document.getElementById('exitActivity').onclick = () => finish(null);

      const body = document.getElementById('body');
      const say = t => {
        document.getElementById('status').textContent = t;
      };

      const win = () => {
        beep([660, 880, 990]);
        say('Level complete!');
        clearInterval(timer);
        setTimeout(() => finish(1), 900);
      };

      const lose = why => {
        clearInterval(timer);
        body.innerHTML = '';
        say(why);
        el(body, 'button', 'Try again').onclick = start;
      };

      ({ assignment, exam, group })[id]({
        body,
        say,
        win,
        lose,
        level,
        beep,
        state,
        alive: () => !done && body.isConnected,
        every: f => {
          timer = setInterval(f, 1000);
        }
      });
    };

    start();
  });
}

function assignment({ body, say, win, lose, level, beep, alive }) {
  const goal = [8, 10, 12][level - 1];
  const speed = [1.5, 2, 2.5][level - 1];

  el(body, 'p', `Catch ${goal} pages. Dodge the red phones. Use arrow keys, A and D, or your mouse.`);

  const c = el(body, 'canvas', '', 'catch');
  c.width = 420;
  c.height = 260;

  const g = c.getContext('2d');

  let x = 210, got = 0, hearts = 3, items = [], wait = 0, last = performance.now();
  const held = new Set();

  const down = e => {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'a', 'd'].includes(k)) {
      e.preventDefault();
      held.add(k);
    }
  };

  const up = e => held.delete(e.key.toLowerCase());

  addEventListener('keydown', down);
  addEventListener('keyup', up);

  c.onpointermove = c.onpointerdown = e => {
    const r = c.getBoundingClientRect();
    x = (e.clientX - r.left) * 420 / r.width;
  };

  const stop = () => {
    removeEventListener('keydown', down);
    removeEventListener('keyup', up);
  };

  const box = (bx, by, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(bx, by, w, h);
  };

  const frame = now => {
    if (!alive() || !c.isConnected) return stop();

    const f = Math.min(3, (now - last) / 16.7);
    last = now;

    x += (
      (held.has('arrowright') || held.has('d')) -
      (held.has('arrowleft') || held.has('a'))
    ) * 6 * f;

    x = Math.max(32, Math.min(388, x));

    if ((wait -= f) <= 0) {
      items.push({
        x: 30 + Math.random() * 360,
        y: -30,
        bad: Math.random() < 0.28
      });
      wait = 60 / speed * 1.3;
    }

    box(0, 0, 420, 260, '#24102f');

    for (const it of items) {
      it.y += speed * f;

      if (it.bad) {
        box(it.x - 9, it.y, 18, 28, '#e0435c');
        box(it.x - 6, it.y + 4, 12, 17, '#2a0c14');
      } else {
        box(it.x - 11, it.y, 22, 28, '#fff6e0');
        for (let i = 6; i < 24; i += 5) {
          box(it.x - 7, it.y + i, 14, 2, '#6d8fb0');
        }
      }

      if (!it.done && it.y > 194 && it.y < 232 && Math.abs(it.x - x) < 36) {
        it.done = true;

        if (it.bad) {
          hearts--;
          beep([180]);
        } else {
          got++;
          beep([700]);
        }
      }
    }

    items = items.filter(it => !it.done && it.y < 270);

    box(x - 32, 220, 24, 8, '#d99a3d');
    box(x - 32, 226, 64, 30, '#f2b64a');

    c.dataset.target = items.find(it => !it.bad)?.x ?? 210;

    say(`Pages ${got}/${goal}   Hearts ${'♥'.repeat(Math.max(0, hearts))}`);

    if (got >= goal) {
      stop();
      return win();
    }

    if (hearts <= 0) {
      stop();
      return lose('Too many distractions.');
    }

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

// 8x8 pixel icons: [colour, rows as hex]
const ICONS = [
  ['#e0435c', '0066ffff7e3c1800'],
  ['#f2b632', '1818ff7e3c664200'],
  ['#3f8f8a', '7e425a425a427e00'],
  ['#8d5a35', '00247e7f7f7e3c00'],
  ['#f5d84a', '3c7e7e7e3c182418'],
  ['#6c5aa8', '1c38707070783e1c'],
  ['#d97a2b', '609090601e1a1e00'],
  ['#4f9d4f', '08107edbffff7e24']
];

function icon([color, hex]) {
  const c = document.createElement('canvas');
  c.width = c.height = 8;

  const g = c.getContext('2d');
  g.fillStyle = color;

  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      if (parseInt(hex.substr(y * 2, 2), 16) & (128 >> x)) {
        g.fillRect(x, y, 1, 1);
      }
    }
  }

  return c;
}

function exam({ body, say, win, lose, level, beep, alive }) {
  const pairs = [4, 6, 8][level - 1];
  let hearts = [10, 9, 8][level - 1];
  let open = [], found = 0;

  const bar = () => say(`Hearts left: ${'♥'.repeat(hearts)}`);
  bar();

  const grid = el(body, 'div', '', 'cards');

  shuffle([...Array(pairs).keys()].flatMap(i => [i, i])).forEach(k => {
    const card = el(grid, 'button', '');
    const art = card.appendChild(icon(ICONS[k]));

    card.setAttribute('aria-label', 'card');

    card.onclick = () => {
      if (open.length === 2 || card.classList.contains('up')) return;

      card.classList.add('up');
      open.push({ card, k });
      beep([400 + k * 60]);

      if (open.length < 2) return;

      if (open[0].k === k) {
        open = [];
        if (++found === pairs) win();
        return;
      }

      hearts--;
      bar();

      setTimeout(() => {
        if (!alive()) return;

        open.forEach(o => o.card.classList.remove('up'));
        open = [];

        if (!hearts) lose('Out of hearts.');
      }, 800);
    };
  });
}

const SKILLS = ['design', 'research', 'writing'];

// Group Project: uses built-in questions without requiring an AI connection.
function group(ctx) {
  const { body, say, win, level, state, alive } = ctx;

  if (!state.team) {
    el(body, 'p', 'Set up your team first.');

    const name = el(body, 'input');
    name.placeholder = 'Project title';
    name.maxLength = 40;

    const mates = SKILLS.map((s, i) => {
      const m = el(body, 'input');
      m.placeholder = `Teammate ${i + 1} (good at ${s})`;
      m.maxLength = 16;
      return m;
    });

    el(body, 'button', 'Save team').onclick = () => {
      const names = mates.map(m => m.value.trim());

      if (!name.value.trim() || names.some(n => !n) || new Set(names).size < 3) {
        return say('Add a title and three different names.');
      }

      state.team = {
        title: name.value.trim(),
        mates: names.map((n, i) => ({
          name: n,
          skill: SKILLS[i]
        })),
        log: []
      };

      body.innerHTML = '';
      say('');
      group(ctx);
    };

    return;
  }

  const { title, mates, log } = state.team;
  const names = mates.map(m => m.name);

  let qs;

  if (level === 3) {
    qs = shuffle(log).slice(0, 4).map(x => ({
      q: `Earlier you were asked: "${x.q}" What did you decide?`,
      options: x.options,
      answer: x.answer
    }));
  } else {
    const who = (q, i) => ({
      q,
      options: names,
      answer: i,
      why: `${names[i]} is your ${SKILLS[i]} person.`
    });

    qs = level === 1
      ? [
          who(`Who should design the slides for "${title}"?`, 0),
          who('Who should find the sources?', 1),
          who('Who should write the report?', 2)
        ]
      : [
          {
            q: `How will you gather evidence for "${title}"?`,
            options: [
              'Short survey and two studies',
              'One random blog',
              'Guess from memory'
            ],
            answer: 0,
            why: 'You need evidence others can check.'
          },
          {
            q: 'How will the team stay in sync?',
            options: [
              'Wait until the last hour',
              'Shared checklist with owners',
              'Everyone edits everything'
            ],
            answer: 1,
            why: 'Clear owners prevent missing work.'
          },
          {
            q: 'How will you check the final version?',
            options: [
              'Submit without reading',
              'Only check the cover',
              'Peer review against the rubric'
            ],
            answer: 2,
            why: 'The rubric is what gets marked.'
          }
        ];
  }

  let i = 0;

  const ask = () => {
    if (!alive()) return;

    const x = qs[i];

    body.innerHTML = '';
    say(`Question ${i + 1} of ${qs.length}`);
    el(body, 'h3', x.q);

    x.options.forEach((o, k) => {
      const b = el(body, 'button', o, 'wide');

      b.onclick = () => {
        if (k !== x.answer) {
          b.disabled = true;
          return say(x.why || 'Think back and try again.');
        }

        if (level < 3) {
          log.push({
            q: x.q,
            options: x.options,
            answer: x.answer
          });
        }

        if (++i === qs.length) {
          win();
        } else {
          ask();
        }
      };
    });
  };

  ask();
}
