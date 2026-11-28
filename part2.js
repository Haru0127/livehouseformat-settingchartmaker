document.getElementById('bgLoader').onchange = async (e) => {
  const file = e.target.files.item(0);
  if (!file) return;
  showLoading('読み込み中...');
  try {
    if (file.type.includes('pdf') || file.name.toLowerCase().endsWith('.pdf')) {
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer(), cMapUrl: 'https://jsdelivr.net', cMapPacked: true }).promise;
      const list = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        showLoading(`PDF変換中 (${i}/${pdf.numPages})...`);
        const page = await pdf.getPage(i), vp = page.getViewport({ scale: 1.8 }), tc = document.createElement('canvas');
        tc.width = vp.width; tc.height = vp.height;
        await page.render({ canvasContext: tc.getContext('2d'), viewport: vp }).promise;
        list.push({ width: 800, height: Math.round(vp.height * (800 / vp.width)), bgDataUrl: tc.toDataURL('image/jpeg', 0.85), fabricJson: null });
      }
      pages = list; loadPage(0, true); saveState();
    } else {
      const r = new FileReader();
      r.onload = f => { const img = new Image(); img.onload = () => { pages = [{ width: 800, height: Math.round(img.height * (800 / img.width)), bgDataUrl: f.target.result, fabricJson: null }]; loadPage(0, true); saveState(); }; img.src = f.target.result; };
      r.readAsDataURL(file);
    }
  } catch (err) { alert('読込エラー: ' + err.message); }
  finally { hideLoading(); e.target.value = ''; }
};

function openNewTextModal() { if (canvas.isDrawingMode) toggleDraw(); editingTextObj = null; document.getElementById('modalTextInput').value = ''; document.getElementById('textModal').style.display = 'flex'; }
function openEditTextModal() { const o = canvas.getActiveObject(); if (o?.text !== undefined) { editingTextObj = o; document.getElementById('modalTextInput').value = o.text; document.getElementById('textModal').style.display = 'flex'; } }
function closeTextModal() { document.getElementById('textModal').style.display = 'none'; editingTextObj = null; }
function applyTextModal() {
  const val = document.getElementById('modalTextInput').value.trim();
  if (!val) return closeTextModal();
  if (editingTextObj) { editingTextObj.set('text', val); canvas.renderAll(); }
  else {
    const ws = document.getElementById('workspace');
    const t = new fabric.IText(val, { left: Math.max(30, ((ws.scrollLeft + ws.clientWidth / 2) / currentZoom) - 60), top: Math.max(30, (ws.scrollTop + ws.clientHeight / 3) / currentZoom), fontSize: +document.getElementById('fontSizeSelect').value, fill: document.getElementById('colorPicker').value, fontWeight: 'bold', backgroundColor: 'rgba(255,255,255,0.8)', padding: 4 });
    canvas.add(t); canvas.setActiveObject(t);
  }
  saveState(); closeTextModal();
}

function addStamp(label, bg) {
  if (canvas.isDrawingMode) toggleDraw();
  const ws = document.getElementById('workspace');
  const g = new fabric.Group([
    new fabric.Rect({ width: 56, height: 32, fill: bg, rx: 6, ry: 6, originX: 'center', originY: 'center', stroke: '#fff', strokeWidth: 1.5 }),
    new fabric.Text(label, { fontSize: 15, fill: '#fff', fontWeight: 'bold', originX: 'center', originY: 'center' })
  ], { left: Math.max(20, ((ws.scrollLeft + ws.clientWidth / 2) / currentZoom) - 27), top: Math.max(20, (ws.scrollTop + ws.clientHeight / 3) / currentZoom) });
  canvas.add(g); canvas.setActiveObject(g); saveState();
}

function toggleDraw() {
  canvas.isDrawingMode = !canvas.isDrawingMode;
  document.getElementById('drawBtn').classList.toggle('active', canvas.isDrawingMode);
  canvas.allowTouchScrolling = !canvas.isDrawingMode;
  if (canvas.isDrawingMode) { canvas.freeDrawingBrush.color = document.getElementById('colorPicker').value; canvas.freeDrawingBrush.width = 2.5; }
}
