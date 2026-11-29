(function(){
  const origFetch = window.fetch;
  window.fetch = async function(url, opts) {
    try {
      const langEl = document.getElementById('languageSelect');
      const langVal = langEl ? langEl.value : 'hinglish';
      const urlStr = typeof url === 'string' ? url : (url && url.url ? url.url : '');

      // 1. Groq Whisper Fix (Hindi / Marathi / English)
      if (urlStr.includes('api.groq.com/openai/v1/audio/transcriptions') && opts && opts.body instanceof FormData) {
        if (langVal === 'hindi') {
          opts.body.set('language', 'hi');
          opts.body.set('prompt', 'हे गाइस, नमस्ते दोस्तों। आज हम इस वीडियो के बारे में बात करेंगे। सभी शब्द शुद्ध हिंदी देवनागरी लिपि में लिखें।');
        } else if (langVal === 'marathi') {
          opts.body.set('language', 'mr');
          opts.body.set('prompt', 'नमस्कार मित्रांनो, आज आपण या व्हिडिओबद्दल बोलणार आहोत. सर्व शब्द शुद्ध मराठी देवनागरी लिपीत लिहा.');
        } else if (langVal === 'english') {
          url = urlStr.replace('/audio/transcriptions', '/audio/translations');
          opts.body.delete('language');
          opts.body.set('prompt', 'Translate all spoken audio cleanly into natural English.');
        } else if (langVal === 'hinglish') {
          opts.body.set('language', 'hi');
          opts.body.set('prompt', 'Hey guys, kya tum bhi apni video ko professional look dena chahte ho?');
        }
      }

      // 2. Gemini Director & Polish Fix
      if (urlStr.includes('generativelanguage.googleapis.com') && opts && typeof opts.body === 'string') {
        let rule = '';
        if (langVal === 'hindi') {
          rule = 'STRICT LANGUAGE RULE: Convert and write EVERY spoken word (including English words like Hey guys -> हे गाइस) strictly in pure Hindi Devanagari script (हिन्दी). NEVER output Roman/Hinglish letters. ';
        } else if (langVal === 'marathi') {
          rule = 'STRICT LANGUAGE RULE: Convert and translate EVERY spoken word strictly into pure Marathi Devanagari script (मराठी). NEVER output Roman/English letters. ';
        } else if (langVal === 'english') {
          rule = 'STRICT LANGUAGE RULE: Translate and write EVERY spoken word strictly into clean, natural English. NEVER output Hindi or Marathi. ';
        }
        if (rule && !opts.body.includes('STRICT LANGUAGE RULE')) {
          opts.body = opts.body.replace(/"text"\s*:\s*"/, '"text":"' + rule);
        }
      }
    } catch (e) {}
    return origFetch.call(this, url, opts);
  };
})();
