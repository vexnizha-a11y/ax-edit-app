(function(){
  const origFetch = window.fetch;

  function fetchWithTimeout(url, opts, ms = 25000) {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), ms);
    const merged = Object.assign({}, opts || {}, { signal: ctrl.signal });
    return origFetch.call(window, url, merged).finally(() => clearTimeout(id));
  }

  // --- 1. AI Language & Hinglish Spelling Fix (Hindi / Marathi / Hinglish) ---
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
            if (transRes.ok) return transRes;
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
        if (!res.ok || !authHeader || !['hinglish', 'hindi', 'marathi'].includes(langVal)) {
          return res;
        }

        try {
          const clone = res.clone();
          const data = await clone.json();
          if (data && data.text) {
            const polished = await polishWithGroq(data.text, langVal, authHeader);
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

  // --- 2. Clean White SVG Play/Pause Icon (Removes Yellow ⏸️ Emoji) ---
  const PLAY_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="#ffffff" style="display:block;margin:auto;padding-left:2px;"><path d="M8 5v14l11-7z"/></svg>';
  const PAUSE_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="#ffffff" style="display:block;margin:auto;"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';

  function fixPlayPauseIcons() {
    document.querySelectorAll('button').forEach(btn => {
      const t = (btn.textContent || '').trim();
      if (t === '⏸️' || t === '⏸') btn.innerHTML = PAUSE_SVG;
      else if (t === '▶️' || t === '▶') btn.innerHTML = PLAY_SVG;
    });
  }

  // --- 3. Safe Styles & Sharp Paper Collage Rendering (No Blurry Glow) ---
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
          tag: 'Paper · Red/Blue · Stickers'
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
      if (isPaper) state.shadowEnabled = false; // Crisp print ink look, no blurry glow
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
