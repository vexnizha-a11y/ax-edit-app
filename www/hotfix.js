(function(){
  const origFetch = window.fetch;
  window.__AX_EMOTION = 'normal'; // 'normal' | 'happy' | 'sad'
  window.__AX_AI_GIFS = [];

  function fetchWithTimeout(url, opts, ms = 25000) {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), ms);
    const merged = Object.assign({}, opts || {}, { signal: ctrl.signal });
    return origFetch.call(window, url, merged).finally(() => clearTimeout(id));
  }

  // --- 1. INJECT KLIPY API KEY FIELD WITH DIRECT "GET FREE KEY" LINK ABOVE IT ---
  function injectKlipyKeyUI() {
    if (document.getElementById('klipyKeyInput')) return;
    const giphyInput = document.getElementById('giphyKeyInput');
    if (!giphyInput || !giphyInput.parentElement) return;

    const wrap = document.createElement('div');
    wrap.id = 'klipyKeyWrap';
    wrap.style.cssText = 'margin-top:12px;';
    wrap.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
        <span style="font-size:12px;font-weight:700;color:#e9d5ff;">KLIPY GIF API Key (Best Transparent GIFs)</span>
        <a class="get-key-link" href="https://partner.klipy.com/" target="_blank" rel="noopener" style="font-size:11.5px;color:#c084fc;text-decoration:none;font-weight:700;">↗ Get Free KLIPY Key</a>
      </div>
      <input type="password" id="klipyKeyInput" class="api-input" placeholder="Paste KLIPY API Key (Optional - upgrades GIFs)..." />
    `;
    giphyInput.insertAdjacentElement('afterend', wrap);

    const klipyInput = document.getElementById('klipyKeyInput');
    klipyInput.value = localStorage.getItem('ax_klipy_key') || '';
    klipyInput.addEventListener('input', () => {
      localStorage.setItem('ax_klipy_key', klipyInput.value.trim());
    });
  }

  // --- 2. EMOTION GIF POOLS (REAL ANIMATED GIFs ONLY — ZERO EMOJIS, ZERO CAT/SPIDER SPAM) ---
  const EMOTION_GIF_POOLS = {
    normal: [
      { match: ['idea', 'soch', 'think', 'secret', 'tip', 'trick'], query: 'lightbulb idea' },
      { match: ['edit', 'video', 'cinematic', 'visual', 'design', 'typography'], query: 'magic sparkle motion' },
      { match: ['grow', 'pro', 'level', 'safar', 'shuru', 'start', 'fast'], query: 'rocket launch' },
      { match: ['fire', 'viral', 'trending', 'power', 'energy'], query: 'fire flame' },
      { match: ['money', 'paisa', 'free', 'win', 'profit'], query: 'flying cash money' },
      { match: ['follow', 'subscribe', 'like', 'comment', 'share'], query: 'subscribe bell' }
    ],
    happy: [
      { match: ['win', 'success', 'jeet', 'finally', 'swagat', 'happy'], query: 'confetti celebration' },
      { match: ['wow', 'amazing', 'next', 'level', 'kamaal', 'best'], query: 'mind blown sparkle' },
      { match: ['love', 'dil', 'pyaar', 'pasand', 'follow'], query: 'glowing hearts' },
      { match: ['dance', 'fun', 'maza', 'enjoy', 'vibe'], query: 'party vibe dance' },
      { match: ['fire', 'viral', 'energy', 'boost'], query: 'fireworks celebration' }
    ],
    sad: [
      { match: ['sad', 'dukh', 'cry', 'dard', 'alone', 'miss'], query: 'sad rain cloud' },
      { match: ['heart', 'dil', 'pyaar', 'toot', 'dhoka'], query: 'broken heart glitch' },
      { match: ['fail', 'haar', 'lost', 'khatam', 'problem'], query: 'rain falling mood' },
      { match: ['wait', 'waqt', 'time', 'life', 'zindagi'], query: 'lonely night rain' },
      { match: ['tired', 'thak', 'stress', 'over'], query: 'low battery tired' }
    ]
  };

  const EMOTION_DEFAULTS = {
    normal: ['sparkle motion', 'rocket launch', 'fire flame', 'lightbulb idea'],
    happy:  ['confetti party', 'fireworks sparkle', 'happy celebration', 'glowing stars'],
    sad:    ['rain falling', 'broken heart', 'sad rain cloud', 'lonely night rain']
  };

  const EMOTION_THEMES = {
    normal: {
      label: 'Normal',
      editorial: { bg: '#FAF5E8', text: '#141414', palette: ['#D95D24', '#1E3A8A'], anim: 'wipe' },
      paper:     { bg: '#F5F5F3', text: '#111111', palette: ['#C62828', '#1D4ED8'], anim: 'pop' },
      tint: 'rgba(0,0,0,0.06)'
    },
    happy: {
      label: 'Happy',
      editorial: { bg: '#FFFBEB', text: '#18181B', palette: ['#EA580C', '#0284C7'], anim: 'pop' },
      paper:     { bg: '#FFFDF4', text: '#111111', palette: ['#F97316', '#059669'], anim: 'pop' },
      tint: 'rgba(251, 191, 36, 0.08)'
    },
    sad: {
      label: 'Sad',
      editorial: { bg: '#16181F', text: '#E2E8F0', palette: ['#60A5FA', '#94A3B8'], anim: 'wipe' },
      paper:     { bg: '#E5E7EB', text: '#1E293B', palette: ['#334155', '#475569'], anim: 'wipe' },
      tint: 'rgba(15, 23, 42, 0.16)'
    }
  };

  // --- 3. AI EMOTION GIF KEYWORD GENERATOR (GROQ LLAMA 3.1) ---
  async function analyzeScriptForGifs(scriptText, authHeader) {
    if (!scriptText || !authHeader) return;
    const mood = window.__AX_EMOTION || 'normal';
    try {
      const prompt = `You are a video editor picking clean transparent GIF stickers for a ${mood.toUpperCase()} mood video.
Read the script and return 6 clean search queries (2-3 English words max) matched to key words.
RULES:
- Match the ${mood.toUpperCase()} emotion strictly.
- NEVER output emojis, cats, or spiders.
- Return ONLY a JSON array: [{"keywords":["word1"],"query":"confetti party","pos":"bottom-right"}]
Script:
${scriptText}`;
      const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
        body: JSON.stringify({ model: 'llama-3.1-8b-instant', temperature: 0.4, messages: [{ role: 'user', content: prompt }] })
      }, 10000);
      if (!res.ok) return;
      const data = await res.json();
      const raw = data.choices?.[0]?.message?.content || '';
      const m = raw.match(/\[[\s\S]*\]/);
      if (m) {
        const parsed = JSON.parse(m[0]);
        if (Array.isArray(parsed)) window.__AX_AI_GIFS = parsed.filter(x => x && x.query);
      }
    } catch (e) {}
  }

  // --- 4. LANGUAGE POLISH (HINGLISH / HINDI / MARATHI / ENGLISH) ---
  async function polishWithGroq(text, mode, authHeader) {
    try {
      const prompt = mode === 'hinglish'
        ? `Fix spelling & transcription errors in this Hinglish text. Keep Hindi in natural Roman Hinglish and spell ALL English words accurately (cinematic, visuals, next level, typography, creativity, editing, Instagram). Remove weird punctuation like semicolons inside words. Return ONLY the clean text:\n\n${text}`
        : `Translate/convert this text into pure natural ${mode === 'marathi' ? 'Marathi (मराठी)' : 'Hindi (हिन्दी)'} Devanagari script. Return ONLY the translated text:\n\n${text}`;
      const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
        body: JSON.stringify({ model: 'llama-3.1-8b-instant', temperature: 0.1, messages: [{ role: 'user', content: prompt }] })
      }, 15000);
      if (!res.ok) return null;
      const data = await res.json();
      return data.choices?.[0]?.message?.content?.trim() || null;
    } catch (e) { return null; }
  }

  window.fetch = async function(url, opts) {
    try {
      const langEl = document.getElementById('languageSelect');
      const langVal = langEl ? langEl.value : 'hinglish';
      const urlStr = typeof url === 'string' ? url : (url && url.url ? url.url : '');

      if (urlStr.includes('api.groq.com/openai/v1/audio/transcriptions') && opts && opts.body instanceof FormData) {
        let authHeader = '';
        if (opts.headers) {
          if (opts.headers instanceof Headers) {
            authHeader = (opts.headers.get('Authorization') || '').trim();
            if (authHeader) opts.headers.set('Authorization', authHeader);
          } else if (opts.headers.Authorization) {
            authHeader = opts.headers.Authorization.trim();
            opts.headers.Authorization = authHeader;
          }
        }

        if (langVal === 'english') {
          const origModel = opts.body.get('model') || 'whisper-large-v3-turbo';
          const transUrl = urlStr.replace('/audio/transcriptions', '/audio/translations');
          opts.body.set('model', 'whisper-large-v3');
          opts.body.delete('language');
          opts.body.set('prompt', 'Translate into clean natural English.');
          try {
            const transRes = await fetchWithTimeout(transUrl, opts, 25000);
            if (transRes.ok) {
              try {
                const c = await transRes.clone().json();
                if (c?.text && authHeader) await analyzeScriptForGifs(c.text, authHeader);
              } catch (e) {}
              return transRes;
            }
          } catch (e) {}
          opts.body.set('model', origModel);
          opts.body.set('language', 'en');
          return fetchWithTimeout(urlStr, opts, 25000);
        }

        if (langVal === 'hindi') {
          opts.body.set('language', 'hi');
          opts.body.set('prompt', 'नमस्ते दोस्तों, आज हम इस वीडियो के बारे में बात करेंगे।');
        } else if (langVal === 'marathi') {
          opts.body.set('language', 'mr');
          opts.body.set('prompt', 'नमस्कार मित्रांनो, आज आपण या व्हिडिओबद्दल बोलणार आहोत.');
        } else {
          opts.body.set('language', 'hi');
          opts.body.set('prompt', 'Swagat hai dosto! Yahan aapko milenge cinematic visuals, next level typography aur creativity.');
        }

        const res = await fetchWithTimeout(urlStr, opts, 25000);
        if (!res.ok || !authHeader) return res;

        try {
          const data = await res.clone().json();
          if (data && data.text) {
            const [polished] = await Promise.all([
              ['hinglish', 'hindi', 'marathi'].includes(langVal) ? polishWithGroq(data.text, langVal, authHeader) : Promise.resolve(null),
              analyzeScriptForGifs(data.text, authHeader)
            ]);
            if (polished) {
              data.text = polished;
              if (Array.isArray(data.words) && data.words.length > 0) {
                const newWords = polished.split(/\s+/).filter(Boolean);
                const startT = data.words[0].start || 0;
                const endT = data.words[data.words.length - 1].end || (startT + 5);
                const step = (endT - startT) / Math.max(1, newWords.length);
                data.words = newWords.map((w, i) => ({
                  word: w,
                  start: +(startT + i * step).toFixed(2),
                  end: +(startT + (i + 1) * step).toFixed(2)
                }));
              }
              if (Array.isArray(data.segments) && data.segments.length > 0) {
                data.segments[0].text = polished;
                data.segments = [data.segments[0]];
              }
              return new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
            }
          }
        } catch (e) {}
        return res;
      }
    } catch (e) {}
    return origFetch.call(this, url, opts);
  };

  // --- 5. REAL ANIMATED GIF DECODER (ArrayBuffer Fixes Frozen Frames on Android WebView) ---
  async function decodeGifToFrames(targetUrl) {
    const resp = await fetchWithTimeout(targetUrl, { mode: 'cors' }, 10000);
    if (!resp.ok) return null;
    const buf = await resp.arrayBuffer();
    const ct = (resp.headers.get('content-type') || '').split(';')[0].trim() || (targetUrl.includes('.gif') ? 'image/gif' : 'image/webp');
    if (!('ImageDecoder' in window)) return null;
    if (!(await ImageDecoder.isTypeSupported(ct).catch(() => false))) return null;

    const decoder = new ImageDecoder({ data: buf, type: ct });
    await decoder.tracks.ready;
    const total = decoder.tracks.selectedTrack.frameCount || 1;
    if (total <= 1) { decoder.close(); return null; }

    const maxFrames = 30;
    const step = total > maxFrames ? Math.ceil(total / maxFrames) : 1;
    const frames = [];
    let durUs = 0;
    for (let i = 0; i < total && frames.length < maxFrames; i += step) {
      const r = await decoder.decode({ frameIndex: i });
      durUs += (r.image.duration || 75000);
      frames.push(await createImageBitmap(r.image));
      r.image.close();
    }
    decoder.close();
    const fps = Math.max(6, Math.min(22, Math.round(1 / Math.max(0.045, (durUs / frames.length) / 1e6))));
    return { type: 'animated', frames, fps };
  }

  window.loadAnimatedStickerAsset = async function(url) {
    if (!url) return null;
    if (typeof stickerAssetCache !== 'undefined' && stickerAssetCache.has(url)) return stickerAssetCache.get(url);

    if (url.includes('.gif') || url.includes('.webp')) {
      try {
        const asset = await decodeGifToFrames(url);
        if (asset) {
          if (typeof stickerAssetCache !== 'undefined') stickerAssetCache.set(url, asset);
          return asset;
        }
      } catch (e) {}
      if (url.includes('.webp')) {
        try {
          const gifUrl = url.replace(/\.webp(\?.*)?$/i, '.gif$1');
          const asset = await decodeGifToFrames(gifUrl);
          if (asset) {
            if (typeof stickerAssetCache !== 'undefined') stickerAssetCache.set(url, asset);
            return asset;
          }
        } catch (e) {}
      }
    }
    try {
      const img = await loadImageCORS(url);
      const asset = { type: 'static', img };
      if (typeof stickerAssetCache !== 'undefined') stickerAssetCache.set(url, asset);
      return asset;
    } catch (e) { return null; }
  };

  // --- 6. DUAL GIF ENGINE: KLIPY (PRIMARY IF KEY SET) + GIPHY (FALLBACK) ---
  async function searchKlipyStickers(query, klipyKey) {
    if (!klipyKey || !query) return [];
    try {
      const res = await fetchWithTimeout(
        `https://api.klipy.com/api/v1/${encodeURIComponent(klipyKey)}/stickers/search?q=${encodeURIComponent(query)}&per_page=10&locale=in`,
        {}, 10000
      );
      if (!res.ok) return [];
      const json = await res.json();
      const items = json?.data?.data || json?.data || [];
      return items.map(it =>
        it?.file?.sm?.gif?.url ||
        it?.file?.md?.gif?.url ||
        it?.file?.hd?.gif?.url ||
        it?.file?.sm?.webp?.url ||
        it?.file?.md?.webp?.url
      ).filter(Boolean);
    } catch (e) { return []; }
  }

  window.searchGiphyStickers = async function(query, giphyKey) {
    if (!query) return [];
    const key = query.toLowerCase().trim();
    const klipyKey = (document.getElementById('klipyKeyInput')?.value || localStorage.getItem('ax_klipy_key') || '').trim();

    let urls = [];
    // 1. Try KLIPY first if user added free KLIPY key
    if (klipyKey) {
      urls = await searchKlipyStickers(key, klipyKey);
    }

    // 2. Fallback to GIPHY stickers
    if (urls.length === 0 && giphyKey) {
      try {
        const res = await fetchWithTimeout(
          `https://api.giphy.com/v1/stickers/search?api_key=${encodeURIComponent(giphyKey)}&q=${encodeURIComponent(key)}&limit=10&rating=g`,
          {}, 10000
        );
        if (res.ok) {
          const data = await res.json();
          urls = (data.data || []).map(item =>
            item?.images?.fixed_width_small?.url ||
            item?.images?.fixed_width?.url ||
            item?.images?.fixed_width_small?.webp
          ).filter(Boolean);
        }
      } catch (e) {}
    }

    for (let i = urls.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [urls[i], urls[j]] = [urls[j], urls[i]];
    }
    if (typeof giphyQueryCache !== 'undefined') giphyQueryCache.set(key, urls);
    return urls;
  };

  // --- 7. EMOTION-DRIVEN GIF DIRECTOR ---
  window.inferSceneStickerCue = function(sceneText, sceneIdx) {
    const t = (sceneText || '').toLowerCase();
    if (t.includes('instagram') || t.includes('insta') || t.includes('reel')) return { type: 'logo', query: 'instagram', pos: 'under-word' };
    if (t.includes('youtube')) return { type: 'logo', query: 'youtube', pos: 'under-word' };
    if (t.includes('pinterest')) return { type: 'logo', query: 'pinterest', pos: 'under-word' };

    const mood = window.__AX_EMOTION || 'normal';
    const positions = ['bottom-right', 'top-right', 'bottom-left'];

    if (Array.isArray(window.__AX_AI_GIFS) && window.__AX_AI_GIFS.length > 0) {
      for (const cue of window.__AX_AI_GIFS) {
        if (Array.isArray(cue.keywords) && cue.keywords.some(k => k && t.includes(k.toLowerCase()))) {
          return { type: 'meme', query: cue.query, pos: cue.pos || positions[sceneIdx % positions.length] };
        }
      }
    }

    const pool = EMOTION_GIF_POOLS[mood] || EMOTION_GIF_POOLS.normal;
    for (const item of pool) {
      if (item.match.some(k => t.includes(k))) {
        return { type: 'meme', query: item.query, pos: positions[sceneIdx % positions.length] };
      }
    }

    if (sceneIdx % 2 === 1) {
      const defs = EMOTION_DEFAULTS[mood] || EMOTION_DEFAULTS.normal;
      return { type: 'meme', query: defs[sceneIdx % defs.length], pos: positions[sceneIdx % positions.length] };
    }
    return null;
  };

  // --- 8. 3-EMOTION LOADER & SWITCHER (Normal / Happy / Sad) ---
  function showEmotionLoader(emotionName) {
    let ov = document.getElementById('axEmotionLoader');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'axEmotionLoader';
      ov.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(7,5,15,0.82);backdrop-filter:blur(10px);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-family:sans-serif;gap:12px;';
      document.body.appendChild(ov);
    }
    ov.innerHTML = `
      <div style="width:38px;height:38px;border:3px solid rgba(168,85,247,0.3);border-top-color:#c084fc;border-radius:50%;animation:axSpin 0.7s linear infinite;"></div>
      <div style="font-size:15px;font-weight:700;">Applying ${emotionName} Mode...</div>
      <div style="font-size:12px;color:#c4b5fd;">Updating mood colors & animated GIFs</div>
    `;
    ov.style.display = 'flex';
  }

  function hideEmotionLoader() {
    const ov = document.getElementById('axEmotionLoader');
    if (ov) ov.style.display = 'none';
  }

  function applyEmotionToStyles(mood) {
    const theme = EMOTION_THEMES[mood] || EMOTION_THEMES.normal;
    if (typeof STYLES !== 'undefined' && Array.isArray(STYLES)) {
      STYLES.forEach(s => {
        const cfg = s.id.includes('paper-collage') ? theme.paper : theme.editorial;
        s.bg = cfg.bg;
        s.text = cfg.text;
        s.palette = cfg.palette;
        s.anim = cfg.anim;
      });
      if (typeof state !== 'undefined') {
        const cur = STYLES.find(s => s.id === state.selectedStyleId);
        if (cur) { state.bgColor = cur.bg; state.textColor = cur.text; }
      }
      if (typeof renderStyleGrid === 'function') renderStyleGrid();
    }
  }

  window.selectAxEmotion = async function(mood) {
    if (!EMOTION_THEMES[mood]) return;
    window.__AX_EMOTION = mood;
    updateEmotionBarUI();
    showEmotionLoader(EMOTION_THEMES[mood].label);
    applyEmotionToStyles(mood);

    const giphyKey = (document.getElementById('giphyKeyInput')?.value || localStorage.getItem('giphyApiKey') || localStorage.getItem('ax_giphy_key') || '').trim();
    const klipyKey = (document.getElementById('klipyKeyInput')?.value || localStorage.getItem('ax_klipy_key') || '').trim();

    await new Promise(r => setTimeout(r, 650));

    try {
      if ((giphyKey || klipyKey) && typeof state !== 'undefined' && Array.isArray(state.scenes) && state.scenes.length > 0) {
        for (let i = 0; i < state.scenes.length; i++) {
          const sc = state.scenes[i];
          const cue = window.inferSceneStickerCue(sc.text || (sc.words || []).map(w => w.word || w).join(' '), i);
          if (cue && cue.type === 'meme') {
            const urls = await window.searchGiphyStickers(cue.query, giphyKey);
            if (urls.length > 0) {
              const asset = await window.loadAnimatedStickerAsset(urls[0]);
              if (asset) { sc.stickerCue = cue; sc.stickerAsset = asset; }
            }
          }
        }
      }
      cachedGrad = null;
      if (typeof renderFrame === 'function' && typeof state !== 'undefined') renderFrame(state.currentTime || 0);
    } catch (e) {}

    hideEmotionLoader();
  };

  function updateEmotionBarUI() {
    document.querySelectorAll('.ax-emo-btn').forEach(b => {
      const active = b.dataset.mood === window.__AX_EMOTION;
      b.style.background = active ? 'linear-gradient(135deg,#9333ea,#6366f1)' : 'rgba(255,255,255,0.06)';
      b.style.borderColor = active ? '#c084fc' : 'rgba(255,255,255,0.14)';
      b.style.color = active ? '#ffffff' : '#cbd5e1';
    });
  }

  function injectEmotionBar() {
    if (!document.getElementById('axSpinStyle')) {
      const st = document.createElement('style');
      st.id = 'axSpinStyle';
      st.textContent = '@keyframes axSpin { to { transform: rotate(360deg); } }';
      document.head.appendChild(st);
    }
    if (document.getElementById('axEmotionBar')) return;
    const anchor = document.getElementById('createStyleBtn') || document.getElementById('tabNormal')?.parentElement;
    if (!anchor || !anchor.parentElement) return;

    const bar = document.createElement('div');
    bar.id = 'axEmotionBar';
    bar.style.cssText = 'margin:10px 0;padding:10px;border-radius:14px;background:rgba(255,255,255,0.04);border:1px solid rgba(168,85,247,0.28);';
    bar.innerHTML = `
      <div style="font-size:11.5px;font-weight:700;color:#d8b4fe;margin-bottom:7px;letter-spacing:0.3px;">VIDEO EMOTION (ANIMATED GIFs)</div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
        <button type="button" class="ax-emo-btn" data-mood="normal" onclick="selectAxEmotion('normal')" style="padding:9px 6px;border-radius:10px;border:1px solid;font-size:12.5px;font-weight:700;cursor:pointer;">Normal</button>
        <button type="button" class="ax-emo-btn" data-mood="happy" onclick="selectAxEmotion('happy')" style="padding:9px 6px;border-radius:10px;border:1px solid;font-size:12.5px;font-weight:700;cursor:pointer;">Happy</button>
        <button type="button" class="ax-emo-btn" data-mood="sad" onclick="selectAxEmotion('sad')" style="padding:9px 6px;border-radius:10px;border:1px solid;font-size:12.5px;font-weight:700;cursor:pointer;">Sad</button>
      </div>
    `;
    anchor.parentElement.insertBefore(bar, anchor);
    updateEmotionBarUI();
  }

  // --- 9. BULLETPROOF PLAY/PAUSE EMOJI -> VECTOR SVG ICON CONVERTER ---
  const PLAY_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="display:inline-block;vertical-align:middle;flex-shrink:0;"><path d="M8 5v14l11-7z"/></svg>';
  const PAUSE_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="display:inline-block;vertical-align:middle;flex-shrink:0;"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';

  function fixPlayPauseIcons() {
    document.querySelectorAll('button, [role="button"]').forEach(btn => {
      const raw = btn.textContent || '';
      if (!/[▶⏸⏯]/.test(raw)) return;
      const isPause = /[⏸]/.test(raw);
      const cleanLabel = raw.replace(/[▶⏸⏯️\uFE0F]/g, '').trim();
      if (cleanLabel) {
        btn.innerHTML = `<span style="display:inline-flex;align-items:center;justify-content:center;gap:6px;">${isPause ? PAUSE_SVG : PLAY_SVG}<span>${cleanLabel}</span></span>`;
      } else {
        btn.innerHTML = isPause ? PAUSE_SVG : PLAY_SVG;
      }
    });
  }

  function setupStyles() {
    try {
      injectKlipyKeyUI();
      const ambEl = document.getElementById('ambientStickersToggle');
      if (ambEl && !ambEl.dataset.axInit) { ambEl.checked = false; ambEl.dataset.axInit = '1'; }
      if (typeof state !== 'undefined' && !window.__AX_AMB_INIT) { state.ambientStickers = false; window.__AX_AMB_INIT = true; }

      if (typeof STYLES !== 'undefined' && Array.isArray(STYLES)) {
        const keepIds = ['editorial-mix', 'sticker-editorial-mix', 'paper-collage', 'sticker-paper-collage'];
        for (let i = STYLES.length - 1; i >= 0; i--) {
          if (!keepIds.includes(STYLES[i].id)) STYLES.splice(i, 1);
        }
        if (!STYLES.some(s => s.id === 'paper-collage')) {
          STYLES.push({ id: 'paper-collage', name: 'Paper Collage Pro', group: 'normal', mode: 'editorial', bg: '#F5F5F3', text: '#111111', palette: ['#C62828', '#1D4ED8'], font: 'Bebas Neue', anim: 'pop', liveBg: false, isPro: false, tag: 'Paper · Red/Blue · Emotions' });
        }
        if (!STYLES.some(s => s.id === 'sticker-paper-collage')) {
          STYLES.push({ id: 'sticker-paper-collage', name: 'Paper Collage Pro + GIFs', group: 'sticker', mode: 'editorial', bg: '#F5F5F3', text: '#111111', palette: ['#C62828', '#1D4ED8'], font: 'Bebas Neue', anim: 'pop', liveBg: false, isPro: true, tag: 'Paper · KLIPY/GIPHY GIFs' });
        }
        applyEmotionToStyles(window.__AX_EMOTION);
      }
      injectEmotionBar();
    } catch (e) {}
  }

  let cachedW = 0, cachedH = 0, cachedMood = '', cachedGrad = null;
  if (typeof renderFrame === 'function') {
    const _origRenderFrame = renderFrame;
    renderFrame = function(rawTime, isExporting) {
      let res;
      const isPaper = typeof state !== 'undefined' && (state.selectedStyleId === 'paper-collage' || state.selectedStyleId === 'sticker-paper-collage');
      const prevShadow = isPaper ? state.shadowEnabled : null;
      if (isPaper) state.shadowEnabled = false;
      try {
        res = _origRenderFrame.apply(this, arguments);
      } catch (err) {
        if (isPaper) state.shadowEnabled = prevShadow;
        return;
      }
      if (isPaper) state.shadowEnabled = prevShadow;

      try {
        const cvs = document.querySelector('canvas');
        if (cvs && cvs.width > 0 && cvs.height > 0) {
          const ctx = cvs.getContext('2d');
          const mood = window.__AX_EMOTION || 'normal';
          const tint = (EMOTION_THEMES[mood] || EMOTION_THEMES.normal).tint;
          if (cvs.width !== cachedW || cvs.height !== cachedH || cachedMood !== mood || !cachedGrad) {
            cachedW = cvs.width; cachedH = cvs.height; cachedMood = mood;
            cachedGrad = ctx.createRadialGradient(cachedW/2, cachedH/2, Math.min(cachedW, cachedH)*0.32, cachedW/2, cachedH/2, Math.max(cachedW, cachedH)*0.75);
            cachedGrad.addColorStop(0, 'rgba(0,0,0,0)');
            cachedGrad.addColorStop(1, tint);
          }
          ctx.fillStyle = cachedGrad;
          ctx.fillRect(0, 0, cachedW, cachedH);
        }
      } catch (e) {}
      return res;
    };
  }

  const obs = new MutationObserver(() => {
    fixPlayPauseIcons();
    injectEmotionBar();
    injectKlipyKeyUI();
  });

  function initAll() {
    setupStyles();
    fixPlayPauseIcons();
    if (document.body) obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll);
  else initAll();
  window.addEventListener('load', initAll);
})();
