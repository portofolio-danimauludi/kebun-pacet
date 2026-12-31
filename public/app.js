const app = document.querySelector('#app');
const state = { plants: [], zones: [], categories: [] };
const catalogState = {
  query: '',
  filters: { category: '', use: '', zone: '', light: '', water: '' },
  visibleCount: 24
};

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

function photoFor(plant) {
  const photo = plant.foto?.[0];
  return photo?.thumbnail_url || plant.foto_url || null;
}

function groupColor(plant) {
  const colors = {
    sayuran: '#81917a',
    buah: '#9a745e',
    herbal: '#718579',
    'tanaman-hias': '#927d73',
    pangan: '#8b8465'
  };
  return colors[plant.kategori_slug] || '#777f70';
}

function benefitLabel(plant) {
  return String(plant.manfaat || '').trim().replace(/[.]+$/, '');
}

function buildCard(plant) {
  const article = node('article', 'plant-card');
  const link = node('a', 'plant-card-link');
  link.href = `/tumbuhan/${encodeURIComponent(plant.kode)}`;
  const imageWrap = node('div', 'plant-image-wrap');
  const photo = photoFor(plant);
  if (photo) {
    const image = node('img', 'plant-image');
    image.src = photo;
    image.alt = `${plant.nama_lokal} (${plant.nama_latin})`;
    image.loading = 'lazy';
    image.onerror = () => image.replaceWith(buildPlantPlaceholder(plant));
    imageWrap.append(image);
  } else {
    imageWrap.append(buildPlantPlaceholder(plant));
  }
  const body = node('div', 'plant-body');
  body.append(node('h3', '', plant.nama_lokal), node('em', 'plant-latin', plant.nama_latin));
  const meta = node('p', 'plant-meta');
  const zones = plant.zona_list?.map((zone) => zone.nama).filter(Boolean) || [];
  meta.textContent = [zones.join(', '), plant.kategori].filter(Boolean).join(' · ');
  body.append(meta);
  const use = benefitLabel(plant);
  if (use) body.append(node('span', 'plant-use-badge', use));
  link.append(imageWrap, body);
  article.append(link);
  return article;
}

function buildPlantPlaceholder(plant) {
  const placeholder = node('div', 'plant-placeholder');
  placeholder.style.setProperty('--plant-group-color', groupColor(plant));
  placeholder.append(node('em', '', plant.nama_latin));
  return placeholder;
}

function fillSelect(select, items, label, valueKey, nameKey) {
  const placeholder = select.options[0];
  select.replaceChildren(placeholder);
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
  const uses = [...new Set(state.plants.map((plant) => String(plant.kegunaan || '').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'id'));
  if (uses.length) {
    document.querySelector('#filter-use-field').hidden = false;
    fillSelect(document.querySelector('#filter-use'), uses.map((value) => ({ value, name: value })), 'Filter kegunaan', 'value', 'name');
  } else {
    document.querySelector('#filter-use-field').hidden = true;
  }
  const lights = [...new Set(state.plants.map((plant) => plant.kebutuhan_cahaya))].sort();
  const waters = [...new Set(state.plants.map((plant) => plant.kebutuhan_air))].sort();
  fillSelect(document.querySelector('#filter-light'), lights.map((value) => ({ value, name: value })), 'Filter cahaya', 'value', 'name');
  fillSelect(document.querySelector('#filter-water'), waters.map((value) => ({ value, name: value })), 'Filter kebutuhan air', 'value', 'name');

  document.querySelector('#catalog-search').addEventListener('submit', (event) => {
    event.preventDefault();
    catalogState.query = document.querySelector('#search-input').value.trim().toLocaleLowerCase('id');
    catalogState.visibleCount = 24;
    renderCatalog();
  });
  const filterPanel = document.querySelector('#filter-panel');
  const filterToggle = document.querySelector('#filter-toggle');
  filterToggle.addEventListener('click', () => {
    filterPanel.hidden = !filterPanel.hidden;
    filterToggle.setAttribute('aria-expanded', String(!filterPanel.hidden));
  });
  document.querySelector('#apply-filters').addEventListener('click', () => {
    catalogState.filters = {
      category: document.querySelector('#filter-category').value,
      use: document.querySelector('#filter-use').value,
      zone: document.querySelector('#filter-zone').value,
      light: document.querySelector('#filter-light').value,
      water: document.querySelector('#filter-water').value
    };
    catalogState.visibleCount = 24;
    renderCatalog();
    filterPanel.hidden = true;
    filterToggle.setAttribute('aria-expanded', 'false');
  });
  document.querySelector('#clear-filters').addEventListener('click', () => {
    document.querySelector('#search-input').value = '';
    ['#filter-category', '#filter-use', '#filter-zone', '#filter-light', '#filter-water'].forEach((selector) => { document.querySelector(selector).value = ''; });
    catalogState.query = '';
    catalogState.filters = { category: '', use: '', zone: '', light: '', water: '' };
    catalogState.visibleCount = 24;
    renderCatalog();
  });
  document.querySelector('#load-more').addEventListener('click', () => {
    catalogState.visibleCount += 24;
    renderCatalog();
  });
}

function renderCatalog() {
  const { category, use, zone, light, water } = catalogState.filters;
  const visible = state.plants.filter((plant) => {
    const nameMatches = !catalogState.query ||
      `${plant.nama_lokal} ${plant.nama_latin}`.toLocaleLowerCase('id').includes(catalogState.query);
    return nameMatches &&
      (!category || plant.kategori_slug === category) &&
      (!use || plant.kegunaan === use) &&
      (!zone || plant.zona_list.some((item) => item.kode === zone)) &&
      (!light || plant.kebutuhan_cahaya === light) &&
      (!water || plant.kebutuhan_air === water);
  });
  const grid = document.querySelector('#plant-grid');
  grid.replaceChildren(...visible.slice(0, catalogState.visibleCount).map(buildCard));
  const isFiltered = Boolean(catalogState.query || category || use || zone || light || water);
  document.querySelector('#result-count').textContent = isFiltered
    ? `${visible.length} dari ${state.plants.length} tumbuhan`
    : `${visible.length} tumbuhan`;
  document.querySelector('#empty-state').hidden = visible.length > 0;
  document.querySelector('#load-more').hidden = visible.length <= catalogState.visibleCount;
  const activeCount = Object.values(catalogState.filters).filter(Boolean).length;
  const activeBadge = document.querySelector('#active-filter-count');
  activeBadge.textContent = activeCount;
  activeBadge.hidden = activeCount === 0;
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
      catalogState.filters.zone = zone.kode;
      catalogState.visibleCount = 24;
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
  const primary = node('div', 'detail-primary');
  const overline = node('p', 'detail-overline', 'Detail Tumbuhan');
  const title = node('h1', 'detail-name', plant.nama_lokal);
  const latin = node('p', 'detail-latin');
  latin.append(node('em', '', plant.nama_latin));
  primary.append(overline, title, latin);

  const photos = plant.foto?.length
    ? plant.foto
    : plant.foto_url
      ? [{ thumbnail_url: plant.foto_url, besar_url: plant.foto_url, url: plant.foto_url }]
      : [];
  const gallery = node('figure', 'detail-gallery');
  const placeholder = () => {
    const block = node('div', 'detail-photo-placeholder');
    let hue = 0;
    for (const character of plant.nama_latin) hue = (hue * 31 + character.charCodeAt(0)) % 360;
    block.style.setProperty('--plant-placeholder-color', `hsl(${hue} 30% 34%)`);
    block.append(node('em', '', plant.nama_latin));
    return block;
  };
  let photoDisplay = null;
  const showPhoto = (photo) => {
    if (!photo) {
      const block = placeholder();
      if (photoDisplay) photoDisplay.replaceWith(block);
      else gallery.prepend(block);
      photoDisplay = block;
      return;
    }
    const image = node('img', 'detail-main-image');
    image.src = photo.besar_url || photo.url;
    image.alt = `${plant.nama_lokal} (${plant.nama_latin})`;
    image.loading = 'lazy';
    image.addEventListener('click', () => openLightbox(image.src, image.alt));
    image.onerror = () => {
      if (photoDisplay === image) {
        const block = placeholder();
        image.replaceWith(block);
        photoDisplay = block;
      }
    };
    if (photoDisplay) photoDisplay.replaceWith(image);
    else gallery.prepend(image);
    photoDisplay = image;
  };
  showPhoto(photos[0]);
  gallery.append(node('figcaption', 'detail-photo-credit', photos.length
    ? [photos[0].fotografer, photos[0].keterangan].filter(Boolean).join(' · ')
    : 'Foto belum tersedia.'));
  primary.append(gallery);

  if (photos.length > 1) {
    const thumbs = node('div', 'gallery-thumbs');
    photos.forEach((photo, index) => {
      const button = node('button', `gallery-thumb${index === 0 ? ' active' : ''}`);
      button.type = 'button'; button.setAttribute('aria-label', `Tampilkan foto ${index + 1} dari ${photos.length}`);
      const image = node('img'); image.src = photo.thumbnail_url || photo.url; image.alt = `${plant.nama_lokal}, foto ${index + 1}`; image.loading = 'lazy';
      button.append(image);
      button.addEventListener('click', () => {
        showPhoto(photo);
        thumbs.querySelectorAll('button').forEach((thumb) => thumb.classList.remove('active'));
        button.classList.add('active');
      });
      thumbs.append(button);
    });
    primary.append(thumbs);
  }

  const description = [plant.deskripsi, plant.manfaat].map((text) => String(text || '').trim()).filter(Boolean);
  if (description.length) {
    const descriptionBlock = node('section', 'detail-description');
    descriptionBlock.append(node('h2', '', 'Deskripsi'));
    description.forEach((paragraph) => descriptionBlock.append(node('p', '', paragraph)));
    primary.append(descriptionBlock);
  }

  const sidebar = node('aside', 'detail-sidebar');
  sidebar.append(node('h2', 'detail-sidebar-heading', 'Informasi tumbuhan'));
  const taxonomy = node('section', 'detail-info-section');
  taxonomy.append(node('h3', '', 'Taksonomi'));
  const taxonomyList = node('dl', 'detail-taxonomy');
  const taxonomyRows = [
    ['Kerajaan', plant.kerajaan],
    ['Divisi', plant.divisi],
    ['Kelas', plant.kelas],
    ['Ordo', plant.ordo],
    ['Famili', plant.famili],
    ['Genus', plant.genus, true],
    ['Spesies', plant.spesies, true]
  ].filter(([, value]) => String(value || '').trim());
  taxonomyRows.forEach(([label, value, italic]) => {
    const row = node('div', 'detail-taxonomy-row');
    row.append(node('dt', '', label));
    const detail = node('dd');
    detail.append(italic ? node('em', '', value) : document.createTextNode(value));
    row.append(detail);
    taxonomyList.append(row);
  });
  if (taxonomyRows.length) taxonomy.append(taxonomyList);
  else taxonomy.append(node('p', 'detail-muted', 'Data taksonomi belum tersedia.'));
  sidebar.append(taxonomy);

  const uses = String(plant.manfaat || '').split(/[;,]/).map((value) => value.trim().replace(/[.]+$/, '')).filter(Boolean);
  if (uses.length) {
    const useSection = node('section', 'detail-info-section');
    useSection.append(node('h3', '', 'Kegunaan'));
    const badges = node('div', 'detail-badges');
    uses.forEach((use) => badges.append(node('span', 'detail-badge', use)));
    useSection.append(badges);
    sidebar.append(useSection);
  }

  const zoneSection = node('section', 'detail-info-section');
  zoneSection.append(node('h3', '', 'Zona lokasi'));
  const zoneLinks = node('div', 'detail-zone-links');
  (plant.zona_list || []).forEach((zone) => {
    const link = node('a', 'zone-chip', zone.nama);
    link.href = '/#zona';
    zoneLinks.append(link);
  });
  zoneSection.append(zoneLinks.children.length ? zoneLinks : node('p', 'detail-muted', 'Lokasi belum ditentukan.'));
  sidebar.append(zoneSection);

  const facts = node('dl', 'detail-sidebar-facts');
  [
    ['Kebutuhan cahaya', plant.kebutuhan_cahaya],
    ['Kebutuhan air', plant.kebutuhan_air],
    ['Umur panen', plant.umur_panen],
    ['Status konservasi', plant.status_konservasi]
  ].filter(([, value]) => String(value || '').trim()).forEach(([label, value]) => {
    const fact = node('div', 'detail-sidebar-fact');
    fact.append(node('dt', '', label), node('dd', '', value));
    facts.append(fact);
  });
  if (facts.children.length) sidebar.append(facts);
  if (String(plant.tips_perawatan || '').trim()) {
    const care = node('section', 'detail-info-section detail-care');
    care.append(node('h3', '', 'Tips perawatan'), node('p', '', plant.tips_perawatan));
    sidebar.append(care);
  }

  layout.append(primary, sidebar);
  page.append(breadcrumb, layout);

  const related = node('section', 'detail-related');
  const relatedHeading = node('div', 'detail-related-heading');
  relatedHeading.append(node('h2', '', 'Tumbuhan terkait'), node('p', '', 'Pilihan dari kelompok, kegunaan, atau kebutuhan tumbuh serupa.'));
  related.append(relatedHeading);
  const relatedGrid = node('div', 'detail-related-grid');
  (plant.terkait || []).forEach((item) => {
    const link = node('a', 'detail-related-card');
    link.href = `/tumbuhan/${encodeURIComponent(item.kode)}`;
    if (item.foto_url) {
      const image = node('img', 'detail-related-image');
      image.src = item.foto_url;
      image.alt = '';
      image.loading = 'lazy';
      image.onerror = () => image.replaceWith(makeRelatedPlaceholder(item));
      link.append(image);
    } else {
      link.append(makeRelatedPlaceholder(item));
    }
    const text = node('span', 'detail-related-copy');
    text.append(node('strong', '', item.nama_lokal), node('em', '', item.nama_latin));
    link.append(text);
    relatedGrid.append(link);
  });
  if (relatedGrid.children.length) related.append(relatedGrid);
  const back = node('a', 'button button-dark detail-back', 'Kembali ke katalog');
  back.href = '/#koleksi';
  related.append(back);
  page.append(related);
  app.append(page);

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Thing',
    name: plant.nama_lokal,
    scientificName: plant.nama_latin
  };
  let jsonLd = document.querySelector('#plant-structured-data');
  if (!jsonLd) {
    jsonLd = document.createElement('script');
    jsonLd.id = 'plant-structured-data';
    jsonLd.type = 'application/ld+json';
    document.head.append(jsonLd);
  }
  jsonLd.textContent = JSON.stringify(structuredData);
  document.title = `${plant.nama_lokal} | SasanaHinggil`;
}

function makeRelatedPlaceholder(plant) {
  const block = node('span', 'detail-related-placeholder');
  let hue = 0;
  for (const character of plant.nama_latin) hue = (hue * 31 + character.charCodeAt(0)) % 360;
  block.style.setProperty('--plant-placeholder-color', `hsl(${hue} 30% 34%)`);
  block.append(node('em', '', plant.nama_latin));
  return block;
}

function openLightbox(src, alt) {
  const dialog = document.querySelector('#lightbox');
  dialog.querySelector('img').src = src;
  dialog.querySelector('img').alt = alt;
  dialog.querySelector('p').textContent = 'Foto tumbuhan';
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