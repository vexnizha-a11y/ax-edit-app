(function(){
  // 1. Strict Hindi/Marathi Devanagari (no Hinglish)
  const origFetch = window.fetch;
  window.fetch = async function(url, opts) {
    try {
      if (opts && typeof opts.body === "string") {
        const sel = document.querySelector("select[id*=lang i], select[name*=lang i], .lang-btn.active, [data-lang].active");
        const langVal = (sel ? (sel.value || sel.dataset?.lang || sel.textContent) : "").toLowerCase();
        if (langVal.includes("hindi") || langVal === "hi") {
          opts.body = opts.body.replace(/(Hinglish|Roman Hindi)/gi, "pure Devanagari Hindi");
          if (!opts.body.includes("DEVANAGARI_STRICT")) {
            opts.body = opts.body.replace(/"content"\s*:\s*"/, '"content":"[DEVANAGARI_STRICT] Output strictly in pure Hindi Devanagari script (हिंदी), NEVER Hinglish or English letters. ');
            opts.body = opts.body.replace(/"text"\s*:\s*"/, '"text":"[DEVANAGARI_STRICT] Output strictly in pure Hindi Devanagari script (हिंदी), NEVER Hinglish or English letters. ');
          }
        } else if (langVal.includes("marathi") || langVal === "mr") {
          if (!opts.body.includes("DEVANAGARI_STRICT")) {
            opts.body = opts.body.replace(/"content"\s*:\s*"/, '"content":"[DEVANAGARI_STRICT] Output strictly in pure Marathi Devanagari script (मराठी), NEVER English letters. ');
            opts.body = opts.body.replace(/"text"\s*:\s*"/, '"text":"[DEVANAGARI_STRICT] Output strictly in pure Marathi Devanagari script (मराठी), NEVER English letters. ');
          }
        }
      }
    } catch(e) {}
    return origFetch.apply(this, arguments);
  };

  // 2. Remove duplicate mode buttons/options
  window.addEventListener("DOMContentLoaded", () => {
    const seen = new Set();
    document.querySelectorAll("button, .mode-btn, .chip, option").forEach(el => {
      const txt = (el.textContent || "").trim().toLowerCase();
      if ((txt.includes("sticker") || txt.includes("viral meme")) && el.parentElement) {
        const key = el.parentElement.tagName + ":" + el.parentElement.className + ":" + txt;
        if (seen.has(key)) el.remove();
        else seen.add(key);
      }
    });
  });

  // 3. High-quality PNG sticker rendering
  const origDrawImage = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function(...args) {
    this.imageSmoothingEnabled = true;
    this.imageSmoothingQuality = "high";
    return origDrawImage.apply(this, args);
  };

  // 4. Android APK Gallery Export Fix (Native Share / Save)
  const origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function() {
    if (this.download && this.href && this.href.startsWith("blob:") && /\.(mp4|webm|mov)$/i.test(this.download)) {
      const fileName = this.download.replace(/\.webm$/i, ".mp4");
      fetch(this.href).then(r => r.blob()).then(async blob => {
        const file = new File([blob], fileName, { type: blob.type || "video/mp4" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: "Save AX EDIT Video" });
            return;
          } catch(e) {}
        }
        origClick.call(this);
      }).catch(() => origClick.call(this));
      return;
    }
    return origClick.apply(this, arguments);
  };
})();
