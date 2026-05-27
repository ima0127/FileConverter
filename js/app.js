/* ==========================================
   FileConverter Ima — app.js
   Lógica de conversión: Word→PDF, Split PDF, PDF→Word
   ========================================== */

/* ===== Theme Toggle ===== */
const themeToggle = document.getElementById('themeToggle');
const html = document.documentElement;

const savedTheme = localStorage.getItem('theme') || 'dark';
html.setAttribute('data-theme', savedTheme);

themeToggle.addEventListener('click', () => {
  const current = html.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
});

/* ===== Helpers ===== */
function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

function setProgress(tool, pct) {
  const bar = document.getElementById(`prog-${tool}`);
  const fill = document.getElementById(`progfill-${tool}`);
  if (pct <= 0) {
    bar.classList.add('hidden');
    fill.style.width = '0%';
  } else {
    bar.classList.remove('hidden');
    fill.style.width = pct + '%';
  }
}

function showError(tool, msg) {
  const el = document.getElementById(`result-${tool}`);
  el.classList.remove('hidden');
  el.innerHTML = `<div class="error-msg">⚠️ ${msg}</div>`;
}

function clearResult(tool) {
  const el = document.getElementById(`result-${tool}`);
  el.classList.add('hidden');
  el.innerHTML = '';
}

function addDownload(tool, blob, filename) {
  const el = document.getElementById(`result-${tool}`);
  el.classList.remove('hidden');
  const url = URL.createObjectURL(blob);
  const item = document.createElement('div');
  item.className = 'result-item';
  item.innerHTML = `
    <span class="result-name">✅ ${filename}</span>
    <a href="${url}" download="${filename}" class="btn-download">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
      </svg>
      Descargar
    </a>
  `;
  el.appendChild(item);
}

/* ===== Drag & Drop + File Input ===== */
function setupDropZone(tool, accept, onFile) {
  const dz = document.getElementById(`dz-${tool}`);
  const input = document.getElementById(`input-${tool}`);

  dz.addEventListener('click', () => input.click());

  dz.addEventListener('dragover', (e) => {
    e.preventDefault();
    dz.classList.add('drag-over');
  });

  dz.addEventListener('dragleave', () => dz.classList.remove('drag-over'));

  dz.addEventListener('drop', (e) => {
    e.preventDefault();
    dz.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) handleFile(tool, file, accept, onFile);
  });

  input.addEventListener('change', () => {
    if (input.files[0]) handleFile(tool, input.files[0], accept, onFile);
    input.value = '';
  });
}

function handleFile(tool, file, accept, onFile) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (!accept.includes(ext)) {
    showError(tool, `Formato incorrecto. Se esperaba: ${accept.join(', ')}`);
    return;
  }
  clearResult(tool);
  setProgress(tool, 0);

  // Show file info
  const info = document.getElementById(`info-${tool}`);
  document.getElementById(`fname-${tool}`).textContent = file.name;
  document.getElementById(`fsize-${tool}`).textContent = formatBytes(file.size);
  info.classList.remove('hidden');

  // Show convert button
  const btn = document.getElementById(`btn-${tool}`);
  btn.classList.remove('hidden');
  btn._file = file;

  onFile && onFile(file);
}

/* ===== Helper: ConvertAPI call ===== */
async function convertWithApi(file, fromFmt, toFmt, outputMime, tool) {
  const apiKey = document.getElementById('convertapi-key').value.trim();
  if (!apiKey) {
    showError(tool, 'Necesitas ingresar tu API Key de ConvertAPI primero.');
    throw new Error('missing_key');
  }

  setProgress(tool, 30);

  // Send as multipart/form-data — formato correcto según docs de ConvertAPI
  const formData = new FormData();
  formData.append('File', file, file.name);

  const convertRes = await fetch(
    `https://v2.convertapi.com/convert/${fromFmt}/to/${toFmt}?Secret=${apiKey}&StoreFile=false`,
    {
      method: 'POST',
      body: formData
    }
  );

  setProgress(tool, 85);

  if (!convertRes.ok) {
    const e = await convertRes.json().catch(() => ({}));
    if (convertRes.status === 401) throw new Error('API Key invalida. Verifica tu token en ConvertAPI.');
    if (convertRes.status === 429) throw new Error('Limite de conversiones alcanzado este mes (250 gratis).');
    throw new Error(e.Message || `Error en la conversion (${convertRes.status})`);
  }

  const data = await convertRes.json();
  const fileBase64 = data.Files[0].FileData;
  const fileName = data.Files[0].FileName;

  const binary = atob(fileBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { blob: new Blob([bytes], { type: outputMime }), fileName };
}

/* ===== TOOL 1: Word → PDF ===== */
setupDropZone('word2pdf', ['docx'], null);

document.getElementById('btn-word2pdf').addEventListener('click', async function () {
  const file = this._file;
  if (!file) return;

  this.disabled = true;
  clearResult('word2pdf');
  setProgress('word2pdf', 10);

  try {
    const { blob, fileName } = await convertWithApi(
      file, 'docx', 'pdf', 'application/pdf', 'word2pdf'
    );
    const pdfName = fileName || file.name.replace(/\.docx$/i, '.pdf');
    addDownload('word2pdf', blob, pdfName);
    setProgress('word2pdf', 0);
  } catch (err) {
    if (err.message !== 'missing_key') {
      showError('word2pdf', err.message);
    }
    setProgress('word2pdf', 0);
  }

  this.disabled = false;
});

/* ===== TOOL 2: Split PDF ===== */
let splitPdfDoc = null;
let splitPdfPages = 0;

setupDropZone('splitpdf', ['pdf'], async (file) => {
  try {
    const buffer = await file.arrayBuffer();
    splitPdfDoc = await PDFLib.PDFDocument.load(buffer);
    splitPdfPages = splitPdfDoc.getPageCount();

    const pagesEl = document.getElementById('pages-splitpdf');
    pagesEl.textContent = `${splitPdfPages} página${splitPdfPages > 1 ? 's' : ''}`;

    document.getElementById('opts-splitpdf').classList.remove('hidden');
    document.getElementById('range-input').placeholder = `ej: 1-${Math.min(3, splitPdfPages)}, ${Math.min(5, splitPdfPages)}`;
  } catch (e) {
    showError('splitpdf', 'No se pudo leer el PDF: ' + e.message);
  }
});

// Tabs
document.querySelectorAll('.opt-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.opt-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const mode = tab.dataset.mode;
    document.querySelectorAll('.opt-panel').forEach(p => p.classList.add('hidden'));
    document.getElementById(`panel-${mode}`).classList.remove('hidden');
  });
});

function parseRanges(input, maxPage) {
  const parts = input.split(',').map(s => s.trim()).filter(Boolean);
  const pages = new Set();

  for (const part of parts) {
    if (part.includes('-')) {
      const [a, b] = part.split('-').map(Number);
      if (!a || !b || a > b || b > maxPage) throw new Error(`Rango inválido: "${part}"`);
      for (let i = a; i <= b; i++) pages.add(i);
    } else {
      const n = Number(part);
      if (!n || n > maxPage || n < 1) throw new Error(`Página inválida: "${part}"`);
      pages.add(n);
    }
  }

  return [...pages].sort((a, b) => a - b);
}

document.getElementById('btn-splitpdf').addEventListener('click', async function () {
  if (!splitPdfDoc) return;

  const activeTab = document.querySelector('.opt-tab.active').dataset.mode;
  const baseName = document.getElementById('fname-splitpdf').textContent.replace(/\.pdf$/i, '');

  this.disabled = true;
  clearResult('splitpdf');
  setProgress('splitpdf', 10);

  try {
    if (activeTab === 'range') {
      // Extract specific pages as one PDF
      const rangeVal = document.getElementById('range-input').value.trim();
      if (!rangeVal) throw new Error('Ingresa un rango de páginas');

      const pages = parseRanges(rangeVal, splitPdfPages);
      const newDoc = await PDFLib.PDFDocument.create();
      const copied = await newDoc.copyPages(splitPdfDoc, pages.map(p => p - 1));
      copied.forEach(p => newDoc.addPage(p));

      setProgress('splitpdf', 70);
      const bytes = await newDoc.save();
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const fname = `${baseName}_páginas-${pages[0]}-${pages[pages.length-1]}.pdf`;
      addDownload('splitpdf', blob, fname);

    } else if (activeTab === 'all') {
      // One PDF per page
      const total = splitPdfPages;
      for (let i = 0; i < total; i++) {
        const newDoc = await PDFLib.PDFDocument.create();
        const [page] = await newDoc.copyPages(splitPdfDoc, [i]);
        newDoc.addPage(page);
        const bytes = await newDoc.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        addDownload('splitpdf', blob, `${baseName}_página-${i + 1}.pdf`);
        setProgress('splitpdf', Math.round(((i + 1) / total) * 90));
      }

    } else if (activeTab === 'every') {
      // Every N pages
      const n = parseInt(document.getElementById('every-input').value, 10) || 2;
      if (n < 1) throw new Error('El número de páginas debe ser mayor a 0');

      const total = splitPdfPages;
      let part = 1;
      for (let i = 0; i < total; i += n) {
        const newDoc = await PDFLib.PDFDocument.create();
        const end = Math.min(i + n, total);
        const indices = Array.from({ length: end - i }, (_, k) => i + k);
        const pages = await newDoc.copyPages(splitPdfDoc, indices);
        pages.forEach(p => newDoc.addPage(p));
        const bytes = await newDoc.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        addDownload('splitpdf', blob, `${baseName}_parte-${part}.pdf`);
        part++;
        setProgress('splitpdf', Math.round((end / total) * 90));
      }
    }

    setProgress('splitpdf', 0);

  } catch (err) {
    console.error(err);
    showError('splitpdf', err.message);
    setProgress('splitpdf', 0);
  }

  this.disabled = false;
});

/* ===== TOOL 3: PDF → Word (ConvertAPI) ===== */

// Load saved API key
const savedKey = localStorage.getItem('convertapi-key');
if (savedKey) {
  document.getElementById('convertapi-key').value = savedKey;
  document.getElementById('apikey-saved').classList.remove('hidden');
}

document.getElementById('btn-save-key').addEventListener('click', () => {
  const key = document.getElementById('convertapi-key').value.trim();
  if (!key) return;
  localStorage.setItem('convertapi-key', key);
  document.getElementById('apikey-saved').classList.remove('hidden');
});

setupDropZone('pdf2word', ['pdf'], null);

document.getElementById('btn-pdf2word').addEventListener('click', async function () {
  const file = this._file;
  if (!file) return;

  this.disabled = true;
  clearResult('pdf2word');
  setProgress('pdf2word', 10);

  try {
    const mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const { blob, fileName } = await convertWithApi(
      file, 'pdf', 'docx', mime, 'pdf2word'
    );
    const docxName = fileName || file.name.replace(/\.pdf$/i, '.docx');
    addDownload('pdf2word', blob, docxName);
    setProgress('pdf2word', 0);
  } catch (err) {
    if (err.message !== 'missing_key') {
      showError('pdf2word', err.message);
    }
    setProgress('pdf2word', 0);
  }

  this.disabled = false;
});