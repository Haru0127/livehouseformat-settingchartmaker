function openNewTextModal() {
  exitDrawMode(); editingTextObj = null;
  document.getElementById('modalTextInput').value = '';
  document.getElementById('textModal').style.display = 'flex';
  setTimeout(() => document.getElementById('modalTextInput').focus(), 100);
}

function openEditTextModal() {
  const obj = canvas.getActiveObject();
  if (obj && (obj.type === 'i-text' || obj.type === 'text')) {
    editingTextObj = obj;
    document.getElementById('modalTextInput').value = obj.text;
    document.getElementById('textModal').style.display = 'flex';
    setTimeout(() => document.getElementById('modalTextInput').focus(), 100);
  }
}

function closeTextModal() { document.getElementById('textModal').style.display = 'none'; editingTextObj = null; }

function applyTextModal() {
  const val = document.getElementById('modalTextInput').value.trim();
  if (!val) return closeTextModal();
  if (editingTextObj) {
    editingTextObj.set('text', val);
    canvas.renderAll();
  } else {
    const ws = document.getElementById('workspace');
    const text = new fabric.IText(val, {
      left: Math.max(40, Math.min(baseWidth - 150, ((ws.scrollLeft + ws.clientWidth / 2) / currentZoom) - 60)),
      top: Math.max(40, Math.min(baseHeight - 80, (ws.scrollTop + ws.clientHeight / 3) / currentZoom)),
      fontSize: parseInt(document.getElementById('fontSizeSelect').value, 10),
      fill: document.getElementById('colorPicker').value,
      fontWeight: 'bold', backgroundColor: 'rgba(255,255,255,0.8)', padding: 4
    });
    canvas.add(text); canvas.setActiveObject(text);
  }
  saveCurrentPageState(); closeTextModal();
}

function updateSelectionUI() {
  const obj = canvas.getActiveObject();
  const isText = obj && (obj.type === 'i-text' || obj.type === 'text');
  document.getElementById('editTextBtn').style.display = isText ? 'inline-flex' : 'none';
  if (isText) {
    document.getElementById('colorPicker').value = obj.fill || '#000000';
    document.getElementById('fontSizeSelect').value = obj.fontSize || 16;
  }
}
canvas.on('selection:created', updateSelectionUI);
canvas.on('selection:updated', updateSelectionUI);
canvas.on('selection:cleared', updateSelectionUI);

function addStamp(label, bgColor) {
  exitDrawMode();
  const ws = document.getElementById('workspace');
  const rect = new fabric.Rect({ width: 56, height: 32, fill: bgColor, rx: 6, ry: 6, originX: 'center', originY: 'center', stroke: '#ffffff', strokeWidth: 1.5 });
  const text = new fabric.Text(label, { fontSize: 15, fill: '#ffffff', fontWeight: 'bold', originX: 'center', originY: 'center' });
  const group = new fabric.Group([rect, text], {
    left: Math.max(20, Math.min(baseWidth - 80, ((ws.scrollLeft + ws.clientWidth / 2) / currentZoom) - 27)),
    top: Math.max(20, Math.min(baseHeight - 60, (ws.scrollTop + ws.clientHeight / 3) / currentZoom))
  });
  canvas.add(group); canvas.setActiveObject(group); saveCurrentPageState();
}

function toggleDraw() {
  canvas.isDrawingMode = !canvas.isDrawingMode;
  document.getElementById('drawBtn').classList.toggle('active', canvas.isDrawingMode);
  canvas.allowTouchScrolling = !canvas.isDrawingMode;
  if (canvas.isDrawingMode) {
    canvas.freeDrawingBrush.color = document.getElementById('colorPicker').value;
    canvas.freeDrawingBrush.width = 2.5;
  }
}
function exitDrawMode() { if (canvas.isDrawingMode) toggleDraw(); }

function changeColor(val) {
  if (canvas.isDrawingMode) canvas.freeDrawingBrush.color = val;
  const obj = canvas.getActiveObject();
  if (obj && (obj.type === 'i-text' || obj.type === 'text')) { obj.set('fill', val); canvas.renderAll(); saveCurrentPageState(); }
}
function changeFontSize(val) {
  const obj = canvas.getActiveObject();
  if (obj && (obj.type === 'i-text' || obj.type === 'text')) { obj.set('fontSize', parseInt(val, 10)); canvas.renderAll(); saveCurrentPageState(); }
}
function nudge(dx, dy) {
  const obj = canvas.getActiveObject();
  if (obj) { obj.set({ left: obj.left + dx, top: obj.top + dy }); obj.setCoords(); canvas.renderAll(); saveCurrentPageState(); }
}
function deleteSelected() {
  const objs = canvas.getActiveObjects();
  if (objs.length) { objs.forEach(o => canvas.remove(o)); canvas.discardActiveObject(); canvas.renderAll(); saveCurrentPageState(); }
}

canvas.on('object:modified', saveCurrentPageState);
canvas.on('path:created', saveCurrentPageState);

function saveProjectJSON() {
  saveCurrentPageState();
  const blob = new Blob([JSON.stringify({ version: 2, savedAt: new Date().toISOString(), pages })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `PA_setting_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
}

document.getElementById('jsonLoader').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (f) => {
    try {
      const data = JSON.parse(f.target.result);
      if (data?.pages?.length > 0) { pages = data.pages; loadPage(0, true); saveCurrentPageState(); alert('データを復元しました！'); }
    } catch (err) { alert('読込に失敗しました'); }
  };
  reader.readAsText(file);
  e.target.value = '';
});

function exportPNG() {
  canvas.discardActiveObject(); canvas.renderAll();
  const a = document.createElement('a');
  a.href = canvas.toDataURL({ format: 'png', multiplier: (1 / currentZoom) * 2, left: 0, top: 0, width: canvas.width, height: canvas.height });
  a.download = `PA_page${currentPageIndex + 1}.png`;
  a.click();
}

async function exportPDF() {
  showLoading('PDF作成中...');
  saveCurrentPageState();
  const origIdx = currentPageIndex, savedZoom = currentZoom;
  try {
    const { jsPDF } = window.jspdf;
    let pdf = null;
    for (let i = 0; i < pages.length; i++) {
      showLoading(`PDF書き出し中 (${i + 1} / ${pages.length})...`);
      await new Promise(r => {
        loadPage(i, false);
        setTimeout(() => {
          canvas.setZoom(1.0); canvas.setWidth(baseWidth); canvas.setHeight(baseHeight);
          canvas.discardActiveObject(); canvas.renderAll(); r();
        }, 300);
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      const ori = baseWidth > baseHeight ? 'l' : 'p';
      i === 0 ? pdf = new jsPDF({ orientation: ori, unit: 'px', format: [baseWidth, baseHeight] }) : pdf.addPage([baseWidth, baseHeight], ori);
      pdf.addImage(imgData, 'JPEG', 0, 0, baseWidth, baseHeight);
    }
    pdf.save(`PA_setting_${new Date().toISOString().slice(0,10)}.pdf`);
  } catch (err) { alert('PDF出力エラー: ' + err.message); }
  finally { currentZoom = savedZoom; loadPage(origIdx, false); hideLoading(); }
}
