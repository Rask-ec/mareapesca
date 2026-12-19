const SVG_NS = 'http://www.w3.org/2000/svg';
const W = 420;
const H = 220;
const PAD_L = 38;
const PAD_R = 14;
const PAD_T = 34;
const PAD_B = 30;
const INNER_W = W - PAD_L - PAD_R;
const INNER_H = H - PAD_T - PAD_B;

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

export function createActivityChart(svgEl, onSelectSlot) {
  let slots = [];
  let cursorLine = null;
  let cursorDot = null;
  let cursorBg = null;
  let cursorText = null;
  let isDragging = false;

  const xFor = (slotIdx) => PAD_L + (slotIdx / 95) * INNER_W;
  const yFor = (score) => PAD_T + INNER_H - (Math.max(0, Math.min(100, score)) / 100) * INNER_H;

  function setActiveSlot(slotIndex) {
    if (!cursorLine || slots.length === 0) return;
    const idx = Math.max(0, Math.min(slots.length - 1, Math.round(slotIndex)));
    const pt = slots[idx];
    const x = xFor(idx);
    const y = yFor(pt.score);

    cursorLine.setAttribute('x1', x.toFixed(1));
    cursorLine.setAttribute('x2', x.toFixed(1));
    cursorDot.setAttribute('cx', x.toFixed(1));
    cursorDot.setAttribute('cy', y.toFixed(1));

    const labelStr = `${pt.timeLabel} · ${pt.score}%`;
    const boxW = 112;
    const bx = Math.max(PAD_L, Math.min(W - PAD_R - boxW, x - boxW / 2));
    cursorBg.setAttribute('x', bx.toFixed(1));
    cursorText.setAttribute('x', (bx + boxW / 2).toFixed(1));
    cursorText.textContent = labelStr;
  }

  function renderCurve(daySeries, activeSlot = 0) {
    slots = Array.isArray(daySeries?.slots) ? daySeries.slots : [];
    const windows = Array.isArray(daySeries?.optimalWindows) ? daySeries.optimalWindows : [];
    svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svgEl.replaceChildren();

    const style = getComputedStyle(document.documentElement);
    const isHigh = document.documentElement.dataset.contrast === 'high';
    const mutedColor = style.getPropertyValue('--muted').trim() || '#334155';
    const borderColor = style.getPropertyValue('--border').trim() || '#cbd5dc';
    const primaryColor = style.getPropertyValue('--primary').trim() || '#365163';
    const accentColor = style.getPropertyValue('--accent').trim() || '#b44c18';
    const okColor = style.getPropertyValue('--optima').trim() || '#1c6b52';

    for (const win of windows) {
      const wx = xFor(win.startSlot);
      const ww = Math.max(4, xFor(win.endSlot) - wx);
      svgEl.appendChild(el('rect', {
        x: wx.toFixed(1), y: PAD_T, width: ww.toFixed(1), height: INNER_H,
        fill: okColor, opacity: isHigh ? '0.30' : '0.16'
      }));
    }

    for (const val of [0, 50, 68, 100]) {
      const gy = yFor(val);
      svgEl.appendChild(el('line', {
        x1: PAD_L, x2: W - PAD_R, y1: gy.toFixed(1), y2: gy.toFixed(1),
        stroke: val === 68 ? okColor : borderColor,
        'stroke-dasharray': val === 68 ? '5 4' : val === 50 ? '3 3' : '',
        'stroke-width': val === 68 ? '1.6' : '1'
      }));
      if (val !== 50) {
        const label = el('text', {
          x: PAD_L - 6, y: (gy + 5).toFixed(1), 'text-anchor': 'end',
          fill: val === 68 ? okColor : mutedColor,
          'font-size': '14', 'font-weight': '700'
        });
        label.textContent = val === 68 ? '68%' : String(val);
        svgEl.appendChild(label);
      }
    }

    for (let hour = 0; hour <= 24; hour += 6) {
      const slotPos = hour === 24 ? 95 : hour * 4;
      const hx = xFor(slotPos);
      const label = el('text', {
        x: hx.toFixed(1), y: H - 8,
        'text-anchor': hour === 0 ? 'start' : hour === 24 ? 'end' : 'middle',
        fill: mutedColor, 'font-size': '14', 'font-weight': '700'
      });
      label.textContent = `${String(hour).padStart(2, '0')}h`;
      svgEl.appendChild(label);
    }

    if (slots.length > 0) {
      const pts = slots.map((s, idx) => `${xFor(idx).toFixed(1)},${yFor(s.score).toFixed(1)}`);
      const areaD = `M ${xFor(0).toFixed(1)},${yFor(0).toFixed(1)} L ${pts.join(' L ')} L ${xFor(slots.length - 1).toFixed(1)},${yFor(0).toFixed(1)} Z`;
      svgEl.appendChild(el('path', { d: areaD, fill: primaryColor, opacity: isHigh ? '0.22' : '0.14' }));
      svgEl.appendChild(el('polyline', {
        points: pts.join(' '), fill: 'none', stroke: primaryColor,
        'stroke-width': isHigh ? '4.2' : '3.2', 'stroke-linejoin': 'round', 'stroke-linecap': 'round'
      }));
    }

    cursorLine = el('line', {
      x1: PAD_L, x2: PAD_L, y1: PAD_T, y2: PAD_T + INNER_H,
      stroke: accentColor, 'stroke-width': '2', 'stroke-dasharray': '4 3'
    });
    cursorDot = el('circle', {
      cx: PAD_L, cy: yFor(50), r: '7.5',
      fill: accentColor, stroke: '#ffffff', 'stroke-width': '2.5'
    });
    cursorBg = el('rect', {
      x: PAD_L, y: 3, width: 112, height: 24, rx: 6, fill: accentColor
    });
    cursorText = el('text', {
      x: PAD_L + 56, y: 20, 'text-anchor': 'middle',
      fill: '#ffffff', 'font-size': '14', 'font-weight': '700'
    });

    svgEl.appendChild(cursorLine);
    svgEl.appendChild(cursorDot);
    svgEl.appendChild(cursorBg);
    svgEl.appendChild(cursorText);
    setActiveSlot(activeSlot);
  }

  function pointerToSlot(event) {
    const rect = svgEl.getBoundingClientRect();
    if (!rect.width) return 0;
    const svgX = ((event.clientX - rect.left) / rect.width) * W;
    const ratio = (svgX - PAD_L) / INNER_W;
    return Math.max(0, Math.min(95, Math.round(ratio * 95)));
  }

  function updateFromPointer(e) {
    const idx = pointerToSlot(e);
    setActiveSlot(idx);
    if (onSelectSlot) onSelectSlot(idx);
  }

  svgEl.addEventListener('pointerdown', (e) => {
    isDragging = true;
    if (typeof svgEl.setPointerCapture === 'function') {
      try { svgEl.setPointerCapture(e.pointerId); } catch { /* noop */ }
    }
    updateFromPointer(e);
  });
  svgEl.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    updateFromPointer(e);
  });
  const stopDrag = (e) => {
    if (!isDragging) return;
    isDragging = false;
    if (e && typeof svgEl.releasePointerCapture === 'function') {
      try { svgEl.releasePointerCapture(e.pointerId); } catch { /* noop */ }
    }
  };
  svgEl.addEventListener('pointerup', stopDrag);
  svgEl.addEventListener('pointercancel', stopDrag);

  return { renderCurve, setActiveSlot };
}
