/* Local preparation for the two admin file pickers. No network access. */
(() => {
  'use strict';
  const MB = 1048576, max = 20 * MB;
  const jobs = new WeakMap();
  const size = f => (f.size / MB).toFixed(2) + ' MB';
  const dimensions = v => v.videoWidth + ' × ' + v.videoHeight;
  const advice = 'Recorta el video o usa un enlace externo.';
  function load(v, file, signal) {
    v.src = URL.createObjectURL(file);
    v.playsInline = true;
    v.muted = true;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(fail, 15000);
      function finish() {
        clearTimeout(timer);
        v.onloadeddata = v.onerror = null;
        signal.removeEventListener('abort', fail);
      }
      function fail() { finish(); reject(Error('No se pudo leer el video.')); }
      v.onerror = fail;
      signal.addEventListener('abort', fail);
      v.onloadeddata = () => { finish(); resolve(); };
    });
  }
  async function prepare(file, signal, progress, target) {
    const v = document.createElement('video'), check = document.createElement('video');
    let source, stream, recorder, frame, timer;
    try {
      if (file.size > 200 * MB) throw Error('El límite de entrada local es 200 MB.');
      await load(v, file, signal);
      const w = v.videoWidth, h = v.videoHeight, seconds = v.duration;
      const scale = Math.min(1, 1280 / Math.max(w,h), 720 / Math.min(w,h));
      if (!w || !h || !Number.isFinite(seconds) || seconds <= 0) throw Error('Duración o resolución desconocida.');
      const original = dimensions(v) + ' · ' + size(file);
      if (scale === 1 && file.size <= target) return {file, text:'Ya está dentro del objetivo. ' + original};
      if (seconds > 180) throw Error('La optimización local admite hasta 3 minutos.');
      const canvas = document.createElement('canvas');
      canvas.width = 2 * Math.floor(w * scale / 2);
      canvas.height = 2 * Math.floor(h * scale / 2);
      if (!v.captureStream || !canvas.captureStream || !window.MediaRecorder)
        throw Error('Prueba con Chrome o Edge de escritorio.');
      source = v.captureStream();
      const audio = source.getAudioTracks();
      if (audio.length > 1 || (!audio.length && (v.webkitAudioDecodedByteCount || v.mozHasAudio)))
        throw Error('No se pudo conservar el audio.');
      const mime = audio.length ? 'video/mp4;codecs=avc1.42E01F,mp4a.40.2' : 'video/mp4;codecs=avc1.42E01F';
      if (!MediaRecorder.isTypeSupported(mime)) throw Error('Este navegador no puede generar MP4 HD.');
      const ctx = canvas.getContext('2d', {alpha:false});
      const draw = () => ctx.drawImage(v,0,0,canvas.width,canvas.height);
      draw();
      stream = canvas.captureStream(30);
      if (audio.length) stream.addTrack(audio[0]);
      const bitrate = Math.max(1100000, Math.min(2300000, target * 7.6 / seconds - 96000));
      recorder = new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:bitrate,audioBitsPerSecond:96000});
      const chunks = [];
      await new Promise((resolve,reject) => {
        let bytes = 0;
        const fail = () => reject(Error('Conversión interrumpida. Mantén la pestaña visible e inténtalo otra vez.'));
        signal.addEventListener('abort', fail, {once:true});
        recorder.onerror = v.onerror = fail;
        recorder.ondataavailable = e => {
          bytes += e.data.size;
          if (bytes > max) reject(Error('La copia supera 20 MB.'));
          else if (e.data.size) chunks.push(e.data);
        };
        recorder.onstop = () => v.ended ? resolve() : fail();
        v.onended = () => { if (recorder.state === 'recording') recorder.stop(); };
        timer = setTimeout(fail, seconds * 1500 + 10000);
        function tick() {
          if (v.ended || signal.aborted) return;
          draw();
          progress(Math.floor(v.currentTime / seconds * 100));
          frame = requestAnimationFrame(tick);
        }
        recorder.start(1000);
        v.play().then(tick,fail);
      });
      clearTimeout(timer);
      const out = new File(chunks,file.name.replace(/\.[^.]+$/,'')+'-optimizado.mp4',{type:'video/mp4'});
      if (!out.size) throw Error('La conversión no produjo datos.');
      if (out.size >= file.size) return {file,text:'La copia no ahorra espacio. Se conserva el original · '+original};
      await load(check,out,signal);
      // Some fragmented MP4 files only expose their length after a seek.
      if (check.duration === Infinity) {
        await new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(Error('No se pudo verificar la duración.')),5000);
          check.onseeked=()=>{ clearTimeout(timeout); resolve(); };
          check.currentTime=seconds+1;
        });
      }
      if (check.videoWidth !== canvas.width || check.videoHeight !== canvas.height ||
          !Number.isFinite(check.duration) || Math.abs(check.duration-seconds)>Math.max(0.6,seconds*.04) ||
          (audio.length && !check.captureStream().getAudioTracks().length))
        throw Error('No se pudo verificar la copia.');
      return {file:out,text:original+' → '+dimensions(check)+' · '+size(out)+' · Ahorro del '+Math.round(100*(1-out.size/file.size))+' %.'};
    } finally {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      if (recorder?.state === 'recording') recorder.stop();
      for (const s of [source,stream]) s?.getTracks().forEach(t=>t.stop());
      for (const el of [v,check]) {
        el.pause();
        if (el.src) URL.revokeObjectURL(el.src);
        el.removeAttribute('src');
        el.load();
      }
    }
  }

  window.MP_resetVideo = input => {
    const job = jobs.get(input);
    job?.controller.abort();
    job?.panel.remove();
    jobs.delete(input);
  };
  window.MP_checkVideo = input => {
    const job = jobs.get(input);
    if (job && input.files[0] === job.file && !job.ready)
      throw Error('Espera la optimización o elige otro archivo antes de subir.');
  };
  const internal = new WeakSet();
  document.addEventListener('change', e => {
    const input = e.target;
    if (!['videoFile','statePreviewFile'].includes(input.id) || internal.has(input)) return;
    window.MP_resetVideo(input);
    const file = input.files[0];
    if (!file || !['video/mp4','video/webm'].includes(file.type)) return;
    e.stopImmediatePropagation();
    const panel = document.createElement('div'), label = document.createElement('div');
    panel.style.cssText='padding:12px;margin:8px 0;border:1px solid #83b6ac;border-radius:10px;line-height:1.5;grid-column:1/-1';
    label.setAttribute('role','status');
    panel.append(label);
    (input.closest('label') || input).after(panel);
    const controller = new AbortController();
    const job = {file,controller,panel,ready:false};
    jobs.set(input,job);
    const target = (input.id === 'videoFile' ? 5 : 3)*MB;
    const current = () => jobs.get(input) === job && input.files[0] === job.file && input.isConnected;
    function button(text,fn) {
      const b = document.createElement('button');
      b.type='button'; b.textContent=text;
      b.onclick = () => { if(current()) fn(); };
      panel.append(b);
    }
    function use(result,text) {
      if (!current()) return;
      if (result.size > max) { blocked('Supera el límite de subida de 20 MB.'); return; }
      if (input.files[0] !== result) {
        const transfer = new DataTransfer();
        transfer.items.add(result);
        input.files=transfer.files;
        if (input.files[0] !== result) throw Error('No se pudo seleccionar la copia.');
      }
      job.file=result;
      job.ready=true;
      panel.replaceChildren(label);
      label.textContent=text+(result.size>target?' Supera el objetivo de '+target/MB+' MB. '+advice:'')+' Revisa la vista previa antes de guardar.';
      if (result !== file && file.size <= max) button('Usar original',()=>use(file,'Original · '+size(file)));
      internal.add(input);
      try { input.dispatchEvent(new Event('change',{bubbles:true})); }
      finally { internal.delete(input); }
    }
    function blocked(message) {
      if (!current() || job.ready) return;
      panel.replaceChildren(label);
      label.textContent=message+' No se ha subido nada. '+advice;
      if (file.size <= max) button('Usar original ('+size(file)+')',()=>use(file,'Original · '+size(file)));
    }
    label.textContent='Preparando video localmente… Mantén la pestaña visible.';
    button('Cancelar',()=>{ controller.abort(); blocked('Optimización cancelada.'); });
    const watch = setInterval(()=>{
      if (!current() || document.hidden) controller.abort();
      if (!current()) panel.remove();
    },250);
    prepare(file,controller.signal,p=>{
      label.textContent='Optimizando hasta 720p · '+p+' % · Mantén esta pestaña visible. Puede tardar lo que dura el video.';
    },target).then(r=>{
      if (controller.signal.aborted) blocked('Optimización interrumpida.');
      else use(r.file,r.text);
    }).catch(err=>blocked(controller.signal.aborted?'Optimización interrumpida.':err.message))
      .finally(()=>clearInterval(watch));
  },true);
})();
