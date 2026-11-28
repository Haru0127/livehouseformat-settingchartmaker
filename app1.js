if (typeof pdfjsLib !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cloudflare.com';
}

fabric.Object.prototype.set({
  transparentCorners: false, cornerColor: '#3b82f6', cornerStrokeColor: '#ffffff',
  borderColor: '#3b82f6', cornerSize: 18, touchCornerSize: 28, padding: 4
});

let baseWidth = 800, baseHeight = 1131, currentZoom = 1.0;
const canvas = new fabric.Canvas('c', {
  width: baseWidth, height: baseHeight, backgroundColor: '#ffffff',
  preserveObjectStacking: true, allowTouchScrolling: true
});

let pages = [{ width: baseWidth, height: baseHeight, bgDataUrl: null, fabricJson: null }];
let currentPageIndex = 0;
let editingTextObj = null;

const loadingEl = document.getElementById('loading');
const showLoading = (msg) => { loadingEl.innerText = msg; loadingEl.style.display = 'flex'; };
const hideLoading = () => { loadingEl.style.display = 'none'; };

window.addEventListener('load', () => {
  const autoSaved = localStorage.getItem('pa_maker_autosave_v2');
  if (autoSaved) {
    try {
      const parsed = JSON.parse(autoSaved);
      if (parsed?.pages?.length > 0) {
        pages = parsed.pages;
        loadPage(0, true);
        return;
      }
    } catch (e) {}
  }
  fitZoomToScreen();
});

function fitZoomToScreen() {
  const availableW = document.getElementById('workspace').clientWidth - 32;
  currentZoom = Math.min(1.0, Math.max(0.25, availableW / baseWidth));
  applyZoom();
}

function zoomCanvas(delta) {
  currentZoom = Math.min(2.5, Math.max(0.25, currentZoom + delta));
  applyZoom();
}

function applyZoom() {
  canvas.setZoom(currentZoom);
  canvas.setWidth(Math.round(baseWidth * currentZoom));
  canvas.setHeight(Math.round(baseHeight * currentZoom));
  canvas.renderAll();
  document.getElementById('zoomIndicator').textContent = `${Math.round(currentZoom * 100)}%`;
}

function saveCurrentPageState() {
  pages[currentPageIndex].fabricJson = canvas.toJSON(['selectable', 'evented']);
  pages[currentPageIndex].width = baseWidth;
  pages[currentPageIndex].height = baseHeight;
  try { localStorage.setItem('pa_maker_autosave_v2', JSON.stringify({ pages })); } catch (e) {}
}

function loadPage(index, shouldFit = false) {
  currentPageIndex = index;
  const pageData = pages[index];
  baseWidth = pageData.width;
  baseHeight = pageData.height;
  canvas.clear();
  canvas.setBackgroundColor('#ffffff', () => {});

  const finishLoad = () => {
    const done = () => {
      document.getElementById('pageIndicator').textContent = `${currentPageIndex + 1} / ${pages.length}`;
      shouldFit ? fitZoomToScreen() : applyZoom();
    };
    pageData.fabricJson ? canvas.loadFromJSON(pageData.fabricJson, done) : done();
  };

  if (pageData.bgDataUrl) {
    fabric.Image.fromURL(pageData.bgDataUrl, (img) => {
      canvas.setBackgroundImage(img, finishLoad, {
        scaleX: baseWidth / img.width, scaleY: baseHeight / img.height
      });
    });
  } else {
    finishLoad();
  }
}

function prevPage() { if (currentPageIndex > 0) { saveCurrentPageState(); loadPage(currentPageIndex - 1); } }
function nextPage() { if (currentPageIndex < pages.length - 1) { saveCurrentPageState(); loadPage(currentPageIndex + 1); } }
function createBlankPage() {
  saveCurrentPageState();
  pages.push({ width: 800, height: 1131, bgDataUrl: null, fabricJson: null });
  loadPage(pages.length - 1, true);
}

document.getElementById('bgLoader').addEventListener('change', async (e) => {
  const file = e.target.files.item(0);
  if (!file) return;
  showLoading('ファイル解析中: ' + file.name);

  try {
    const isPdf = file.type.includes('pdf') || file.name.toLowerCase().endsWith('.pdf');
    if (isPdf) {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cloudflare.com',
        cMapPacked: true
      });
      const pdf = await loadingTask.promise;
      const newPages = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        showLoading(`PDF変換中 (${i} / ${pdf.numPages}ページ)...`);
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.8 });
        const tc = document.createElement('canvas');
        tc.width = viewport.width;
        tc.height = viewport.height;
        await page.render({ canvasContext: tc.getContext('2d'), viewport: viewport }).promise;

        newPages.push({
          width: 800,
          height: Math.round(viewport.height * (800 / viewport.width)),
          bgDataUrl: tc.toDataURL('image/jpeg', 0.85),
          fabricJson: null
        });
      }
      pages = newPages;
      loadPage(0, true);
      saveCurrentPageState();
    } else {
      const reader = new FileReader();
      reader.onload = (f) => {
        const img = new Image();
        img.onload = () => {
          pages = [{
            width: 800,
            height: Math.round(img.height * (800 / img.width)),
            bgDataUrl: f.target.result,
            fabricJson: null
          }];
          loadPage(0, true);
          saveCurrentPageState();
        };
        img.src = f.target.result;
      };
      reader.readAsDataURL(file);
    }
  } catch (err) {
    alert('PDF読込エラーが発生しました:\n' + (err.message || err));
  } finally {
    hideLoading();
    e.target.value = '';
  }
});
