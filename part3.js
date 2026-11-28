function changeColor(v) { if (canvas.isDrawingMode) canvas.freeDrawingBrush.color = v; const o = canvas.getActiveObject(); if (o?.text !== undefined) { o.set('fill', v); canvas.renderAll(); saveState(); } }
function changeFontSize(v) { const o = canvas.getActiveObject(); if (o?.text !== undefined) { o.set('fontSize', +v); canvas.renderAll(); saveState(); } }
function nudge(dx, dy) { const o = canvas.getActiveObject(); if (o) { o.set({ left: o.left + dx, top: o.top + dy }); o.setCoords(); canvas.renderAll(); saveState(); } }
function deleteSelected() { canvas.getActiveObjects().forEach(o => canvas.remove(o)); canvas.discardActiveObject(); canvas.renderAll(); saveState(); }

const syncUI = () => { const o = canvas.getActiveObject(); document.getElementById('editTextBtn').style.display = o?.text !== undefined ? 'inline-flex' : 'none'; };
canvas.on({ 'selection:created': syncUI, 'selection:updated': syncUI, 'selection:cleared': syncUI, 'object:modified': saveState, 'path:created': saveState });

function saveProjectJSON() {
  saveState();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ version: 11, pages })], { type: 'application/json' }));
  a.download = `PA_setting_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
}
document.getElementById('jsonLoader').onchange = (e) => {
  const f = e.target.files.item(0); if (!f) return;
  const r = new FileReader();
  r.onload = ev => { try { const d = JSON.parse(ev.target.result); if (d?.pages?.length) { pages = d.pages; loadPage(0, true); saveState(); alert('復元しました！'); } } catch (err) { alert('読込失敗'); } };
  r.readAsText(f); e.target.value = '';
};

function exportPNG() {
  canvas.discardActiveObject(); canvas.renderAll();
  const a = document.createElement('a');
  a.href = canvas.toDataURL({ format: 'png', multiplier: (1 / currentZoom) * 2, left: 0, top: 0, width: canvas.width, height: canvas.height });
  a.download = `PA_page${currentPageIndex + 1}.png`;
  a.click();
}
async function exportPDF() {
  showLoading('PDF作成中...'); saveState();
  const origIdx = currentPageIndex, savedZoom = currentZoom;
  try {
    const { jsPDF } = window.jspdf; let pdf = null;
    for (let i = 0; i < pages.length; i++) {
      showLoading(`PDF書き出し中 (${i + 1}/${pages.length})...`);
      await new Promise(r => { loadPage(i, false); setTimeout(() => { canvas.setZoom(1.0); canvas.setWidth(baseWidth); canvas.setHeight(baseHeight); canvas.discardActiveObject(); canvas.renderAll(); r(); }, 300); });
      const img = canvas.toDataURL('image/jpeg', 0.92), ori = baseWidth > baseHeight ? 'l' : 'p';
      i === 0 ? pdf = new jsPDF({ orientation: ori, unit: 'px', format: [baseWidth, baseHeight] }) : pdf.addPage([baseWidth, baseHeight], ori);
      pdf.addImage(img, 'JPEG', 0, 0, baseWidth, baseHeight);
    }
    pdf.save(`PA_setting_${new Date().toISOString().slice(0,10)}.pdf`);
  } catch (err) { alert('PDF出力エラー: ' + err.message); }
  finally { currentZoom = savedZoom; loadPage(origIdx, false); hideLoading(); }
}

document.addEventListener('keydown', (e) => {
  if (document.getElementById('textModal').style.display === 'flex' || canvas.getActiveObject()?.isEditing) return;
  const o = canvas.getActiveObject(), step = e.shiftKey ? 10 : 1;
  if (o && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) { e.preventDefault(); nudge(e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0, e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0); }
  if (o && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); deleteSelected(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && o) o.clone(c => copiedObj = c);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && copiedObj) { e.preventDefault(); copiedObj.clone(c => { canvas.discardActiveObject(); c.set({ left: c.left + 20, top: c.top + 20, evented: true }); c.type === 'activeSelection' ? (c.canvas = canvas, c.forEachObject(x => canvas.add(x)), c.setCoords()) : canvas.add(c); copiedObj.left += 20; copiedObj.top += 20; canvas.setActiveObject(c); canvas.requestRenderAll(); saveState(); }); }
});
