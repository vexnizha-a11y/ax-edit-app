(function(){
  // 1. Inject Obsidian Deep Black + Premium Glass CSS
  const style = document.createElement('style');
  style.id = 'ax-obsidian-theme';
  style.textContent = `
    :root {
      --bg-obsidian: #09090B;
      --surface-glass: rgba(255, 255, 255, 0.035);
      --border-subtle: rgba(255, 255, 255, 0.09);
      --border-hover: rgba(255, 255, 255, 0.18);
    }

    html, body, #app, .app-shell, .screen, .home-screen, main {
      background: #09090B !important;
      background-image: radial-gradient(circle at 50% -10%, rgba(255, 255, 255, 0.045) 0%, rgba(9, 9, 11, 0) 55%) !important;
      color: #F4F4F5 !important;
    }

    /* Neutralize generic purple glass cards, keep diagonal sheen */
    .card, .tool-card, .feature-card, .mode-card, .style-card, .glass-card, .modal-card, .sheet-card {
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.055) 0%, rgba(255, 255, 255, 0.015) 55%, rgba(255, 255, 255, 0.03) 100%) !important;
      border: 1px solid rgba(255, 255, 255, 0.09) !important;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.07) !important;
    }

    .card:active, .tool-card:active, .feature-card:active {
      border-color: rgba(255, 255, 255, 0.22) !important;
      transform: scale(0.985);
    }

    /* Clean monochrome primary buttons / tabs */
    .cta-btn, .primary-btn {
      background: linear-gradient(135deg, #FAFAFA, #D4D4D8) !important;
      color: #09090B !important;
      border: none !important;
      box-shadow: 0 8px 24px rgba(255, 255, 255, 0.12) !important;
    }

    /* Tool Icon Accent Classes */
    .ax-accent-cyan {
      background: rgba(34, 211, 238, 0.12) !important;
      border: 1px solid rgba(34, 211, 238, 0.30) !important;
      color: #22D3EE !important;
      box-shadow: 0 0 18px rgba(34, 211, 238, 0.16) !important;
    }
    .ax-accent-cyan svg { stroke: #22D3EE !important; color: #22D3EE !important; }

    .ax-accent-emerald {
      background: rgba(52, 211, 153, 0.12) !important;
      border: 1px solid rgba(52, 211, 153, 0.30) !important;
      color: #34D399 !important;
      box-shadow: 0 0 18px rgba(52, 211, 153, 0.16) !important;
    }
    .ax-accent-emerald svg { stroke: #34D399 !important; color: #34D399 !important; }

    .ax-accent-orange {
      background: rgba(249, 115, 22, 0.12) !important;
      border: 1px solid rgba(249, 115, 22, 0.32) !important;
      color: #FB923C !important;
      box-shadow: 0 0 18px rgba(249, 115, 22, 0.18) !important;
    }
    .ax-accent-orange svg { stroke: #FB923C !important; color: #FB923C !important; }
  `;
  document.head.appendChild(style);

  // 2. Auto-detect Typography, Audio & Viral Effects cards and color-code their icons
  function applyIconAccents() {
    const cards = document.querySelectorAll('div, button, a, section');
    cards.forEach(card => {
      if (card.dataset.axThemed) return;
      const txt = (card.textContent || '').toLowerCase();
      if (txt.length > 220) return;

      let accentClass = '';
      if (txt.includes('typography')) accentClass = 'ax-accent-cyan';
      else if (txt.includes('audio')) accentClass = 'ax-accent-emerald';
      else if (txt.includes('viral')) accentClass = 'ax-accent-orange';
      if (!accentClass) return;

      // Find the icon container inside this card
      const iconBox = card.querySelector('.icon, .tool-icon, .card-icon, .feature-icon, [class*="icon"], svg');
      if (iconBox) {
        const target = iconBox.tagName.toLowerCase() === 'svg' && iconBox.parentElement && iconBox.parentElement !== card
          ? iconBox.parentElement
          : iconBox;
        target.classList.add(accentClass);
        card.dataset.axThemed = '1';
      }
    });
  }

  const obs = new MutationObserver(applyIconAccents);
  function init() {
    applyIconAccents();
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', applyIconAccents);
})();
