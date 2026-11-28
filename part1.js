pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://jsdelivr.net';
fabric.Object.prototype.set({
  transparentCorners: false, cornerColor: '#3b82f6', cornerStrokeColor: '#ffffff',
  borderColor: '#3b82f6', cornerSize: 18, touchCornerSize: 28, padding: 4
});

let baseWidth = 800, baseHeight = 1131, currentZoom = 1.0, currentPageIndex = 0, editingTextObj = null, copiedObj = null;
const canvas = new fabric.Canvas('c', { width: baseWidth, height: baseHeight, backgroundColor: '#ffffff', preserveObjectStacking: true, allowTouchScrolling: true });
let pages = [{ width: baseWidth, height: baseHeight, bgDataUrl: null, fabricJson: null }];

const showLoading = (m) => { const el = document.getElementById('loading'); el.innerText = m; el.style.display = 'flex'; };
const hideLoading = () => { document.getElementById('loading').style.display = 'none'; };

window.addEventListener('load', () => {
  try {
    const saved = JSON.parse(localStorage.getItem('pa_maker_v11'));
    if (saved?.pages?.length) { pages = saved.pages; loadPage(0, true); return; }
  } catch (e) {}
  fitZoomToScreen();
});

function fitZoomToScreen() {
  currentZoom = Math.min(1.0, Math.max(0.25, (document.getElementById('workspace').clientWidth - 32) / baseWidth));
  applyZoom();
}
function zoomCanvas(d) { currentZoom = Math.min(2.5, Math.max(0.25, currentZoom + d)); applyZoom(); }
function applyZoom() {
  canvas.setZoom(currentZoom);
  canvas.setWidth(Math.round(baseWidth * currentZoom));
  canvas.setHeight(Math.round(baseHeight * currentZoom));
  canvas.renderAll();
  document.getElementById('zoomIndicator').textContent = `${Math.round(currentZoom * 100)}%`;
}

function saveState() {
  pages[currentPageIndex] = { ...pages[currentPageIndex], width: baseWidth, height: baseHeight, fabricJson: canvas.toJSON(['selectable', 'evented']) };
  try { localStorage.setItem('pa_maker_v11', JSON.stringify({ pages })); } catch (e) {}
}

function loadPage(idx, fit = false) {
  currentPageIndex = idx;
  const p = pages[idx];
  baseWidth = p.width; baseHeight = p.height;
  canvas.clear(); canvas.setBackgroundColor('#ffffff', () => {});
  const done = () => {
    const after = () => {
      document.getElementById('pageIndicator').textContent = `${idx + 1} / ${pages.length}`;
      fit ? fitZoomToScreen() : applyZoom();
    };
    p.fabricJson ? canvas.loadFromJSON(p.fabricJson, after) : after();
  };
  p.bgDataUrl ? fabric.Image.fromURL(p.bgDataUrl, img => canvas.setBackgroundImage(img, done, { scaleX: baseWidth / img.width, scaleY: baseHeight / img.height })) : done();
}

function prevPage() { if (currentPageIndex > 0) { saveState(); loadPage(currentPageIndex - 1); } }
function nextPage() { if (currentPageIndex < pages.length - 1) { saveState(); loadPage(currentPageIndex + 1); } }
function createBlankPage() { saveState(); pages.push({ width: 800, height: 1131, bgDataUrl: null, fabricJson: null }); loadPage(pages.length - 1, true); }
