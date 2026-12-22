const fallbackImage = '/botanical-placeholder.svg';
const app = document.querySelector('#app');
const state = { plants: [], zones: [], categories: [] };

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

async function getJson(url) {
  const response = await fetch(url);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Data tidak dapat dimuat.');
  return body;
}

function setTheme(dark) {
  document.body.classList.toggle('dark-mode', dark);
  localStorage.setItem('sasanahinggil-theme', dark ? 'gelap' : 'terang');
  const toggle = document.querySelector('.theme-toggle');
  if (toggle) toggle.setAttribute('aria-label', dark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap');
}

function photoFor(plant, large = false) {
  const photo = plant.foto?.[0];
  if (photo) return large ? photo.besar_url : photo.thumbnail_url;
  if (plant.foto_url) return plant.foto_url;
  return fallbackImage;
}

function buildCard(plant) {
  const article = node('article', 'plant-card');
  const link = node('a', 'plant-card-link');
  link.href = `/tumbuhan/${encodeURIComponent(plant.kode)}`;
  const imageWrap = node('div', 'plant-image-wrap');
  const image = node('img', 'plant-image');
  image.src = photoFor(plant);
  image.alt = plant.foto?.length ? `${plant.nama_lokal} (${plant.nama_latin}) — Foto: SasanaHinggil` : `Ilustrasi koleksi SasanaHinggil untuk ${plant.nama_lokal}`;
  image.loading = 'lazy';
  image.onerror = () => { image.onerror = null; image.src = fallbackImage; };
  imageWrap.append(image, node('span', 'plant-code', plant.kode));
  const body = node('div', 'plant-body');
  body.append(node('span', 'plant-category', plant.kategori), node('h3', '', plant.nama_lokal));
  const latin = node('em', '', plant.nama_latin);
  body.lastChild.append(latin);
  const meta = node('div', 'plant-meta');
  meta.append(node('span', '', `☼ ${plant.kebutuhan_cahaya}`), node('span', '', `◌ ${plant.kebutuhan_air}`));
  body.append(meta);
  link.append(imageWrap, body);
  article.append(link);
  return article;
}

function fillSelect(select, items, label, valueKey, nameKey) {
  for (const item of items) {
    const option = document.createElement('option');
    option.value = item[valueKey];
    option.textContent = item[nameKey];
    select.append(option);
  }
  select.setAttribute('aria-label', label);
}

function setupFilters() {
  fillSelect(document.querySelector('#filter-category'), state.categories, 'Filter kategori', 'slug', 'nama');
  fillSelect(document.querySelector('#filter-zone'), state.zones, 'Filter zona', 'kode', 'nama');
  const lights = [...new Set(state.plants.map((plant) => plant.kebutuhan_cahaya))].sort();
  const waters = [...new Set(state.plants.map((plant) => plant.kebutuhan_air))].sort();
  fillSelect(document.querySelector('#filter-light'), lights.map((value) => ({ value, name: value })), 'Filter cahaya', 'value', 'name');
  fillSelect(document.querySelector('#filter-water'), waters.map((value) => ({ value, name: value })), 'Filter kebutuhan air', 'value', 'name');
  const update = () => renderCatalog();
  ['#search-input', '#filter-category', '#filter-zone', '#filter-light', '#filter-water'].forEach((selector) => {
    document.querySelector(selector).addEventListener(selector === '#search-input' ? 'input' : 'change', update);
  });
  document.querySelector('#clear-filters').addEventListener('click', () => {
    document.querySelector('#search-input').value = '';
    ['#filter-category', '#filter-zone', '#filter-light', '#filter-water'].forEach((selector) => { document.querySelector(selector).value = ''; });
    renderCatalog();
  });
}

function renderCatalog() {
  const params = new URLSearchParams();
  const values = { q: '#search-input', kategori: '#filter-category', zona: '#filter-zone', cahaya: '#filter-light', air: '#filter-water' };
  for (const [key, selector] of Object.entries(values)) {
    const value = document.querySelector(selector).value.trim();
    if (value) params.set(key, value);
  }
  const visible = state.plants.filter((plant) => {
    const query = params.get('q')?.toLocaleLowerCase('id');
    return (!query || `${plant.nama_lokal} ${plant.nama_latin}`.toLocaleLowerCase('id').includes(query)) &&
      (!params.has('kategori') || plant.kategori_slug === params.get('kategori')) &&
      (!params.has('zona') || plant.zona_list.some((zone) => zone.kode === params.get('zona'))) &&
      (!params.has('cahaya') || plant.kebutuhan_cahaya === params.get('cahaya')) &&
      (!params.has('air') || plant.kebutuhan_air === params.get('air'));
  });
  const grid = document.querySelector('#plant-grid');
  grid.replaceChildren(...visible.map(buildCard));
  document.querySelector('#result-count').textContent = `${visible.length} dari ${state.plants.length} tumbuhan`;
  document.querySelector('#empty-state').hidden = visible.length > 0;
}

function renderZones() {
  const grid = document.querySelector('#zone-grid');
  grid.replaceChildren(...state.zones.map((zone, index) => {
    const item = node('article', 'zone-item');
    item.append(node('span', 'zone-index', `ZONA 0${index + 1} · ${zone.kode}`), node('h3', '', zone.nama), node('p', '', zone.deskripsi));
    const button = node('button', '', `Lihat ${zone.jumlah_tumbuhan} tumbuhan`);
    button.type = 'button';
    button.append(node('span', '', '↗'));
    button.addEventListener('click', () => {
      document.querySelector('#filter-zone').value = zone.kode;
      renderCatalog();
      location.hash = 'koleksi';
    });
    item.append(button);
    return item;
  }));
}

function renderDetail(plant) {
  app.replaceChildren();
  const page = node('section', 'detail-page');
  const breadcrumb = node('p', 'breadcrumb');
  const home = node('a', '', 'SasanaHinggil'); home.href = '/';
  const collection = node('a', '', 'Koleksi'); collection.href = '/#koleksi';
  breadcrumb.append(home, document.createTextNode('  /  '), collection, document.createTextNode(`  /  ${plant.nama_lokal}`));
  const layout = node('div', 'detail-layout');
  const gallery = node('div', 'detail-gallery');
  const mainImage = node('img', 'detail-main-image');
  const photos = plant.foto?.length ? plant.foto : [{ thumbnail_url: plant.foto_url || fallbackImage, besar_url: plant.foto_url || fallbackImage, file: '' }];
  mainImage.src = photos[0].besar_url || fallbackImage;
  mainImage.alt = plant.foto?.length || plant.foto_url ? `${plant.nama_lokal} (${plant.nama_latin}) — Foto: SasanaHinggil` : `Ilustrasi koleksi SasanaHinggil untuk ${plant.nama_lokal}`;
  mainImage.loading = 'lazy';
  mainImage.onerror = () => { mainImage.onerror = null; mainImage.src = fallbackImage; };
  mainImage.addEventListener('click', () => openLightbox(mainImage.src, mainImage.alt));
  gallery.append(mainImage);
  if (plant.foto?.length > 1) {
    const thumbs = node('div', 'gallery-thumbs');
    plant.foto.forEach((photo, index) => {
      const button = node('button', `gallery-thumb${index === 0 ? ' active' : ''}`);
      button.type = 'button'; button.setAttribute('aria-label', `Tampilkan foto ${index + 1} dari ${plant.foto.length}`);
      const image = node('img'); image.src = photo.thumbnail_url; image.alt = `${plant.nama_lokal} — Foto: SasanaHinggil`; image.loading = 'lazy';
      button.append(image);
      button.addEventListener('click', () => { mainImage.src = photo.besar_url; mainImage.alt = image.alt; thumbs.querySelectorAll('button').forEach((thumb) => thumb.classList.remove('active')); button.classList.add('active'); });
      thumbs.append(button);
    });
    gallery.append(thumbs);
  }
  gallery.append(node('p', 'detail-photo-credit', plant.foto?.length ? `Foto: SasanaHinggil${plant.foto[0].keterangan ? ` · ${plant.foto[0].keterangan}` : ''}` : 'Koleksi tumbuhan SasanaHinggil'));
  const copy = node('div', 'detail-copy');
  const kicker = node('div', 'detail-kicker'); kicker.append(node('span', '', plant.kategori), node('span', 'detail-code', plant.kode));
  copy.append(kicker, node('h1', '', plant.nama_lokal));
  const latin = node('p', 'detail-latin'); const latinEm = node('em', '', plant.nama_latin); latin.append(latinEm);
  copy.append(latin, node('p', 'detail-intro', plant.deskripsi));
  const facts = node('div', 'detail-facts');
  const factPairs = [['Kebutuhan cahaya', plant.kebutuhan_cahaya], ['Kebutuhan air', plant.kebutuhan_air], ['Umur panen', plant.umur_panen || 'Tidak dipanen'], ['Status konservasi', plant.status_konservasi]];
  factPairs.forEach(([label, value]) => { const fact = node('div', 'fact'); fact.append(node('span', 'fact-label', label), node('span', 'fact-value', value)); facts.append(fact); });
  copy.append(facts);
  [['Manfaat', plant.manfaat], ['Tips perawatan', plant.tips_perawatan]].forEach(([title, text]) => { const block = node('section', 'detail-block'); block.append(node('h2', '', title), node('p', '', text)); copy.append(block); });
  const zoneBlock = node('section', 'detail-block'); zoneBlock.append(node('h2', '', 'Lokasi di kebun'));
  const zoneLinks = node('div', 'detail-zone-links');
  (plant.zona_list || []).forEach((zone) => { const link = node('a', 'zone-chip', zone.nama); link.href = `/#zona`; zoneLinks.append(link); });
  zoneBlock.append(zoneLinks); copy.append(zoneBlock);
  layout.append(gallery, copy); page.append(breadcrumb, layout); app.append(page);
  document.title = `${plant.nama_lokal} | SasanaHinggil`;
}

function openLightbox(src, alt) {
  const dialog = document.querySelector('#lightbox');
  dialog.querySelector('img').src = src;
  dialog.querySelector('img').alt = alt;
  dialog.querySelector('p').textContent = alt.startsWith('Ilustrasi') ? 'Ilustrasi cadangan · SasanaHinggil' : 'Foto: SasanaHinggil';
  dialog.showModal();
}

async function initHome() {
  const [plantsResponse, categories, zones, home] = await Promise.all([
    getJson('/api/tumbuhan'), getJson('/api/kategori'), getJson('/api/zona'), getJson('/api/beranda')
  ]);
  state.plants = plantsResponse.data; state.categories = categories; state.zones = zones;
  const heroArtwork = document.querySelector('.hero-art');
  if (home.wallpaper) {
    const wallpaper = document.querySelector('#hero-wallpaper');
    wallpaper.src = home.wallpaper;
    wallpaper.hidden = false;
    heroArtwork.classList.add('has-wallpaper');
  }
  document.querySelector('#stat-plants').textContent = home.stats.tumbuhan;
  document.querySelector('#stat-categories').textContent = home.stats.kategori;
  document.querySelector('#stat-zones').textContent = home.stats.zona;
  setupFilters(); renderCatalog(); renderZones();
}

async function init() {
  setTheme(localStorage.getItem('sasanahinggil-theme') === 'gelap');
  document.querySelector('.theme-toggle').addEventListener('click', () => setTheme(!document.body.classList.contains('dark-mode')));
  document.querySelector('.lightbox-close').addEventListener('click', () => document.querySelector('#lightbox').close());
  document.querySelector('#lightbox').addEventListener('click', (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  const match = location.pathname.match(/^\/tumbuhan\/([^/]+)\/?$/);
  try {
    if (match) renderDetail(await getJson(`/api/tumbuhan/${encodeURIComponent(decodeURIComponent(match[1]))}`));
    else await initHome();
  } catch (error) {
    app.replaceChildren();
    const box = node('section', 'not-found');
    box.append(node('p', 'eyebrow', 'TIDAK DAPAT MEMUAT DATA'), node('h1', '', error.message));
    const link = node('a', 'button button-dark', 'Kembali ke beranda'); link.href = '/'; box.append(link); app.append(box);
  }
}

init();