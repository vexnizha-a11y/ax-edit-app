(function(){
  const origFetch = window.fetch;
  window.__AX_AI_STICKERS = [];

  function fetchWithTimeout(url, opts, ms = 25000) {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), ms);
    const merged = Object.assign({}, opts || {}, { signal: ctrl.signal });
    return origFetch.call(window, url, merged).finally(() => clearTimeout(id));
  }

  // --- AI EMOTION & CONTEXT STICKER DIRECTOR ---
  async function analyzeScriptEmotions(scriptText, authHeader) {
    if (!scriptText || !authHeader) return;
    try {
      const prompt = `You are a viral video editor. Read this video script, understand its emotions, tone, and topics, and generate 8 diverse GIPHY transparent sticker search queries matched to key phrases/words in the script.
STRICT RULES:
- Match the exact emotion (e.g. motivation, shock, funny, sad, hustle, creativity, love, money, success, mind blown, celebration).
- NEVER use repetitive "cat" or "spider" stickers unless the script literally talks about cats or spiders.
- Keep queries short (2-3 English words max, e.g. "mind blown", "fire spark", "excited jump", "thinking bulb", "trophy win").
- Return ONLY a valid JSON array like: [{"keywords":["word1","word2"],"query":"mind blown","pos":"bottom-right"}]
Valid pos values: "top-right", "bottom-right", "bottom-left", "bottom".

Script:
${scriptText}`;

      const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': authHeader
        },
        body: JSON.stringify({
          model: 'llama-3.1-8b-instant',
          temperature: 0.6,
          messages: [{ role: 'user', content: prompt }]
        })
      }, 12000);
      if (!res.ok) return;
      const data = await res.json();
      const raw = data.choices?.[0]?.message?.content || '';
      const match = raw.match(/\[[\s\S]*\]/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (Array.isArray(parsed) && parsed.length > 0) {
          window.__AX_AI_STICKERS = parsed.filter(x => x && x.query);
        }
      }
    } catch (e) {}
  }

  // --- 1. AI Language & Hinglish Spelling Fix ---
  async function polishWithGroq(text, mode, authHeader) {
    try {
      let prompt = '';
      if (mode === 'hinglish') {
        prompt = `Fix all spelling and transcription errors in this Hinglish text. Keep Hindi words in natural Roman Hinglish (e.g. "swagat", "mein", "pasand", "judein") and spell ALL English words accurately (e.g. "cinematic", "visuals", "next level", "typography", "creativity", "editing", "Instagram"). Remove any weird punctuation like semicolons (;) inside words. Return ONLY the corrected text, nothing else:\n\n${text}`;
      } else {
        const targetName = mode === 'marathi' ? 'Marathi (मराठी)' : 'Hindi (हिन्दी)';
        prompt = `Translate/convert the following text into pure natural ${targetName} Devanagari script. Return ONLY the translated text, nothing else:\n\n${text}`;
      }
      const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': authHeader
        },
        body: JSON.stringify({
          model: 'llama-3.1-8b-instant',
          temperature: 0.1,
          messages: [{ role: 'user', content: prompt }]
        })
      }, 15000);
      if (!res.ok) return null;
      const data = await res.json();
      return data.choices?.[0]?.message?.content?.trim() || null;
    } catch (e) {
      return null;
    }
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
                if (c?.text && authHeader) await analyzeScriptEmotions(c.text, authHeader);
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
        } else if (langVal === 'hinglish') {
          opts.body.set('language', 'hi');
          opts.body.set('prompt', 'Swagat hai dosto! Yahan aapko milenge cinematic visuals, next level typography, creativity aur Instagram editing.');
        }

        const res = await fetchWithTimeout(urlStr, opts, 25000);
        if (!res.ok || !authHeader) return res;

        try {
          const clone = res.clone();
          const data = await clone.json();
          if (data && data.text) {
            // Run language polish + AI emotion sticker analysis in parallel
            const [polished] = await Promise.all([
              ['hinglish', 'hindi', 'marathi'].includes(langVal)
                ? polishWithGroq(data.text, langVal, authHeader)
                : Promise.resolve(null),
              analyzeScriptEmotions(data.text, authHeader)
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
              return new Response(JSON.stringify(data), {
                status: 200,
                headers: { 'Content-Type': 'application/json' }
              });
            }
          }
        } catch (e) {}
        return res;
      }

      if (urlStr.includes('generativelanguage.googleapis.com') && opts && typeof opts.body === 'string') {
        let rule = '';
        if (langVal === 'hindi') {
          rule = 'STRICT LANGUAGE RULE: Convert and write EVERY spoken word strictly in pure Hindi Devanagari script (हिन्दी). NEVER output Roman/Hinglish letters. ';
        } else if (langVal === 'marathi') {
          rule = 'STRICT LANGUAGE RULE: Translate and write EVERY spoken word strictly in pure Marathi Devanagari script (मराठी). NEVER output Hindi or English letters. ';
        } else if (langVal === 'english') {
          rule = 'STRICT LANGUAGE RULE: Translate and write EVERY spoken word strictly in clean natural English. ';
        } else if (langVal === 'hinglish') {
          rule = 'STRICT LANGUAGE RULE: Write natural Roman Hinglish with accurate English spelling (cinematic, visuals, typography, creativity, Instagram). Never put semicolons inside words. ';
        }
        if (rule && !opts.body.includes('STRICT LANGUAGE RULE')) {
          opts.body = opts.body.replace(/"text"\s*:\s*"/, '"text":"' + rule);
        }
        return fetchWithTimeout(url, opts, 25000);
      }
    } catch (e) {}
    return origFetch.call(this, url, opts);
  };

  // --- 2. REAL ANIMATED GIF/WEBP DECODER FIX (Fixes Frozen Legs / Static Frames) ---
  async function decodeUrlToFrames(targetUrl) {
    const resp = await origFetch(targetUrl, { mode: 'cors' });
    if (!resp.ok) return null;
    const buf = await resp.arrayBuffer();
    const ctHeader = (resp.headers.get('content-type') || '').split(';')[0].trim();
    const ct = ctHeader || (targetUrl.includes('.gif') ? 'image/gif' : 'image/webp');
    if (!('ImageDecoder' in window)) return null;
    const supported = await ImageDecoder.isTypeSupported(ct).catch(() => false);
    if (!supported) return null;

    const decoder = new ImageDecoder({ data: buf, type: ct });
    await decoder.tracks.ready;
    const total = decoder.tracks.selectedTrack.frameCount || 1;
    if (total <= 1) {
      decoder.close();
      return null;
    }

    const maxFrames = 32;
    const step = total > maxFrames ? Math.ceil(total / maxFrames) : 1;
    const frames = [];
    let totalDurUs = 0;

    for (let i = 0; i < total && frames.length < maxFrames; i += step) {
      const res = await decoder.decode({ frameIndex: i });
      totalDurUs += (res.image.duration || 80000);
      const bmp = await createImageBitmap(res.image);
      res.image.close();
      frames.push(bmp);
    }
    decoder.close();

    const avgDurSec = (totalDurUs / Math.max(1, frames.length)) / 1000000;
    const fps = Math.max(6, Math.min(24, Math.round(1 / Math.max(0.04, avgDurSec))));
    return { type: 'animated', frames, fps };
  }

  window.loadAnimatedStickerAsset = async function(url) {
    if (!url) return null;
    if (typeof stickerAssetCache !== 'undefined' && stickerAssetCache.has(url)) {
      return stickerAssetCache.get(url);
    }

    // Try decoding primary URL (ArrayBuffer fixes WebView stream bug)
    if (url.includes('.gif') || url.includes('.webp')) {
      try {
        const asset = await decodeUrlToFrames(url);
        if (asset) {
          if (typeof stickerAssetCache !== 'undefined') stickerAssetCache.set(url, asset);
          return asset;
        }
      } catch (e) {}

      // Fallback: if WebP failed decoding on WebView, try GIPHY's .gif version
      if (url.includes('.webp')) {
        try {
          const gifUrl = url.replace(/\.webp(\?.*)?$/i, '.gif$1');
          const asset = await decodeUrlToFrames(gifUrl);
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
    } catch (e) {
      return null;
    }
  };

  // --- 3. FRESH VARIED GIPHY SEARCH (Prefer GIF for 100% WebView Animation) ---
  window.searchGiphyStickers = async function(query, giphyKey) {
    if (!giphyKey || !query) return [];
    const key = query.toLowerCase().trim();
    try {
      const res = await fetchWithTimeout(
        `https://api.giphy.com/v1/stickers/search?api_key=${encodeURIComponent(giphyKey)}&q=${encodeURIComponent(key)}&limit=12&rating=g`,
        {},
        10000
      );
      if (!res.ok) return [];
      const data = await res.json();
      const urls = (data.data || []).map(item =>
        item?.images?.fixed_width_small?.url ||
        item?.images?.fixed_width?.url ||
        item?.images?.fixed_width_small?.webp
      ).filter(Boolean);
      // Shuffle so every video gets fresh stickers instead of always #1
      for (let i = urls.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [urls[i], urls[j]] = [urls[j], urls[i]];
      }
      if (typeof giphyQueryCache !== 'undefined') giphyQueryCache.set(key, urls);
      return urls;
    } catch (e) {
      return [];
    }
  };

  // --- 4. EMOTION-DRIVEN SCENE STICKER DIRECTOR (No Hardcoded Cat/Spider Spam) ---
  const EMOTION_FALLBACKS = [
    { match: ['wow', 'shock', 'amazing', 'crazy', 'mind', 'next level', 'kamaal', 'gazab'], query: 'mind blown sparkle', pos: 'top-right' },
    { match: ['love', 'dil', 'pyaar', 'heart', 'favorite', 'pasand'], query: 'glowing heart beat', pos: 'bottom-right' },
    { match: ['happy', 'khush', 'smile', 'celebrate', 'win', 'jeet', 'success', 'swagat'], query: 'happy celebration confetti', pos: 'bottom-right' },
    { match: ['sad', 'dukh', 'cry', 'alone', 'dard', 'fail', 'haar'], query: 'sad rain cloud', pos: 'bottom-left' },
    { match: ['angry', 'gussa', 'stop', 'mat', 'galat', 'mistake', 'error'], query: 'red warning cross', pos: 'top-right' },
    { match: ['idea', 'soch', 'think', 'secret', 'tip', 'trick', 'hack'], query: 'glowing lightbulb idea', pos: 'top-right' },
    { match: ['money', 'paisa', 'earn', 'free', 'income', 'rich', 'profit'], query: 'flying cash money', pos: 'top-right' },
    { match: ['fire', 'viral', 'trending', 'hot', 'energy', 'power', 'boost'], query: 'fire flame motion', pos: 'top-right' },
    { match: ['edit', 'video', 'cinematic', 'visual', 'creative', 'design', 'typography'], query: 'magic sparkle stars', pos: 'bottom-right' },
    { match: ['follow', 'subscribe', 'share', 'like', 'comment', 'judein', 'link'], query: 'subscribe bell click', pos: 'bottom' },
    { match: ['fast', 'jaldi', 'time', 'wait', 'ruko', 'abhi'], query: 'stopwatch fast', pos: 'top-right' },
    { match: ['grow', 'level', 'pro', 'best', 'top', 'future', 'safar', 'shuru'], query: 'rocket launch upward', pos: 'bottom-right' }
  ];

  window.inferSceneStickerCue = function(sceneText, sceneIdx) {
    const t = (sceneText || '').toLowerCase();
    // Exact brand logos only when explicitly spoken
    if (t.includes('instagram') || t.includes('insta') || t.includes('reel')) return { type: 'logo', query: 'instagram', pos: 'under-word' };
    if (t.includes('youtube')) return { type: 'logo', query: 'youtube', pos: 'under-word' };
    if (t.includes('pinterest')) return { type: 'logo', query: 'pinterest', pos: 'under-word' };

    // 1st Priority: AI-analyzed emotion cues from THIS audio script
    if (Array.isArray(window.__AX_AI_STICKERS) && window.__AX_AI_STICKERS.length > 0) {
      for (const cue of window.__AX_AI_STICKERS) {
        if (Array.isArray(cue.keywords) && cue.keywords.some(k => k && t.includes(k.toLowerCase()))) {
          return { type: 'meme', query: cue.query, pos: cue.pos || 'bottom-right' };
        }
      }
      // Distribute remaining AI emotion stickers nicely across key scenes (every 2nd scene)
      if (sceneIdx % 2 === 1) {
        const pick = window.__AX_AI_STICKERS[sceneIdx % window.__AX_AI_STICKERS.length];
        if (pick && pick.query) return { type: 'meme', query: pick.query, pos: pick.pos || 'bottom-right' };
      }
    }

    // 2nd Priority: Diverse emotion keyword matching (zero cat/spider spam)
    for (const item of EMOTION_FALLBACKS) {
      if (item.match.some(k => t.includes(k))) {
        return { type: 'meme', query: item.query, pos: item.pos };
      }
    }
    return null;
  };

  // --- 5. Clean White SVG Play/Pause Icon ---
  const PLAY_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="#ffffff" style="display:block;margin:auto;padding-left:2px;"><path d="M8 5v14l11-7z"/></svg>';
  const PAUSE_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="#ffffff" style="display:block;margin:auto;"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';

  function fixPlayPauseIcons() {
    document.querySelectorAll('button').forEach(btn => {
      const t = (btn.textContent || '').trim();
      if (t === '⏸️' || t === '⏸') btn.innerHTML = PAUSE_SVG;
      else if (t === '▶️' || t === '▶') btn.innerHTML = PLAY_SVG;
    });
  }

  // --- 6. Safe Styles & Sharp Paper Collage Rendering ---
  window.AX_ADD_STYLE = function(cfg) {
    if (typeof STYLES === 'undefined' || !Array.isArray(STYLES)) return;
    if (STYLES.some(s => s.id === cfg.id)) return;
    STYLES.push(Object.assign({
      mode: 'editorial',
      bg: '#F5F5F3',
      text: '#111111',
      palette: ['#C62828', '#1D4ED8'],
      font: 'Montserrat',
      anim: 'pop',
      liveBg: false,
      isPro: false,
      tag: 'Custom Style'
    }, cfg));
  };

  function setupStyles() {
    try {
      // Turn off static ambient cat & spider by default
      const ambEl = document.getElementById('ambientStickersToggle');
      if (ambEl && !ambEl.dataset.axInit) {
        ambEl.checked = false;
        ambEl.dataset.axInit = '1';
      }
      if (typeof state !== 'undefined' && !window.__AX_AMB_INIT) {
        state.ambientStickers = false;
        window.__AX_AMB_INIT = true;
      }

      if (typeof STYLES !== 'undefined' && Array.isArray(STYLES)) {
        const keepIds = ['editorial-mix', 'sticker-editorial-mix', 'paper-collage', 'sticker-paper-collage'];
        for (let i = STYLES.length - 1; i >= 0; i--) {
          if (!keepIds.includes(STYLES[i].id)) STYLES.splice(i, 1);
        }
        window.AX_ADD_STYLE({
          id: 'paper-collage',
          name: 'Paper Collage Pro',
          group: 'normal',
          bg: '#F5F5F3',
          text: '#111111',
          palette: ['#C62828', '#1D4ED8'],
          font: 'Bebas Neue',
          anim: 'pop',
          isPro: false,
          tag: 'Paper · Red/Blue Hero · Pop'
        });
        window.AX_ADD_STYLE({
          id: 'sticker-paper-collage',
          name: 'Paper Collage Pro + Stickers',
          group: 'sticker',
          bg: '#F5F5F3',
          text: '#111111',
          palette: ['#C62828', '#1D4ED8'],
          font: 'Bebas Neue',
          anim: 'pop',
          isPro: true,
          tag: 'Paper · Red/Blue · AI Stickers'
        });
        if (typeof renderStyleGrid === 'function') renderStyleGrid();
        else if (typeof switchStyleGroup === 'function') switchStyleGroup('normal');
      }
    } catch (e) {}
  }

  let cachedW = 0, cachedH = 0, cachedGrad = null;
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
      if (isPaper) {
        state.shadowEnabled = prevShadow;
        try {
          const cvs = document.querySelector('canvas');
          if (cvs && cvs.width > 0 && cvs.height > 0) {
            const ctx = cvs.getContext('2d');
            if (cvs.width !== cachedW || cvs.height !== cachedH || !cachedGrad) {
              cachedW = cvs.width;
              cachedH = cvs.height;
              cachedGrad = ctx.createRadialGradient(
                cachedW / 2, cachedH / 2, Math.min(cachedW, cachedH) * 0.35,
                cachedW / 2, cachedH / 2, Math.max(cachedW, cachedH) * 0.75
              );
              cachedGrad.addColorStop(0, 'rgba(0,0,0,0)');
              cachedGrad.addColorStop(1, 'rgba(0,0,0,0.07)');
            }
            ctx.fillStyle = cachedGrad;
            ctx.fillRect(0, 0, cachedW, cachedH);
          }
        } catch (e) {}
      }
      return res;
    };
  }

  const iconObs = new MutationObserver(fixPlayPauseIcons);
  function initAll() {
    setupStyles();
    fixPlayPauseIcons();
    if (document.body) iconObs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll);
  else initAll();
  window.addEventListener('load', initAll);
})();
