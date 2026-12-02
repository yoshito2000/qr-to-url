/* QR image reader: no network, no storage. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const file = $('file'), capture = $('capture'), preview = $('preview'), result = $('result'), value = $('value'), open = $('open'), status = $('status'), action = $('action-status');
  let generation = 0, imageUrl = null, current = '';
  const maxBytes = 40 * 1024 * 1024;
  function classify(raw) {
    const s = raw.trim();
    // Never allow non-HTTP schemes, control characters, or credential-bearing links.
    if (!/^https?:\/\//i.test(s) || /[\u0000-\u001f\u007f]/.test(s)) return null;
    try {
      const u = new URL(s);
      return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname && !u.username && !u.password ? u : null;
    } catch (_) { return null; }
  }
  function decode(image) {
    if (typeof window.jsQR !== 'function') throw new Error('decoder');
    const w = image.naturalWidth, h = image.naturalHeight;
    if (!w || !h) throw new Error('image');
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', {willReadFrequently:true});
    if (!ctx) throw new Error('canvas');
    try {
      for (const limit of [2048, 1280, 768]) {
        const scale = Math.min(1, limit / Math.max(w,h));
        const cw = Math.max(1, Math.round(w*scale)), ch = Math.max(1, Math.round(h*scale));
        if (canvas.width === cw && canvas.height === ch && limit !== 2048) continue;
        canvas.width = cw; canvas.height = ch;
        ctx.fillStyle = '#fff'; ctx.fillRect(0,0,cw,ch); ctx.drawImage(image,0,0,cw,ch);
        const pixels = ctx.getImageData(0,0,cw,ch);
        const qr = window.jsQR(pixels.data,cw,ch,{inversionAttempts:'attemptBoth'});
        if (qr) return qr;
      }
      return null;
    } finally { canvas.width = canvas.height = 1; }
  }
  function message(text, error) { status.textContent = text; status.dataset.error = String(!!error); }
  function clearResult() {
    current = ''; result.hidden = true; value.value = ''; open.hidden = true; open.removeAttribute('href'); $('host').hidden = true; action.textContent = '';
  }
  function clearPreview() {
    preview.hidden = true; preview.removeAttribute('src');
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = null;
  }
  function reset() {
    generation++; clearResult(); clearPreview(); file.value = capture.value = '';
    message('画像を選ぶと自動で解析します。');
  }
  function show(raw) {
    current = raw; value.value = raw; const url = classify(raw);
    $('kind').textContent = url ? (url.protocol === 'http:' ? 'HTTP URL（暗号化されていません）' : 'HTTPS URL') : '文字列（安全に開けるHTTP/HTTPS URLではありません）';
    if (url) { open.href = url.href; open.hidden = false; $('host').textContent = '接続先：' + url.host; $('host').hidden = false; }
    result.hidden = false; message('読み取りに成功しました。');
  }
  async function read(selected) {
    if (!selected) return;
    const id = ++generation; clearResult(); clearPreview();
    if (selected.size > maxBytes) { message('画像が大きすぎます（40MBまで）。縮小して再試行してください。',true); return; }
    if (selected.type && !selected.type.startsWith('image/')) { message('画像ファイルを選択してください。',true); return; }
    message('画像を読み取っています…');
    const image = new Image(), url = URL.createObjectURL(selected);
    imageUrl = url;
    try {
      await new Promise((resolve,reject) => { image.onload = resolve; image.onerror = reject; image.src = url; });
      if (id !== generation) return;
      preview.src = url; preview.hidden = false;
      await new Promise(resolve => setTimeout(resolve,30));
      if (id !== generation) return;
      const qr = decode(image);
      if (!qr) { message('QRコードが見つかりません。明るく鮮明な画像、またはQR部分を切り抜いた画像で再試行してください。',true); return; }
      show(qr.data);
    } catch (e) {
      if (id !== generation) return;
      if (e && e.message === 'decoder') message('解析ライブラリを読み込めません。ページを再読み込みしてください。',true);
      else { message('画像を読み取れませんでした。PNG・JPEGの画像やスクリーンショットで再試行してください。',true); if (preview.hidden) clearPreview(); }
    }
  }
  $('pick').addEventListener('click', () => file.click());
  $('camera').addEventListener('click', () => capture.click());
  for (const input of [file,capture]) input.addEventListener('change', () => { const selected = input.files[0]; input.value = ''; read(selected); });
  $('reset').addEventListener('click', () => { reset(); $('pick').focus(); });
  $('copy').addEventListener('click', async () => {
    const text = current;
    try { if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error(); await navigator.clipboard.writeText(text); action.textContent = 'コピーしました。'; }
    catch (_) { value.focus(); value.select(); value.setSelectionRange(0,value.value.length); action.textContent = '自動コピーできませんでした。選択した文字列を長押ししてコピーしてください。'; }
  });
  $('share').addEventListener('click', async () => {
    if (!navigator.share) { action.textContent = 'このブラウザーは共有に対応していません。コピーをご利用ください。'; return; }
    try { await navigator.share({text:current}); action.textContent = '共有操作が完了しました。'; }
    catch (e) { if (!e || e.name !== 'AbortError') action.textContent = '共有できませんでした。コピーをご利用ください。'; }
  });
  window.addEventListener('pagehide', () => { if (imageUrl) URL.revokeObjectURL(imageUrl); });
}());