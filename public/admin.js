const byId = (id) => document.getElementById(id);
const form = byId('plant-form');
let categories = [];
let zones = [];
let plants = [];

function element(tag, text, className = '') {
  const result = document.createElement(tag);
  result.textContent = text;
  if (className) result.className = className;
  return result;
}

async function request(url, options = {}) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error('Tidak dapat menghubungi server');
  }
  let payload = {};
  if (response.status !== 204) {
    try {
      payload = await response.json();
    } catch {
      throw new Error(response.ok ? 'Respons server tidak valid.' : 'Server mengalami galat. Silakan coba kembali.');
    }
  }
  if (!response.ok) {
    const message = typeof payload?.error === 'string'
      ? payload.error
      : response.status >= 500
        ? 'Server mengalami galat. Silakan coba kembali.'
        : 'Permintaan gagal.';
    throw new Error(message);
  }
  return payload;
}

function setTheme(dark) {
  document.body.classList.toggle('dark-mode', dark);
  localStorage.setItem('sasanahinggil-theme', dark ? 'gelap' : 'terang');
  document.querySelector('.theme-toggle').setAttribute('aria-label', dark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap');
}

function showMessage(message, error = false) {
  const target = byId('admin-message');
  target.textContent = message;
  target.classList.toggle('error', error);
}

function showLoginMessage(message, error = false) {
  const target = byId('login-message');
  target.textContent = message;
  target.classList.toggle('error', error);
}

async function loadData() {
  const result = await request('/api/tumbuhan');
  plants = result.data;
  const body = byId('admin-rows');
  body.replaceChildren(...plants.map((plant) => {
    const row = document.createElement('tr');
    const nameCell = document.createElement('td');
    nameCell.append(element('strong', plant.kode), element('span', `${plant.nama_lokal} · ${plant.nama_latin}`));
    row.append(nameCell, element('td', plant.kategori), element('td', plant.zona || 'Belum ditentukan'));
    const actions = document.createElement('td');
    const edit = element('button', 'Ubah', 'table-action'); edit.type = 'button'; edit.addEventListener('click', () => openForm(plant));
    const remove = element('button', 'Hapus', 'table-action danger'); remove.type = 'button'; remove.addEventListener('click', () => deletePlant(plant));
    actions.append(edit, remove); row.append(actions);
    return row;
  }));
  byId('admin-count').textContent = `${plants.length} tumbuhan terdaftar`;
}

function createFormOptions() {
  const categorySelect = form.elements.kategori_id;
  categorySelect.replaceChildren(...categories.map((category) => {
    const option = document.createElement('option'); option.value = category.id; option.textContent = category.nama; return option;
  }));
  const zoneContainer = byId('zone-options');
  zoneContainer.replaceChildren(...zones.map((zone) => {
    const label = element('label', `${zone.kode} · ${zone.nama}`);
    const input = document.createElement('input'); input.type = 'checkbox'; input.name = 'zona_ids'; input.value = zone.id;
    label.prepend(input); return label;
  }));
}

function openForm(plant = null) {
  form.reset();
  form.elements.original_kode.value = plant?.kode || '';
  byId('form-title').textContent = plant ? `Ubah ${plant.nama_lokal}` : 'Tumbuhan baru';
  if (plant) {
    for (const field of ['kode','nama_lokal','nama_latin','kategori_id','kerajaan','divisi','kelas','ordo','famili','genus','spesies','kebutuhan_cahaya','kebutuhan_air','umur_panen','status_konservasi','deskripsi','manfaat','tips_perawatan']) form.elements[field].value = plant[field] ?? '';
    const selected = (plant.zona_list || []).map((zone) => String(zone.id));
    form.querySelectorAll('input[name="zona_ids"]').forEach((input) => { input.checked = selected.includes(input.value); });
  }
  form.elements.foto.value = '';
  form.elements.keterangan.value = '';
  renderExistingPhotos(plant);
  byId('plant-dialog').showModal();
}

function renderExistingPhotos(plant) {
  const section = byId('existing-photos');
  const list = byId('photo-list');
  const photos = plant?.foto || [];
  section.hidden = photos.length === 0;
  list.replaceChildren(...photos.map((photo, index) => {
    const item = document.createElement('article');
    item.className = 'photo-admin-item';
    const image = document.createElement('img');
    image.src = photo.thumbnail_url;
    image.alt = `${plant.nama_lokal} ${index === 0 ? 'foto utama' : `foto ${index + 1}`}`;
    image.loading = 'lazy';
    const info = element('div', '', 'photo-admin-info');
    info.append(element('strong', index === 0 ? 'Foto utama' : `Foto ${index + 1}`), element('span', photo.keterangan || photo.file));
    const button = element('button', 'Ganti foto', 'button button-outline replace-photo');
    button.type = 'button';
    const picker = document.createElement('input');
    picker.type = 'file'; picker.accept = 'image/jpeg,image/png,image/webp'; picker.hidden = true;
    picker.setAttribute('aria-label', `Pilih pengganti foto ${index + 1} dari galeri`);
    button.addEventListener('click', () => picker.click());
    picker.addEventListener('change', () => {
      if (picker.files[0]) replacePhoto(plant, photo, picker);
    });
    item.append(image, info, button, picker);
    return item;
  }));
}

async function replacePhoto(plant, photo, picker) {
  const file = picker.files[0];
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    showMessage('Pilih JPG, PNG, atau WebP dengan ukuran maksimal 5 MB.', true);
    picker.value = '';
    return;
  }
  const data = new FormData();
  data.set('foto', file);
  data.set('keterangan', photo.keterangan || '');
  try {
    showMessage('Mengganti foto...');
    await request(`/api/admin/tumbuhan/${encodeURIComponent(plant.kode)}/foto/${photo.id}`, { method: 'PUT', body: data });
    await loadData();
    const updated = plants.find((item) => item.kode === plant.kode);
    renderExistingPhotos(updated);
    showMessage('Foto berhasil diganti dari galeri.');
  } catch (error) {
    showMessage(error.message, true);
  } finally {
    picker.value = '';
  }
}

async function deletePlant(plant) {
  if (!confirm(`Hapus ${plant.nama_lokal} (${plant.kode})? Data foto di basis data juga akan dihapus.`)) return;
  try { await request(`/api/admin/tumbuhan/${encodeURIComponent(plant.kode)}`, { method: 'DELETE' }); await loadData(); showMessage(`${plant.nama_lokal} berhasil dihapus.`); }
  catch (error) { showMessage(error.message, true); }
}

async function init() {
  byId('login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitButton = event.currentTarget.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    showLoginMessage('Memeriksa...');
    try {
      await request('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: new FormData(event.currentTarget).get('username'),
          password: new FormData(event.currentTarget).get('password')
        })
      });
      showDashboard();
    } catch (error) {
      showLoginMessage(error.message, true);
    } finally {
      submitButton.disabled = false;
    }
  });
  setTheme(localStorage.getItem('sasanahinggil-theme') === 'gelap');
  document.querySelector('.theme-toggle').addEventListener('click', () => setTheme(!document.body.classList.contains('dark-mode')));
  document.querySelector('.dialog-close').addEventListener('click', () => byId('plant-dialog').close());
  document.querySelector('.dialog-cancel').addEventListener('click', () => byId('plant-dialog').close());
  try {
    [categories, zones] = await Promise.all([request('/api/kategori'), request('/api/zona')]);
    createFormOptions();
    const session = await request('/api/admin/session');
    if (session.masuk) showDashboard();
  } catch (error) { showLoginMessage(error.message, true); }
  byId('logout').addEventListener('click', async () => { await request('/api/admin/logout', { method: 'POST' }); byId('dashboard').hidden = true; byId('login-panel').hidden = false; });
  byId('new-plant').addEventListener('click', () => openForm());
  byId('wallpaper-input').addEventListener('change', uploadWallpaper);
  form.addEventListener('submit', savePlant);
}

function showDashboard() {
  byId('login-panel').hidden = true;
  byId('dashboard').hidden = false;
  showLoginMessage('');
  showMessage('');
  loadData().catch((error) => showMessage(error.message, true));
  loadWallpaper();
}

async function loadWallpaper() {
  try {
    const home = await request('/api/beranda');
    if (home.wallpaper) byId('wallpaper-preview').src = home.wallpaper;
  } catch (error) { showMessage(error.message, true); }
}

async function uploadWallpaper(event) {
  const file = event.currentTarget.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
    showMessage('Pilih gambar dengan ukuran maksimal 5 MB.', true);
    event.currentTarget.value = '';
    return;
  }
  const data = new FormData();
  data.set('wallpaper', file);
  try {
    showMessage('Mengunggah gambar sampul...');
    const result = await request('/api/admin/wallpaper', { method: 'POST', body: data });
    byId('wallpaper-preview').src = result.wallpaper;
    showMessage('Gambar sampul berhasil diganti.');
  } catch (error) { showMessage(error.message, true); }
  finally { event.currentTarget.value = ''; }
}

async function savePlant(event) {
  event.preventDefault();
  const data = new FormData(form);
  const originalCode = data.get('original_kode');
  const payload = Object.fromEntries(data.entries());
  payload.zona_ids = data.getAll('zona_ids');
  delete payload.original_kode; delete payload.foto; delete payload.keterangan;
  const url = originalCode ? `/api/admin/tumbuhan/${encodeURIComponent(originalCode)}` : '/api/admin/tumbuhan';
  try {
    const saved = await request(url, { method: originalCode ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const code = originalCode ? payload.kode : saved.kode;
    const photo = form.elements.foto.files[0];
    if (photo) {
      const photoData = new FormData(); photoData.set('foto', photo); photoData.set('keterangan', data.get('keterangan') || '');
      await request(`/api/admin/tumbuhan/${encodeURIComponent(code)}/foto`, { method: 'POST', body: photoData });
    }
    byId('plant-dialog').close(); await loadData(); showMessage('Data tumbuhan berhasil disimpan.');
  } catch (error) { showMessage(error.message, true); }
}

init();