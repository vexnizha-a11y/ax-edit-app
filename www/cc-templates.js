(function(){
  // Registry of REAL user-provided CCs only (no fake/AI presets)
  const AX_CC_LIST = [
    {
      id: 'nova-cc-4',
      name: 'CC 4',
      author: 'Murali',
      category: 'Free Fire',
      effectsCount: 6,
      effects: ['1 S_Sharpen 2', '2 S_Sharpen 2', '3 S_Sharpen 2', '4 Look', '5 Contrast', '6 Cool Shadows'],
      params: {
        sharpen: 1.35,
        contrast: 1.24,
        saturation: 1.32,
        gamma: 1.12,
        shadowTint: [0.035, 0.012, 0.085],
        highlightBoost: 1.05
      }
    }
  ];

  const PLAY_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="#ffffff" style="display:block;padding-left:2px;"><path d="M8 5v14l11-7z"/></svg>';
  const PAUSE_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="#ffffff" style="display:block;"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';
  const CC_ICON_SVG = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M12 7l5 5-5 5"/></svg>';

  const ccState = {
    activeCC: AX_CC_LIST[0],
    videoEl: null,
    videoUrl: null,
    intensity: 1.0,
    splitMode: true,
    splitPos: 0.5,
    playing: false,
    exporting: false,
    rafId: null,
    gl: null,
    glProg: null,
    glTex: null,
    glLocs: null,
    audioCtx: null,
    audioSrc: null,
    audioDest: null
  };

  function injectCCStyles() {
    if (document.getElementById('ax-cc-styles')) return;
    const st = document.createElement('style');
    st.id = 'ax-cc-styles';
    st.textContent = `
      #axCcOverlay {
        position: fixed; inset: 0; z-index: 99990;
        background: radial-gradient(circle at 50% 0%, #261046 0%, #0b0616 55%, #06030c 100%);
        color: #f8fafc; font-family: 'Inter', -apple-system, sans-serif;
        display: none; flex-direction: column; overflow-y: auto;
        padding: 16px 16px 36px;
      }
      #axCcOverlay.open { display: flex; }
      .ax-cc-wrap { width: 100%; max-width: 480px; margin: 0 auto; }
      .ax-cc-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
      .ax-cc-back {
        display: inline-flex; align-items: center; gap: 6px;
        background: rgba(168,85,247,0.14); border: 1px solid rgba(192,132,252,0.32);
        color: #fff; padding: 8px 13px; border-radius: 12px; font-size: 13px; font-weight: 700; cursor: pointer;
      }
      .ax-cc-title { font-size: 19px; font-weight: 800; letter-spacing: -0.02em; }
      .ax-cc-pill {
        font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px;
        background: rgba(168,85,247,0.22); border: 1px solid rgba(192,132,252,0.35); color: #e9d5ff;
      }
      .ax-cc-card {
        background: linear-gradient(145deg, rgba(88,28,135,0.32), rgba(15,10,30,0.88));
        border: 1px solid rgba(192,132,252,0.32); border-radius: 20px; padding: 16px;
        box-shadow: 0 14px 36px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.08);
        margin-bottom: 14px;
      }
      .ax-cc-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 14px; }
      .ax-cc-chip {
        font-size: 11px; padding: 4px 9px; border-radius: 999px;
        background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); color: #cbd5e1;
      }
      .ax-cc-btn {
        width: 100%; padding: 12px 14px; border-radius: 13px; border: none;
        background: linear-gradient(135deg, #9333ea, #6366f1); color: #fff;
        font-size: 14px; font-weight: 800; cursor: pointer;
        box-shadow: 0 8px 22px rgba(147,51,234,0.35);
      }
      .ax-cc-btn.sec {
        background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.16);
        box-shadow: none; font-weight: 700;
      }
      .ax-cc-drop {
        border: 1.5px dashed rgba(192,132,252,0.4); background: rgba(147,51,234,0.08);
        border-radius: 16px; padding: 18px 14px; text-align: center; cursor: pointer; margin-bottom: 12px;
      }
      .ax-cc-stage {
        position: relative; width: 100%; background: #05030a; border-radius: 16px;
        border: 1px solid rgba(192,132,252,0.28); overflow: hidden;
        display: flex; align-items: center; justify-content: center; min-height: 280px;
      }
      #axCcCanvas { width: 100%; max-height: 460px; object-fit: contain; display: block; touch-action: none; }
      .ax-cc-ba-tag {
        position: absolute; bottom: 10px; font-size: 10px; font-weight: 800;
        padding: 3px 8px; border-radius: 999px; background: rgba(0,0,0,0.65);
        color: #fff; pointer-events: none; letter-spacing: 0.05em;
      }
      .ax-cc-ctrl {
        display: flex; align-items: center; gap: 10px; margin-top: 10px;
      }
      .ax-cc-play {
        width: 40px; height: 40px; border-radius: 12px; border: 1px solid rgba(192,132,252,0.35);
        background: rgba(147,51,234,0.24); color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0;
      }
      .ax-cc-slider-box {
        margin-top: 12px; padding: 11px 12px; border-radius: 13px;
        background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1);
      }
      .ax-cc-status {
        margin-top: 10px; font-size: 12px; color: #c4b5fd; min-height: 16px; text-align: center;
      }
    `;
    document.head.appendChild(st);
  }

  // --- SINGLE-PASS WEBGL SHADER FOR CC 4 (60FPS GPU) ---
  function initWebGL(canvas) {
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false });
    if (!gl) return false;

    const vsSrc = `
      attribute vec2 a_pos;
      varying vec2 v_uv;
      void main() {
        v_uv = vec2((a_pos.x + 1.0) * 0.5, 1.0 - (a_pos.y + 1.0) * 0.5);
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;
    const fsSrc = `
      precision mediump float;
      uniform sampler2D u_tex;
      uniform vec2 u_texel;
      uniform float u_intensity;
      uniform float u_split;
      uniform float u_sharpen;
      uniform float u_contrast;
      uniform float u_sat;
      uniform float u_gamma;
      uniform vec3 u_shadowTint;
      varying vec2 v_uv;

      void main() {
        vec4 orig4 = texture2D(u_tex, v_uv);
        vec3 orig = orig4.rgb;

        if (u_split > 0.001) {
          if (abs(v_uv.x - u_split) < 0.004) {
            gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0);
            return;
          }
          if (v_uv.x < u_split) {
            gl_FragColor = vec4(orig, 1.0);
            return;
          }
        }

        // 1. Multi-tap Unsharp Mask (3x S_Sharpen 2 ultra-crisp clarity)
        vec3 blur = (
          texture2D(u_tex, v_uv + vec2(-u_texel.x, 0.0)).rgb +
          texture2D(u_tex, v_uv + vec2( u_texel.x, 0.0)).rgb +
          texture2D(u_tex, v_uv + vec2(0.0, -u_texel.y)).rgb +
          texture2D(u_tex, v_uv + vec2(0.0,  u_texel.y)).rgb +
          texture2D(u_tex, v_uv + vec2(-u_texel.x * 1.6, -u_texel.y * 1.6)).rgb +
          texture2D(u_tex, v_uv + vec2( u_texel.x * 1.6,  u_texel.y * 1.6)).rgb
        ) / 6.0;
        vec3 sharp = clamp(orig + (orig - blur) * (u_sharpen * u_intensity), 0.0, 1.0);

        // 2. Deep Crushed Blacks + High Contrast S-Curve (Look)
        vec3 c = pow(sharp, vec3(mix(1.0, u_gamma, u_intensity)));
        c = clamp((c - 0.5) * mix(1.0, u_contrast, u_intensity) + 0.5, 0.0, 1.0);

        // 3. Cool Purple-Blue Shadow Tint + Vivid Accent Saturation
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        float shadowMask = 1.0 - smoothstep(0.0, 0.55, lum);
        c = clamp(c + u_shadowTint * shadowMask * u_intensity, 0.0, 1.0);

        float lum2 = dot(c, vec3(0.299, 0.587, 0.114));
        c = clamp(mix(vec3(lum2), c, mix(1.0, u_sat, u_intensity)), 0.0, 1.0);

        // 4. Subtle Crisp Highlight Pop
        float hiMask = smoothstep(0.65, 1.0, lum2);
        c = clamp(c + vec3(0.04) * hiMask * u_intensity, 0.0, 1.0);

        gl_FragColor = vec4(c, 1.0);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    }
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return false;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    ccState.gl = gl;
    ccState.glProg = prog;
    ccState.glTex = tex;
    ccState.glLocs = {
      texel: gl.getUniformLocation(prog, 'u_texel'),
      intensity: gl.getUniformLocation(prog, 'u_intensity'),
      split: gl.getUniformLocation(prog, 'u_split'),
      sharpen: gl.getUniformLocation(prog, 'u_sharpen'),
      contrast: gl.getUniformLocation(prog, 'u_contrast'),
      sat: gl.getUniformLocation(prog, 'u_sat'),
      gamma: gl.getUniformLocation(prog, 'u_gamma'),
      shadowTint: gl.getUniformLocation(prog, 'u_shadowTint')
    };
    return true;
  }

  function renderCCFrame() {
    const cvs = document.getElementById('axCcCanvas');
    const vid = ccState.videoEl;
    if (!cvs || !vid || vid.readyState < 2) return;

    const p = ccState.activeCC.params;
    const splitVal = (ccState.splitMode && !ccState.exporting) ? ccState.splitPos : 0.0;

    if (ccState.gl && ccState.glProg) {
      const gl = ccState.gl;
      gl.viewport(0, 0, cvs.width, cvs.height);
      gl.useProgram(ccState.glProg);
      gl.bindTexture(gl.TEXTURE_2D, ccState.glTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, vid);

      gl.uniform2f(ccState.glLocs.texel, 1.0 / cvs.width, 1.0 / cvs.height);
      gl.uniform1f(ccState.glLocs.intensity, ccState.intensity);
      gl.uniform1f(ccState.glLocs.split, splitVal);
      gl.uniform1f(ccState.glLocs.sharpen, p.sharpen);
      gl.uniform1f(ccState.glLocs.contrast, p.contrast);
      gl.uniform1f(ccState.glLocs.sat, p.saturation);
      gl.uniform1f(ccState.glLocs.gamma, p.gamma);
      gl.uniform3f(ccState.glLocs.shadowTint, p.shadowTint[0], p.shadowTint[1], p.shadowTint[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    } else {
      // Safe 2D Canvas fallback
      const ctx = cvs.getContext('2d');
      ctx.filter = `contrast(${1 + (p.contrast - 1) * ccState.intensity}) saturate(${1 + (p.saturation - 1) * ccState.intensity})`;
      ctx.drawImage(vid, 0, 0, cvs.width, cvs.height);
      ctx.filter = 'none';
    }
  }

  function loopCC() {
    if (!ccState.playing) return;
    renderCCFrame();
    const vid = ccState.videoEl;
    const scrub = document.getElementById('axCcScrub');
    const tLbl = document.getElementById('axCcTime');
    if (vid && scrub && tLbl) {
      scrub.value = vid.currentTime.toFixed(2);
      tLbl.textContent = `${vid.currentTime.toFixed(1)}s / ${(vid.duration || 0).toFixed(1)}s`;
    }
    ccState.rafId = requestAnimationFrame(loopCC);
  }

  function pauseCC() {
    ccState.playing = false;
    if (ccState.rafId) cancelAnimationFrame(ccState.rafId);
    if (ccState.videoEl) ccState.videoEl.pause();
    const btn = document.getElementById('axCcPlayBtn');
    if (btn) btn.innerHTML = PLAY_SVG;
  }

  function buildOverlay() {
    if (document.getElementById('axCcOverlay')) return;
    injectCCStyles();

    const ov = document.createElement('div');
    ov.id = 'axCcOverlay';
    ov.innerHTML = `
      <div class="ax-cc-wrap">
        <div class="ax-cc-top">
          <button type="button" class="ax-cc-back" id="axCcBackBtn">← Home</button>
          <span class="ax-cc-title">CC Templates</span>
          <span class="ax-cc-pill">${AX_CC_LIST.length} CC</span>
        </div>

        <!-- GALLERY VIEW -->
        <div id="axCcGalleryView">
          ${AX_CC_LIST.map(cc => `
            <div class="ax-cc-card">
              <div style="display:flex;align-items:center;justify-content:space-between;">
                <div>
                  <div style="font-size:20px;font-weight:900;color:#fff;">${cc.name}</div>
                  <div style="font-size:12px;color:#c4b5fd;margin-top:2px;">by ${cc.author} · ${cc.category} · ${cc.effectsCount} effects</div>
                </div>
                <span class="ax-cc-pill">4K SHARP</span>
              </div>
              <div class="ax-cc-chips">
                ${cc.effects.map(e => `<span class="ax-cc-chip">${e}</span>`).join('')}
              </div>
              <button type="button" class="ax-cc-btn" onclick="window.__openAxCcEditor('${cc.id}')">Use ${cc.name} on Video</button>
            </div>
          `).join('')}
        </div>

        <!-- EDITOR VIEW -->
        <div id="axCcEditorView" style="display:none;">
          <div class="ax-cc-drop" onclick="document.getElementById('axCcFileInput').click()">
            <div style="font-size:14px;font-weight:800;color:#fff;" id="axCcFileLabel">Pick Free Fire / Edit Video</div>
            <div style="font-size:11.5px;color:#c4b5fd;margin-top:3px;">MP4 · WebM · GPU 1-Pass Render</div>
            <input type="file" id="axCcFileInput" accept="video/*" style="display:none;" />
          </div>

          <div class="ax-cc-stage" id="axCcStage">
            <canvas id="axCcCanvas" width="720" height="1280"></canvas>
            <span class="ax-cc-ba-tag" id="axCcTagBefore" style="left:10px;display:none;">BEFORE</span>
            <span class="ax-cc-ba-tag" id="axCcTagAfter" style="right:10px;display:none;">AFTER (CC 4)</span>
          </div>

          <div class="ax-cc-ctrl">
            <button type="button" class="ax-cc-play" id="axCcPlayBtn">${PLAY_SVG}</button>
            <input type="range" id="axCcScrub" min="0" max="10" step="0.02" value="0" style="flex:1;accent-color:#a855f7;" />
            <span id="axCcTime" style="font-size:11px;color:#cbd5e1;min-width:66px;text-align:right;">0.0s / 0.0s</span>
          </div>

          <div class="ax-cc-slider-box">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:6px;">
              <span>CC 4 Intensity</span>
              <span id="axCcIntVal" style="color:#c084fc;">100%</span>
            </div>
            <input type="range" id="axCcIntSlider" min="0" max="100" value="100" style="width:100%;accent-color:#a855f7;" />
          </div>

          <div style="display:flex;gap:8px;margin-top:12px;">
            <button type="button" class="ax-cc-btn sec" id="axCcSplitBtn" style="flex:1;">Before/After: ON</button>
            <button type="button" class="ax-cc-btn" id="axCcExportBtn" style="flex:1;">Export Video</button>
          </div>
          <div class="ax-cc-status" id="axCcStatus"></div>
        </div>
      </div>
    `;
    document.body.appendChild(ov);

    // Back button behavior
    document.getElementById('axCcBackBtn').onclick = () => {
      pauseCC();
      const ed = document.getElementById('axCcEditorView');
      const gal = document.getElementById('axCcGalleryView');
      if (ed.style.display !== 'none') {
        ed.style.display = 'none';
        gal.style.display = 'block';
        document.getElementById('axCcBackBtn').textContent = '← Home';
      } else {
        ov.classList.remove('open');
      }
    };

    // Drag canvas for Before/After split compare
    const cvs = document.getElementById('axCcCanvas');
    const updateSplit = (clientX) => {
      if (!ccState.splitMode) return;
      const r = cvs.getBoundingClientRect();
      ccState.splitPos = Math.max(0.05, Math.min(0.95, (clientX - r.left) / r.width));
      renderCCFrame();
    };
    cvs.addEventListener('pointerdown', e => { updateSplit(e.clientX); cvs.setPointerCapture(e.pointerId); });
    cvs.addEventListener('pointermove', e => { if (e.buttons > 0) updateSplit(e.clientX); });

    // Video file load
    document.getElementById('axCcFileInput').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      pauseCC();
      if (ccState.videoUrl) URL.revokeObjectURL(ccState.videoUrl);
      ccState.videoUrl = URL.createObjectURL(file);
      document.getElementById('axCcFileLabel').textContent = file.name;

      if (!ccState.videoEl) {
        ccState.videoEl = document.createElement('video');
        ccState.videoEl.playsInline = true;
        ccState.videoEl.crossOrigin = 'anonymous';
        ccState.videoEl.onended = () => pauseCC();
      }
      const vid = ccState.videoEl;
      vid.src = ccState.videoUrl;
      vid.onloadeddata = () => {
        const maxSide = 1280;
        let w = vid.videoWidth || 720, h = vid.videoHeight || 1280;
        if (Math.max(w, h) > maxSide) {
          const sc = maxSide / Math.max(w, h);
          w = Math.round(w * sc); h = Math.round(h * sc);
        }
        cvs.width = w; cvs.height = h;
        if (!ccState.gl) initWebGL(cvs);
        document.getElementById('axCcScrub').max = (vid.duration || 10).toFixed(2);
        document.getElementById('axCcTime').textContent = `0.0s / ${(vid.duration || 0).toFixed(1)}s`;
        document.getElementById('axCcTagBefore').style.display = ccState.splitMode ? 'block' : 'none';
        document.getElementById('axCcTagAfter').style.display = ccState.splitMode ? 'block' : 'none';
        document.getElementById('axCcStatus').textContent = 'CC 4 applied! Drag preview to compare Before/After.';
        renderCCFrame();
      };
    });

    // Play/Pause
    document.getElementById('axCcPlayBtn').onclick = () => {
      const vid = ccState.videoEl;
      if (!vid || !ccState.videoUrl) {
        document.getElementById('axCcStatus').textContent = 'Pehle koi video select karo.';
        return;
      }
      if (ccState.playing) {
        pauseCC();
      } else {
        if (vid.currentTime >= vid.duration - 0.05) vid.currentTime = 0;
        ccState.playing = true;
        document.getElementById('axCcPlayBtn').innerHTML = PAUSE_SVG;
        vid.play().catch(() => {});
        loopCC();
      }
    };

    // Scrubber
    document.getElementById('axCcScrub').addEventListener('input', (e) => {
      if (!ccState.videoEl) return;
      ccState.videoEl.currentTime = parseFloat(e.target.value) || 0;
      setTimeout(renderCCFrame, 40);
    });

    // Intensity slider
    document.getElementById('axCcIntSlider').addEventListener('input', (e) => {
      ccState.intensity = (parseInt(e.target.value, 10) || 0) / 100;
      document.getElementById('axCcIntVal').textContent = Math.round(ccState.intensity * 100) + '%';
      renderCCFrame();
    });

    // Split Toggle
    document.getElementById('axCcSplitBtn').onclick = () => {
      ccState.splitMode = !ccState.splitMode;
      document.getElementById('axCcSplitBtn').textContent = `Before/After: ${ccState.splitMode ? 'ON' : 'OFF'}`;
      document.getElementById('axCcTagBefore').style.display = ccState.splitMode ? 'block' : 'none';
      document.getElementById('axCcTagAfter').style.display = ccState.splitMode ? 'block' : 'none';
      renderCCFrame();
    };

    // Export Video (Full CC without split line)
    document.getElementById('axCcExportBtn').onclick = async () => {
      const vid = ccState.videoEl;
      if (!vid || !ccState.videoUrl) {
        document.getElementById('axCcStatus').textContent = 'Pehle video select karo.';
        return;
      }
      if (!cvs.captureStream || typeof MediaRecorder === 'undefined') {
        document.getElementById('axCcStatus').textContent = 'MediaRecorder is device par supported nahi hai.';
        return;
      }
      pauseCC();
      ccState.exporting = true;
      document.getElementById('axCcStatus').textContent = 'Exporting CC 4 video (GPU)... please wait.';

      const stream = cvs.captureStream(30);
      try {
        if (!ccState.audioCtx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          ccState.audioCtx = new AC();
          ccState.audioSrc = ccState.audioCtx.createMediaElementSource(vid);
          ccState.audioDest = ccState.audioCtx.createMediaStreamDestination();
          ccState.audioSrc.connect(ccState.audioCtx.destination);
          ccState.audioSrc.connect(ccState.audioDest);
        }
        if (ccState.audioCtx.state === 'suspended') await ccState.audioCtx.resume();
        ccState.audioDest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
      } catch (e) {}

      const chunks = [];
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
      rec.ondataavailable = ev => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      rec.onstop = () => {
        ccState.exporting = false;
        const blob = new Blob(chunks, { type: 'video/webm' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `ax-edit-${ccState.activeCC.id}-${Date.now()}.webm`;
        a.click();
        document.getElementById('axCcStatus').textContent = 'CC 4 Video exported & saved!';
        renderCCFrame();
      };

      vid.currentTime = 0;
      rec.start();
      ccState.playing = true;
      document.getElementById('axCcPlayBtn').innerHTML = PAUSE_SVG;
      vid.play().catch(() => {});
      loopCC();

      const watcher = setInterval(() => {
        if (!ccState.playing || vid.ended) {
          clearInterval(watcher);
          if (rec.state !== 'inactive') rec.stop();
        }
      }, 150);
    };
  }

  window.__openAxCcEditor = function(ccId) {
    ccState.activeCC = AX_CC_LIST.find(c => c.id === ccId) || AX_CC_LIST[0];
    document.getElementById('axCcGalleryView').style.display = 'none';
    document.getElementById('axCcEditorView').style.display = 'block';
    document.getElementById('axCcBackBtn').textContent = '← All CCs';
  };

  window.openAxCcTemplates = function() {
    buildOverlay();
    document.getElementById('axCcGalleryView').style.display = 'block';
    document.getElementById('axCcEditorView').style.display = 'none';
    document.getElementById('axCcBackBtn').textContent = '← Home';
    document.getElementById('axCcOverlay').classList.add('open');
  };

  // --- INJECT "CC Templates" CARD INTO HOME GRID (MATCHING EXISTING PURPLE GLASS CARDS) ---
  function injectHomeCCCard() {
    if (document.getElementById('axCcHomeCard')) return;
    const candidates = Array.from(document.querySelectorAll('div, button, a'));
    const refCard = candidates.find(el => {
      const t = (el.textContent || '').toLowerCase();
      return t.includes('audio editor') && t.includes('trim') && el.children.length >= 2 && el.children.length <= 5;
    }) || candidates.find(el => {
      const t = (el.textContent || '').toLowerCase();
      return t.includes('viral effects') && el.children.length >= 2 && el.children.length <= 5;
    });

    if (!refCard || !refCard.parentElement) return;
    const card = refCard.cloneNode(true);
    card.id = 'axCcHomeCard';
    card.removeAttribute('onclick');
    card.onclick = () => window.openAxCcTemplates();

    // Update icon, badge, title & desc cleanly while preserving exact native purple card CSS
    const svg = card.querySelector('svg');
    if (svg && svg.parentElement) svg.parentElement.innerHTML = CC_ICON_SVG;

    const textNodes = [];
    const walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walk.nextNode())) {
      if (n.nodeValue && n.nodeValue.trim()) textNodes.push(n);
    }
    textNodes.forEach(node => {
      const v = node.nodeValue.trim().toLowerCase();
      if (v.includes('tools') || v === 'new' || v === 'pro') {
        node.nodeValue = 'NEW';
      } else if (v.includes('audio editor') || v.includes('viral effects')) {
        node.nodeValue = 'CC Templates';
      } else if (v.includes('trim') || v.includes('newspaper')) {
        node.nodeValue = 'Nova CCs · CC 4 (4K Sharp)';
      }
    });

    refCard.parentElement.appendChild(card);
  }

  const obs = new MutationObserver(injectHomeCCCard);
  function init() {
    injectHomeCCCard();
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', init);
})();
