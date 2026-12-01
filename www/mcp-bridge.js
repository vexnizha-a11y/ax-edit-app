(function(){
  const STORAGE_KEY = 'ax_mcp_config_v1';
  let pollTimer = null;

  function getCfg() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch (e) { return {}; }
  }
  function saveCfg(cfg) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  }

  // Create MCP Modal UI
  function openMcpModal() {
    let modal = document.getElementById('axMcpModal');
    if (modal) modal.remove();

    const cfg = getCfg();
    modal = document.createElement('div');
    modal.id = 'axMcpModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(5,4,12,0.82);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:sans-serif;';

    modal.innerHTML = `
      <div style="width:100%;max-width:400px;background:#131022;border:1px solid rgba(168,85,247,0.35);border-radius:18px;padding:18px;color:#fff;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div style="font-weight:700;font-size:16px;">MCP Server Connector</div>
          <button id="mcpCloseBtn" style="background:rgba(255,255,255,0.1);border:none;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;">✕</button>
        </div>
        <p style="font-size:12px;color:#b8b2d4;margin:0 0 12px;line-height:1.4;">
          Apne MCP Bridge ka HTTPS URL yahan paste karo taaki Claude AI direct AX EDIT me video trigger kar sake.
        </p>

        <label style="display:block;font-size:12px;color:#d8b4fe;margin-bottom:4px;">MCP Bridge URL (HTTPS)</label>
        <input id="mcpUrlInput" type="url" placeholder="https://your-mcp-bridge.trycloudflare.com" value="${cfg.url || ''}"
          style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.15);background:#0b0915;color:#fff;font-size:13px;margin-bottom:10px;" />

        <label style="display:block;font-size:12px;color:#d8b4fe;margin-bottom:4px;">Secret Token (Optional)</label>
        <input id="mcpTokenInput" type="text" placeholder="ax-secret-123" value="${cfg.token || ''}"
          style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.15);background:#0b0915;color:#fff;font-size:13px;margin-bottom:12px;" />

        <div style="display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.05);padding:10px 12px;border-radius:10px;margin-bottom:12px;">
          <span style="font-size:13px;">Live Sync (Auto-Listen)</span>
          <input id="mcpLiveToggle" type="checkbox" ${cfg.live ? 'checked' : ''} style="width:18px;height:18px;accent-color:#9333ea;" />
        </div>

        <div id="mcpStatus" style="font-size:12px;color:#a7f3d0;margin-bottom:12px;min-height:16px;"></div>

        <div style="display:flex;gap:8px;">
          <button id="mcpSaveBtn" style="flex:1;padding:10px;border-radius:10px;border:none;background:linear-gradient(135deg,#9333ea,#6366f1);color:#fff;font-weight:700;cursor:pointer;">Save & Test</button>
          <button id="mcpCopyBtn" style="flex:1;padding:10px;border-radius:10px;border:1px solid rgba(168,85,247,0.4);background:rgba(168,85,247,0.12);color:#e9d5ff;font-weight:600;cursor:pointer;">Copy Claude URL</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    document.getElementById('mcpCloseBtn').onclick = () => modal.remove();
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    document.getElementById('mcpSaveBtn').onclick = async () => {
      const url = document.getElementById('mcpUrlInput').value.trim().replace(/\/+$/, '');
      const token = document.getElementById('mcpTokenInput').value.trim();
      const live = document.getElementById('mcpLiveToggle').checked;
      saveCfg({ url, token, live });
      const st = document.getElementById('mcpStatus');

      if (!url) {
        st.style.color = '#fca5a5';
        st.textContent = 'Pehle valid HTTPS URL daalo.';
        stopPolling();
        return;
      }

      st.style.color = '#fde68a';
      st.textContent = 'Testing connection...';
      try {
        const res = await fetch(url + '/health', {
          headers: token ? { 'Authorization': 'Bearer ' + token } : {}
        });
        if (res.ok) {
          st.style.color = '#86efac';
          st.textContent = 'Connected! MCP Bridge ready hai.';
          if (live) startPolling();
          else stopPolling();
        } else {
          st.style.color = '#fca5a5';
          st.textContent = 'Server mila, par error aaya: ' + res.status;
        }
      } catch (err) {
        st.style.color = '#fca5a5';
        st.textContent = 'Connect nahi hua. Check karo MCP server chal raha hai ya nahi.';
      }
    };

    document.getElementById('mcpCopyBtn').onclick = () => {
      const url = document.getElementById('mcpUrlInput').value.trim().replace(/\/+$/, '');
      const st = document.getElementById('mcpStatus');
      if (!url) {
        st.style.color = '#fca5a5';
        st.textContent = 'Copy karne ke liye pehle URL daalo.';
        return;
      }
      const mcpEndpoint = url + '/mcp';
      navigator.clipboard?.writeText(mcpEndpoint);
      st.style.color = '#c4b5fd';
      st.textContent = 'Copied for Claude Connector: ' + mcpEndpoint;
    };
  }

  // Poll bridge for incoming Claude AI video jobs
  function stopPolling() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  function startPolling() {
    stopPolling();
    pollTimer = setInterval(async () => {
      const cfg = getCfg();
      if (!cfg.live || !cfg.url) return;
      try {
        const res = await fetch(cfg.url + '/jobs/next', {
          headers: cfg.token ? { 'Authorization': 'Bearer ' + cfg.token } : {}
        });
        if (!res.ok) return;
        const job = await res.json();
        if (job && job.action === 'generate_video') {
          if (job.language && document.getElementById('languageSelect')) {
            document.getElementById('languageSelect').value = job.language;
          }
          if (job.styleId && typeof state !== 'undefined') {
            state.selectedStyleId = job.styleId;
          }
          window.dispatchEvent(new CustomEvent('ax-mcp-job', { detail: job }));
          if (typeof startProcessing === 'function' && job.autoStart) {
            startProcessing();
          }
        }
      } catch (e) {}
    }, 4000);
  }

  // Inject "MCP Server" button inside the 3-dot menu / settings modal
  function injectMcpMenuButton() {
    if (document.getElementById('axMcpMenuBtn')) return;
    // Try finding existing settings/3-dot dropdown or modal container
    const candidates = Array.from(document.querySelectorAll('div, ul, nav')).filter(el => {
      const t = (el.textContent || '').toLowerCase();
      return (t.includes('groq') || t.includes('gemini') || t.includes('api key')) && el.children.length > 0 && el.children.length < 15;
    });

    const btn = document.createElement('button');
    btn.id = 'axMcpMenuBtn';
    btn.type = 'button';
    btn.textContent = 'MCP Server (Claude Connector)';
    btn.style.cssText = 'width:100%;margin-top:8px;padding:10px 12px;border-radius:10px;border:1px solid rgba(168,85,247,0.45);background:rgba(147,51,234,0.18);color:#f3e8ff;font-weight:600;font-size:13px;cursor:pointer;text-align:left;';
    btn.onclick = (e) => {
      e.stopPropagation();
      openMcpModal();
    };

    if (candidates.length > 0) {
      candidates[candidates.length - 1].appendChild(btn);
    }
  }

  const obs = new MutationObserver(() => injectMcpMenuButton());
  window.addEventListener('DOMContentLoaded', () => {
    injectMcpMenuButton();
    obs.observe(document.body, { childList: true, subtree: true });
    const cfg = getCfg();
    if (cfg.live && cfg.url) startPolling();
  });

  window.openAxMcpSettings = openMcpModal;
})();
