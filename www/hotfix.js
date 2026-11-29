(function(){
  const origFetch = window.fetch;

  // --- TASK 1: Hindi / Marathi / English Captions ---
  async function translateWithGroq(text, targetLang, authHeader) {
    try {
      const res = await origFetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': authHeader
        },
        body: JSON.stringify({
          model: 'llama-3.1-8b-instant',
          temperature: 0.1,
          messages: [{
            role: 'user',
            content: `Translate the following text into pure natural ${targetLang} Devanagari script. Return ONLY the translated text, nothing else:\n\n${text}`
          }]
        })
      });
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
          const transRes = await origFetch.call(this, transUrl, opts);
          if (transRes.ok) return transRes;
          opts.body.set('model', origModel);
          opts.body.set('language', 'en');
          return origFetch.call(this, urlStr, opts);
        }

        if (langVal === 'hindi') {
          opts.body.set('language', 'hi');
          opts.body.set('prompt', 'नमस्ते दोस्तों, आज हम इस वीडियो के बारे में बात करेंगे।');
        } else if (langVal === 'marathi') {
          opts.body.set('language', 'mr');
          opts.body.set('prompt', 'नमस्कार मित्रांनो, आज आपण या व्हिडिओबद्दल बोलणार आहोत.');
        } else if (langVal === 'hinglish') {
          opts.body.set('language', 'hi');
          opts.body.set('prompt', 'Hey guys, kya tum bhi apni video ko professional look dena chahte ho?');
        }

        const res = await origFetch.call(this, urlStr, opts);
        if (!res.ok || !authHeader || (langVal !== 'marathi' && langVal !== 'hindi')) {
          return res;
        }

        try {
          const clone = res.clone();
          const data = await clone.json();
          const targetName = langVal === 'marathi' ? 'Marathi (मराठी)' : 'Hindi (हिन्दी)';
          if (data && data.text) {
            const translated = await translateWithGroq(data.text, targetName, authHeader);
            if (translated) {
              data.text = translated;
              if (Array.isArray(data.words) && data.words.length > 0) {
                const newWords = translated.split(/\s+/).filter(Boolean);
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
                data.segments[0].text = translated;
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
        }
        if (rule && !opts.body.includes('STRICT LANGUAGE RULE')) {
          opts.body = opts.body.replace(/"text"\s*:\s*"/, '"text":"' + rule);
        }
      }
    } catch (e) {}
    return origFetch.call(this, url, opts);
  };

  // --- TASK 2: Instant (0ms) zero-glitch removal of unwanted style cards ---
  const removeList = [
    'ax editorial dark',
    'cinematic mesh',
    'karaoke highlight',
    'bold lines',
    'luxe gold',
    'viral meme (pop)'
  ];

  function pruneStyleCards() {
    try {
      const all = document.querySelectorAll('div, button, li, option, span, p, h1, h2, h3, h4');
      for (let i = 0; i < all.length; i++) {
        const el = all[i];
        if (!el.isConnected) continue;
        const txt = (el.textContent || '').trim().toLowerCase();
        if (!txt || txt.includes('editorial mix')) continue;
        if (!removeList.some(name => txt.includes(name))) continue;

        let cur = el;
        while (cur && cur.parentElement && cur.parentElement !== document.body) {
          const pTxt = (cur.parentElement.textContent || '').toLowerCase();
          if (pTxt.includes('editorial mix')) {
            cur.style.display = 'none';
            cur.remove();
            break;
          }
          cur = cur.parentElement;
        }
      }
    } catch (e) {}
  }

  // Run synchronously (0ms delay) on every DOM mutation so browser never paints removed cards
  const obs = new MutationObserver(() => {
    pruneStyleCards();
  });

  if (document.body) {
    pruneStyleCards();
    obs.observe(document.body, { childList: true, subtree: true });
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      pruneStyleCards();
      obs.observe(document.body, { childList: true, subtree: true });
    });
  }
  window.addEventListener('load', pruneStyleCards);
})();
