(function(){
  const style = document.createElement('style');
  style.id = 'ax-obsidian-theme-v2';
  style.textContent = `
    :root {
      --bg: #09090B !important;
      --bg-obsidian: #09090B !important;
      --primary: #FAFAFA !important;
      --accent: #FAFAFA !important;
      --purple: #27272A !important;
    }

    html, body, #app, .app-shell, .screen, .home-screen, main {
      background: #09090B !important;
      background-image: radial-gradient(circle at 50% -10%, rgba(255, 255, 255, 0.04) 0%, rgba(9, 9, 11, 0) 55%) !important;
      color: #F4F4F5 !important;
    }

    /* Clean Obsidian Glass Cards & Menus */
    .card, .tool-card, .feature-card, .mode-card, .style-card, .glass-card, .modal-card, .sheet-card, .dropdown-menu, .menu-dropdown, [class*="menu"], [class*="dropdown"], [class*="modal"] > div {
      border-color: rgba(255, 255, 255, 0.10) !important;
    }

    /* Crisp White/Silver Primary Buttons */
    .cta-btn, .primary-btn {
      background: linear-gradient(135deg, #FAFAFA, #D4D4D8) !important;
      color: #09090B !important;
      border: none !important;
      box-shadow: 0 8px 24px rgba(255, 255, 255, 0.12) !important;
    }

    /* Clean Monochrome NEW badges */
    .badge, [class*="badge"], [class*="pill"] {
      box-shadow: none !important;
    }
  `;
  document.head.appendChild(style);

  // Color palette for each tool card icon
  const TOOL_COLORS = [
    { key: 'typography', bg: 'rgba(34, 211, 238, 0.14)', border: 'rgba(34, 211, 238, 0.35)', text: '#22D3EE', glow: '0 0 18px rgba(34, 211, 238, 0.18)' },
    { key: 'auto captions', bg: 'rgba(56, 189, 248, 0.14)', border: 'rgba(56, 189, 248, 0.35)', text: '#38BDF8', glow: '0 0 18px rgba(56, 189, 248, 0.18)' },
    { key: 'script to video', bg: 'rgba(251, 191, 36, 0.14)', border: 'rgba(251, 191, 36, 0.35)', text: '#FBBF24', glow: '0 0 18px rgba(251, 191, 36, 0.18)' },
    { key: 'text to voice', bg: 'rgba(251, 113, 133, 0.14)', border: 'rgba(251, 113, 133, 0.35)', text: '#FB7185', glow: '0 0 18px rgba(251, 113, 133, 0.18)' },
    { key: 'viral effects', bg: 'rgba(249, 115, 22, 0.14)', border: 'rgba(249, 115, 22, 0.38)', text: '#FB923C', glow: '0 0 18px rgba(249, 115, 22, 0.20)' },
    { key: 'audio editor', bg: 'rgba(52, 211, 153, 0.14)', border: 'rgba(52, 211, 153, 0.35)', text: '#34D399', glow: '0 0 18px rgba(52, 211, 153, 0.18)' }
  ];

  // Detect if an rgb/rgba string or gradient is purple/violet
  function isPurpleColor(str) {
    if (!str || str === 'none' || str === 'transparent') return false;
    const matches = str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g);
    if (!matches) return false;
    return matches.some(m => {
      const nums = m.match(/\d+/g).map(Number);
      const [r, g, b] = nums;
      // Purple/Violet has noticeably higher Blue & Red than Green
      return (b > g + 22 && r > g + 8 && b > 55) || (b > 140 && r > 90 && g < 130);
    });
  }

  function applyGlobalObsidianUI() {
    // 1. Color-code Home Tool Cards
    const allCards = document.querySelectorAll('div, button, a, section');
    allCards.forEach(card => {
      const txt = (card.textContent || '').trim().toLowerCase();
      if (!txt || txt.length > 180) return;

      const matched = TOOL_COLORS.find(c => txt.includes(c.key));
      if (matched && card.children.length >= 2 && card.children.length <= 6) {
        // Find the square icon box inside this card
        const svgs = card.querySelectorAll('svg');
        if (svgs.length > 0) {
          let box = svgs[0].parentElement;
          if (box && box !== card) {
            box.style.setProperty('background', matched.bg, 'important');
            box.style.setProperty('background-image', 'none', 'important');
            box.style.setProperty('border', '1px solid ' + matched.border, 'important');
            box.style.setProperty('color', matched.text, 'important');
            box.style.setProperty('box-shadow', matched.glow, 'important');
            box.dataset.axIconStyled = '1';
            svgs[0].style.setProperty('color', matched.text, 'important');
            svgs[0].style.setProperty('stroke', matched.text, 'important');
          }
        }
      }
    });

    // 2. Neutralize ALL remaining purple backgrounds, buttons, dropzones & menus across every screen
    const els = document.querySelectorAll('div, button, a, section, ul, li, span, label');
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (el.dataset.axIconStyled === '1') continue;
      const cs = window.getComputedStyle(el);
      const bgCol = cs.backgroundColor;
      const bgImg = cs.backgroundImage;
      const borderCol = cs.borderColor;
      const boxSh = cs.boxShadow;

      const hasPurpleBg = isPurpleColor(bgCol) || isPurpleColor(bgImg);
      const hasPurpleBorder = isPurpleColor(borderCol);
      const hasPurpleShadow = isPurpleColor(boxSh);

      if (!hasPurpleBg && !hasPurpleBorder && !hasPurpleShadow) continue;

      const tag = el.tagName.toLowerCase();
      const txt = (el.textContent || '').trim().toLowerCase();

      // Primary action buttons & active toggle pills -> Crisp White/Silver Pro Style
      if (tag === 'button' || el.classList.contains('active') || txt.includes('download fast voice') || txt.includes('on my phone')) {
        if (hasPurpleBg) {
          el.style.setProperty('background', 'linear-gradient(135deg, #F4F4F5, #D4D4D8)', 'important');
          el.style.setProperty('color', '#09090B', 'important');
          el.style.setProperty('border', '1px solid rgba(255,255,255,0.25)', 'important');
          el.style.setProperty('box-shadow', '0 6px 20px rgba(255,255,255,0.10)', 'important');
          // Ensure child text inside button is dark & readable
          el.querySelectorAll('div, span, p').forEach(ch => {
            ch.style.setProperty('color', '#09090B', 'important');
          });
        }
      } else if (txt === 'new') {
        // NEW badge -> Clean subtle white glass pill
        el.style.setProperty('background', 'rgba(255, 255, 255, 0.12)', 'important');
        el.style.setProperty('color', '#F4F4F5', 'important');
        el.style.setProperty('border', '1px solid rgba(255, 255, 255, 0.18)', 'important');
        el.style.setProperty('box-shadow', 'none', 'important');
      } else {
        // Dropzones, 3-dot dropdown menus, panels -> Deep Obsidian Glass
        if (hasPurpleBg) {
          el.style.setProperty('background', 'linear-gradient(145deg, rgba(24, 24, 27, 0.96), rgba(9, 9, 11, 0.98))', 'important');
        }
        if (hasPurpleBorder) {
          el.style.setProperty('border-color', 'rgba(255, 255, 255, 0.14)', 'important');
        }
        if (hasPurpleShadow) {
          el.style.setProperty('box-shadow', '0 12px 32px rgba(0, 0, 0, 0.65)', 'important');
        }
      }
    }
  }

  let rafId = null;
  function scheduleApply() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      applyGlobalObsidianUI();
    });
  }

  const obs = new MutationObserver(scheduleApply);
  function init() {
    applyGlobalObsidianUI();
    if (document.body) obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', applyGlobalObsidianUI);
})();
