// Menjalankan rangkaian soal: satu layar satu soal, hasil langsung kecuali saat tes.
import { plain, kana, ime, toHira } from './jp.mjs';
import { state, grade, box, tick, save, dayNo } from './store.mjs';
import { $, $$, esc, jp, mixed, icon, speak, speakAll, speakBtn, stop } from './ui.mjs';
import { even } from './kana.mjs';
import { naikkan } from './gerak.mjs';

const flat = (s) => even(toHira(s)).replace(/[\s、。！？!?.,]/g, '');
let active = null;
export const running = () => Boolean(active);

/** root: wadah. o: { judul, soal, tes, keluar(), selesai(hasil), akhir(hasil) => html } */
export function start(root, o) {
  const me = { queue: [...o.soal], at: 0, first: o.soal.filter((q) => q.jenis !== 'kenal').length, right: 0, wrong: [], seen: new Set(), done: 0, chosen: null, closed: false, picked: [] };
  active = me;
  root.innerHTML = `<section class="sesi" aria-labelledby="sesi-judul">
    <header class="sesi-atas"><button class="ikon" type="button" data-s="keluar" aria-label="Keluar dari latihan">${icon('tutup')}</button>
      <div class="ukur" role="progressbar" aria-label="Kemajuan" aria-valuemin="0" aria-valuemax="100"><i></i></div><span class="hitung" aria-hidden="true"></span></header>
    <h1 class="sr" id="sesi-judul" tabindex="-1">${esc(o.judul)}</h1>
    <div class="soal"></div><div class="kaki" aria-live="polite"></div></section>`;
  const body = $('.soal', root), foot = $('.kaki', root);
  const q = () => me.queue[me.at];

  function progress() {
    const p = Math.round((me.at / me.queue.length) * 100), bar = $('.ukur', root);
    bar.setAttribute('aria-valuenow', p); bar.firstChild.style.transform = `scaleX(${p / 100})`;
    $('.hitung', root).textContent = `${Math.min(me.at + 1, me.queue.length)}/${me.queue.length}`;
  }
  const main = (label, dis) => `<button class="btn utama" type="button" data-s="maju"${dis ? ' disabled' : ''}>${label}</button>`;

  function show() {
    stop();
    if (me.at >= me.queue.length) return finish();
    const x = q();
    me.chosen = null; me.closed = false; me.picked = []; me.shown = Date.now();
    progress();
    foot.className = 'kaki';
    const bagian = x.bagian && x.bagian !== me.queue[me.at - 1]?.bagian ? `<p class="bagian">${esc(x.bagian)}</p>` : '';
    const head = `${bagian}<h2 class="tanya" tabindex="-1">${mixed(x.tanya)}</h2>`;
    if (x.jenis === 'kenal') {
      body.innerHTML = `${head}<ul class="kenal">${x.kata.map((g) => `<li><div>${jp(g.w + (g.na ? '[な]' : ''))}<p>${mixed(g.a)}</p>${g.n ? `<small>${mixed(g.n)}</small>` : ''}</div>${speakBtn(g.w)}</li>`).join('')}</ul>`;
      foot.innerHTML = main('Sudah kulihat');
    } else {
      body.innerHTML = head + ask(x) + answer(x);
      foot.innerHTML = x.jenis === 'pilih' ? '' : main('Periksa', true);
      if (x.jenis === 'susun') tiles(x);
      const box = $('input', body);
      if (box) { box.focus({ preventScroll: true }); box.addEventListener('input', () => { const v = $('.hasil-ketik', body); if (v) v.textContent = x.kana ? '' : ime(box.value); $('[data-s=maju]', foot).disabled = !box.value.trim(); }); }
    }
    body.classList.remove('masuk'); void body.offsetWidth; body.classList.add('masuk');
    if (!$('input', body)) $('.tanya', body).focus({ preventScroll: true });
    scrollTo({ top: 0 });
    if (x.suara && x.dengar) speak(x.suara);
    if (x.percakapan) playTalk();
  }
  const playTalk = () => speakAll(q().percakapan.map((d) => ({ text: d[1], who: d[0] })));

  function ask(x) {
    let h = '';
    if (x.teks) h += `<div class="teks-soal"><p class="kecil">${mixed(x.teks.judul)}</p>${x.teks.baris.map((b) => `<p>${jp(b[0])}</p>`).join('')}</div>`;
    if (x.percakapan) h += `<p class="kecil">${mixed(x.adegan)}</p><button class="btn putar" type="button" data-s="percakapan">${icon('putar')} Putar lagi</button>`;
    else if (x.dengar) h += `<button class="btn putar besar" type="button" data-ucap="${esc(x.suara)}">${icon('putar', 32)} Putar lagi</button>`;
    if (x.soal) {
      const t = x.isian ? jp(x.soal).replace('___', '<span class="rumpang" aria-label="bagian kosong"></span>') : jp(x.soal);
      h += `<div class="pokok${x.besar ? ' besar' : ''}">${t}${x.suara && !x.dengar ? speakBtn(x.suara) : ''}</div>`;
    }
    if (x.soalId) h += `<p class="${x.soal ? 'bantu' : 'pokok id'}">${mixed(x.soalId)}</p>`;
    return h;
  }
  function answer(x) {
    if (x.jenis === 'pilih') return `<div class="opsi${x.kotak ? ' kotak' : ''}">${x.opsi.map((p, i) => `<button type="button" data-o="${i}"><kbd aria-hidden="true">${i + 1}</kbd><span>${p.jp ? jp(p.jp) : mixed(p.id)}</span></button>`).join('')}</div>`;
    if (x.jenis === 'ketik') return `<label class="ketik"><span class="kecil">${x.kana ? 'Contoh: sakura' : 'Bisa dengan huruf Latin, misalnya tabemasu'}</span><input type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" ${x.kana ? '' : 'lang="ja"'}><span class="hasil-ketik" lang="ja" aria-hidden="true"></span></label>`;
    return '<div class="jalur" aria-label="Kalimatmu"></div><div class="kepingan" aria-label="Pilihan potongan"></div>';
  }
  function tiles(x) {
    const line = $('.jalur', body), bank = $('.kepingan', body);
    line.innerHTML = me.picked.map((i) => `<button type="button" data-lepas="${i}">${jp(x.kepingan[i])}</button>`).join('') || '<span class="kecil">Ketuk potongan di bawah.</span>';
    bank.innerHTML = x.kepingan.map((t, i) => `<button type="button" data-ambil="${i}"${me.picked.includes(i) ? ' disabled' : ''}>${jp(t)}</button>`).join('');
    const go = $('[data-s=maju]', foot); if (go && !me.closed) go.disabled = me.picked.length !== x.kepingan.length;
  }

  /** Kata baru masuk kotak pertama. Setelah itu kotaknya hanya naik saat memang waktunya diulang. */
  function note(id, good) {
    if ((me.graded ??= new Set()).has(id)) return;
    me.graded.add(id);
    if (o.belajar) { if (box(id) < 0) grade(id, false); return; }
    if (box(id) >= 0 && (!good || state.kata[id][1] <= dayNo())) grade(id, good);
  }
  /** ok: true, false, atau 'lain' untuk urutan yang benar tetapi kurang lazim. */
  function judge(ok, mine = '') {
    const x = q();
    if (me.closed) return;
    me.closed = true;
    const good = ok !== false, again = me.seen.has(x);
    if (!again) {
      tick();
      if (good) me.right++; else me.wrong.push({ q: x, mine });
      if (x.kata) note(x.kata, good);
      if (x.huruf) state.kana[x.huruf] = Math.max(0, Math.min(5, (state.kana[x.huruf] || 0) + (good ? 1 : -1)));
      save();
    }
    if (o.tes) { me.at++; return show(); }
    if (!good) { me.seen.add(x); me.queue.push(x); }
    if (x.jenis === 'pilih') $$('[data-o]', body).forEach((b, i) => { b.disabled = true; if (x.opsi[i].ok) b.classList.add('benar'); else if (i === me.chosen) b.classList.add('salah'); });
    else if (x.jenis === 'ketik') $('input', body).disabled = true;
    const hole = $('.rumpang', body); if (hole) { hole.innerHTML = jp(x.opsi.find((p) => p.ok).jp); hole.classList.add('isi'); }
    foot.className = `kaki ${good ? 'baik' : 'kurang'}`;
    foot.innerHTML = `<div class="ulas"><p class="nilai">${ok === 'lain' ? 'Bisa, tapi urutan yang lazim:' : good ? 'Benar' : 'Belum tepat'}</p>
      ${good && ok !== 'lain' && x.jenis === 'pilih' && !x.isian && !x.dengar && !x.besar ? '' : `<p class="kunci">${/[\u3041-\u9fff]/.test(x.jawab) ? jp(x.jawab) : esc(x.jawab)}${x.suaraAkhir || x.suara ? speakBtn(x.suaraAkhir || x.suara) : ''}</p>`}
      ${x.arti ? `<p>${mixed(x.arti)}</p>` : ''}${x.bukti ? `<p class="kecil">Di teks: ${mixed(x.bukti)}</p>` : ''}${x.why ? `<p class="kecil">${mixed(x.why)}</p>` : ''}</div>${main('Lanjut')}`;
    if (x.suaraAkhir && !x.dengar) speak(x.suaraAkhir);
    $('[data-s=maju]', foot).focus({ preventScroll: true });
  }
  function check() {
    const x = q();
    if (x.jenis === 'ketik') { const raw = $('input', body).value; const v = flat(ime(raw.trim().replace(/ /g, ''), true)); judge(x.benar.some((b) => flat(b) === v), raw); }
    else if (x.jenis === 'susun') { const v = me.picked.map((i) => plain(x.kepingan[i])).join(''); const i = x.benar.indexOf(v); judge(i === 0 ? true : i > 0 ? 'lain' : false, me.picked.map((k) => x.kepingan[k]).join(' ')); }
  }
  function advance() {
    if (q().jenis === 'kenal' || me.closed) { me.at++; show(); } else check();
  }
  function finish() {
    active = null; stop();
    const score = me.first ? Math.round((me.right / me.first) * 100) : 100, r = { score, right: me.right, total: me.first, wrong: me.wrong, soal: o.soal };
    save(); o.selesai?.(r);
    const parts = [...new Set(o.soal.map((x) => x.bagian).filter(Boolean))];
    root.innerHTML = `<section class="hasil"><div class="hasil-atas"><div class="nilai-akhir${score === 100 ? ' penuh' : ''}"><b>${score}</b><span>dari 100</span></div></div>
      <h1 tabindex="-1">${esc(o.kepala?.(r) || 'Latihan selesai')}</h1><p>${me.right} dari ${me.first} soal benar${o.tes ? '' : ' pada percobaan pertama'}.</p>
      ${parts.length ? `<dl class="rincian">${parts.map((p) => { const all = o.soal.filter((x) => x.bagian === p).length, bad = me.wrong.filter((w) => w.q.bagian === p).length; return `<div><dt>${p}</dt><dd>${all - bad}/${all}</dd></div>`; }).join('')}</dl>` : ''}
      <div class="aksi">${o.akhir?.(r) || ''}</div>
      ${me.wrong.length ? `<h2>Yang perlu dilihat lagi</h2><ol class="salah-daftar">${me.wrong.map(({ q: x, mine }) => `<li>${x.teks || x.percakapan ? `<p>${mixed(x.soal || x.soalId)}</p>` : ''}<p class="kunci">${/[\u3041-\u9fff]/.test(x.jawab) ? jp(x.jawab) : esc(x.jawab)}${x.suaraAkhir || x.suara ? speakBtn(x.suaraAkhir || x.suara) : ''}</p>${x.arti ? `<p>${mixed(x.arti)}</p>` : ''}${mine ? `<p class="kecil">Jawabanmu: ${mixed(mine)}</p>` : ''}${x.why ? `<p class="kecil">${mixed(x.why)}</p>` : ''}</li>`).join('')}</ol>` : ''}</section>`;
    naikkan($('.nilai-akhir b', root), score); $('h1', root).focus({ preventScroll: true }); scrollTo({ top: 0 });
  }

  function choose(i) { const x = q(); if (me.closed || x.jenis !== 'pilih' || !x.opsi[i]) return; me.chosen = i; const p = x.opsi[i]; judge(Boolean(p.ok), p.jp || p.id); }
  root.onclick = (e) => {
    const b = e.target.closest('button'); if (!b || active !== me) return;
    if (b.dataset.s === 'keluar') { active = null; stop(); o.keluar(); }
    else if (b.dataset.s === 'maju') advance();
    else if (b.dataset.s === 'percakapan') playTalk();
    else if (b.dataset.o) choose(+b.dataset.o);
    else if (b.dataset.ambil && !me.closed) { me.picked.push(+b.dataset.ambil); tiles(q()); }
    else if (b.dataset.lepas && !me.closed) { me.picked = me.picked.filter((i) => i !== +b.dataset.lepas); tiles(q()); }
  };
  root.onkeydown = null;
  me.key = (e) => {
    if (active !== me || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter' && !e.target.closest('button')) { const b = $('[data-s=maju]', foot); if (b && !b.disabled) { e.preventDefault(); advance(); } }
    else if (/^[1-4]$/.test(e.key) && e.target.tagName !== 'INPUT') choose(+e.key - 1);
  };
  addEventListener('keydown', me.key);
  show();
  return () => { removeEventListener('keydown', me.key); root.onclick = null; if (active === me) active = null; stop(); };
}
