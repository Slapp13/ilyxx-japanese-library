(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(label, action, className) {
    const node = el('button', label, className);
    node.type = 'button';
    node.onclick = action;
    return node;
  }
  function read(key) {
    try { return JSON.parse(localStorage.getItem('ilyxx.' + key)); } catch { return null; }
  }
  function save(key, value) {
    try { localStorage.setItem('ilyxx.' + key, JSON.stringify(value)); } catch { /* Session only */ }
  }
  const genres = {'kampus/':'Jelajah', 'late-sunday/':'Jelajah', 'skyrush/':'Balapan',
    'krillnesia/':'Asah otak', 'arrow/':'Asah otak', 'block-puzzle/':'Asah otak'};
  const catalog = [...document.querySelectorAll('.book, .games article, .ai-box')].map(card => {
    const link = card.querySelector('[data-book-link]');
    const id = link.dataset.bookLink;
    const genre = genres[id];
    const name = card.querySelector('h3').textContent.trim();
    const kind = genre || card.querySelector('.topic span')?.textContent || 'Asisten AI';
    const desc = card.querySelector('p').textContent;
    return {card, id, name, kind, genre, desc, href:link.getAttribute('href')};
  });
  const stored = read('favorites');
  const saved = new Set(Array.isArray(stored) ? stored : []);
  const shelf = $('#saved');
  function updateShelf() {
    shelf.replaceChildren(el('strong','Favorit'));
    for (const id of saved) {
      const item = catalog.find(x => x.id === id);
      if (!item) continue;
      const link = el('a',item.name);
      link.href = item.href;
      shelf.append(link);
    }
    shelf.hidden = shelf.childElementCount === 1;
    document.querySelectorAll('.keep').forEach(node => {
      node.setAttribute('aria-pressed',String(saved.has(node.dataset.key)));
    });
  }
  function bookmark(item) {
    const btn = button('', () => {
      if (saved.has(item.id)) saved.delete(item.id);
      else saved.add(item.id);
      save('favorites',[...saved]);
      updateShelf();
    },'keep');
    btn.title = 'Favorit · ' + item.name;
    btn.setAttribute('aria-label',btn.title);
    btn.dataset.key = item.id;
    btn.setAttribute('aria-pressed',String(saved.has(item.id)));
    btn.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-5z"/></svg>';
    return btn;
  }
  for (const item of catalog) {
    const slot = item.card.querySelector('.cardfoot, .sensei-links') || item.card;
    slot.append(bookmark(item));
  }
  updateShelf();
  document.querySelectorAll('[data-genre]').forEach(filter => {
    filter.onclick = () => {
      document.querySelectorAll('[data-genre]').forEach(n => n.setAttribute('aria-pressed',String(n === filter)));
      catalog.filter(x => x.genre).forEach(x => {
        x.card.hidden = Boolean(filter.dataset.genre && filter.dataset.genre !== x.genre);
      });
    };
  });

  const routes = {
    kana: [['Kenali hiragana dan katakana','michi/#/kana'],['Buka bab pertama N5','michi/#/bab/1'],['Ulang dengan kartu','michi/#/kartu']],
    n4: [['Uji dasar N5','michi/#/ujian/N5'],['Mulai bab 26','michi/#/bab/26'],['Baca cerita di Yomify','yomify/']],
    n3: [['Bangun kosakata','n3-tango/#ch1'],['Pelajari pola kalimat','nihongo-no-mori/?bab=grammar-part-1'],['Coba simulasi N3','nihongo-no-mori/?bab=mock-exam-1']],
    english: [['Cek level bahasa Inggris','english/#placement'],['Lanjutkan perjalanan','english/'],['Bahas soal dengan Ily','ily-sensei/']]
  };
  const journey = $('#journey');
  const goal = read('route');
  if (Object.hasOwn(routes, goal)) journey.value = goal;
  function showRoute() {
    $('#route-ticket ol').replaceChildren(...routes[journey.value].map(([name,href]) => {
      const step = el('li');
      const link = el('a',name);
      link.href = href;
      step.append(link);
      return step;
    }));
    $('#route-ticket').hidden = $('[data-lang=all]').getAttribute('aria-pressed') !== 'true';
  }
  journey.onchange = () => {
    save('route', journey.value);
    showRoute();
  };
  showRoute();

  let data;
  function index() {
    if (!data) data = fetch('assets/data/search_index.json').then(res => {
      if (!res.ok) throw Error('Index unavailable');
      return res.json();
    }).catch(error => { data = null; throw error; });
    return data;
  }
  const dialog = el('dialog', '', 'discover');
  dialog.setAttribute('aria-labelledby','discover-title');
  document.body.append(dialog);
  const title = el('h2');
  title.id = 'discover-title';
  title.tabIndex = -1;
  const header = el('header');
  const close = button('×',() => dialog.close());
  close.setAttribute('aria-label','Tutup');
  header.append(title, close);
  const panel = el('div','','discover-body');
  dialog.append(header,panel);
  dialog.onclick = e => {
    if (e.target === dialog && !dialog.matches(':hover')) dialog.close();
  };
  function open(label) {
    title.textContent = label;
    panel.replaceChildren();
    if (!dialog.open) dialog.showModal();
    title.focus();
    dialog.scrollTop = 0;
  }
  const wordUrl = id => 'nihongo-no-mori/?bab=vocab-list&jump=word-' + id;
  const normalize = str => str.normalize('NFKC').toLowerCase().trim();
  function search() {
    open('Cari di ilyxx.dev');
    const input = el('input');
    input.type = 'search';
    input.placeholder = 'Kata, arti, tata bahasa, atau game…';
    input.setAttribute('aria-label',input.placeholder);
    const status = el('p','','result-note');
    status.setAttribute('role','status');
    const list = el('div','','hit-list');
    panel.append(input,status,list);
    input.focus();
    const pages = [...catalog, {name:'Krillnesia Online',kind:'Game',desc:'Main daring',href:'krillnesia/online/'}];
    let terms = [];
    let loading = 'Memuat kamus…';
    let limit;
    function render(more = false) {
      if (!more) limit = 15;
      const q = normalize(input.value);
      const matches = q ? [...pages,...terms].map(item => {
        const name = normalize(item.name);
        const rank = name === q ? 0 : name.startsWith(q) ? 1 : name.includes(q) ? 2 :
          normalize([item.kind,item.desc,item.genre && 'game'].join(' ')).includes(q) ? 3 : 4;
        return {item,rank};
      }).filter(x => x.rank < 4).sort((a,b) => a.rank-b.rank).map(x => x.item) : pages;
      status.textContent = q ? [matches.length ? matches.length + ' hasil' : 'Tidak ada hasil. Coba kata lain.', loading].filter(Boolean).join(' · ') : 'Materi, game, dan asisten';
      list.replaceChildren();
      for (const item of matches.slice(0,limit)) {
        const row = el('div');
        const link = el('a');
        link.href = item.href;
        link.append(el('b',item.name), el('small',item.kind + (item.id ? '' : ' · ' + item.desc)));
        row.append(link);
        if (item.id) row.append(bookmark(item));
        list.append(row);
      }
      if (matches.length > limit) list.append(button('Lihat lebih banyak',() => {
        const old = limit;
        limit += 20;
        render(true);
        list.children[old].firstChild.focus();
      },'more'));
    }
    input.oninput = () => render();
    panel.onkeydown = e => {
      if (e.isComposing) return;
      const links = [...list.querySelectorAll('a')];
      if (e.key === 'Enter' && e.target === input) links[0]?.click();
      if (!['ArrowDown','ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      const pos = links.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1);
      (links[pos] || input).focus();
    };
    render();
    index().then(({v,g}) => {
      const seen = new Set();
      terms = [...g.map(([id,,no,name,desc]) => ({name,desc,kind:'Pola N3 · '+no,href:'nihongo-no-mori/#'+id})),
        ...v.map(([id,,name,kana,meaning]) => ({name,desc:kana+' · '+meaning,kind:'Kata N3',href:wordUrl(id)}))].filter(item => {
        const key = item.name + ' / ' + item.desc;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      loading = '';
    }).catch(() => { loading = 'Kamus belum tersedia. Periksa koneksi.'; }).finally(() => {
      if (input.isConnected && input.value) render();
    });
  }
  $('.find-site').onclick = search;
  document.addEventListener('keydown', e => {
    if (dialog.open || e.defaultPrevented || e.isComposing || e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (document.querySelector('dialog[open]') || e.target.closest('[aria-modal="true"]')) return;
    if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      search();
    }
  });

  const day = () => new Date().toLocaleDateString('sv-SE');
  function label() {
    const last = read('daily');
    $('#daily').textContent = last?.day === day() ? 'Kuis N3 · ' + last.score + '/5' : 'Kuis N3 · 5 soal';
  }
  label();
  $('#daily').onclick = async () => {
    panel.onkeydown = null;
    open('Kuis kosakata N3');
    const wait = el('p','Menyiapkan soal…');
    panel.append(wait);
    let vocab;
    try { vocab = (await index()).v; }
    catch { wait.textContent = 'Soal belum bisa dimuat. Periksa koneksi lalu coba lagi.'; return; }
    if (!wait.isConnected) return;
    const date = day();
    let seed = Number(date.replaceAll('-',''));
    function pick(n) {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      return Math.floor(seed / 4294967296 * n);
    }
    const pool = vocab.filter(x => x[2] && x[4] && x[4].length < 64);
    function sample() { return pool.splice(pick(pool.length),1)[0]; }
    const wrong = [];
    function question(number) {
      open('Kuis N3 · ' + number + ' dari 5');
      const entry = sample();
      const choices = new Set([entry[4]]);
      while (choices.size < 4) choices.add(sample()[4]);
      const options = [...choices];
      const at = pick(4);
      [options[0], options[at]] = [options[at],options[0]];
      const term = el('div',entry[2],'term');
      term.lang = 'ja';
      const reading = el('p',entry[3],'reading');
      const feedback = el('p');
      feedback.setAttribute('role','status');
      const answers = el('div','','choices');
      panel.append(term,reading,answers,feedback);
      for (const meaning of options) {
        const option = button(meaning, () => {
          const ok = meaning === entry[4];
          if (!ok) { wrong.push(entry); option.classList.add('miss'); }
          for (const btn of answers.children) {
            btn.disabled = true;
            if (btn.textContent === entry[4]) btn.classList.add('right');
          }
          feedback.textContent = ok ? 'Benar!' : 'Jawaban yang tepat adalah ' + entry[4] + '.';
          const next = button(number === 5 ? 'Lihat hasil' : 'Soal berikutnya', () => {
            if (number < 5) return question(number + 1);
            const score = 5 - wrong.length;
            save('daily',{day:date,score});
            label();
            open('Hasil kuis · ' + score + '/5');
            panel.append(el('p',wrong.length ? 'Ketuk kata yang ingin kamu pelajari lagi.' : 'Semua benar! Besok ada lima kata baru.'));
            for (const [id,,name,,meaning] of wrong) {
              const link = el('a',name + ' · ' + meaning,'review');
              link.href = wordUrl(id);
              panel.append(link);
            }
            panel.append(button('Selesai',() => dialog.close(),'next'));
          },'next');
          panel.append(next);
          next.focus();
        });
        answers.append(option);
      }
    }
    question(1);
  };
})();
