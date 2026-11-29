(() => {
  const STORAGE_KEY = 'color-scheme';
  const metaColorScheme = document.querySelector('meta[name="color-scheme"]');
  const themeToggle = document.getElementById('theme-toggle');

  function getSystemDark() {
    return (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    );
  }

  function readStoredOverride() {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value === 'light' || value === 'dark' ? value : null;
    } catch {
      return null;
    }
  }

  function syncThemeUI() {
    if (!themeToggle) return;
    const override = readStoredOverride();
    const resolved = override ?? (getSystemDark() ? 'dark' : 'light');
    const isDark = resolved === 'dark';

    themeToggle.dataset.theme = resolved;
    themeToggle.setAttribute('aria-pressed', String(isDark));
    themeToggle.setAttribute(
      'aria-label',
      isDark ? 'Switch to light theme' : 'Switch to dark theme',
    );
  }

  function toggleTheme() {
    const override = readStoredOverride();
    const current = override ?? (getSystemDark() ? 'dark' : 'light');
    const target = current === 'dark' ? 'light' : 'dark';
    const systemScheme = getSystemDark() ? 'dark' : 'light';
    const nextOverride = target === systemScheme ? null : target;

    try {
      if (nextOverride) {
        localStorage.setItem(STORAGE_KEY, nextOverride);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      /* Continue applying theme even when storage is blocked */
    }

    if (metaColorScheme) {
      metaColorScheme.setAttribute('content', nextOverride ?? 'light dark');
    }
    syncThemeUI();
  }

  if (themeToggle) {
    syncThemeUI();
    themeToggle.addEventListener('click', toggleTheme);
  }

  if (typeof window.matchMedia === 'function') {
    window
      .matchMedia('(prefers-color-scheme: dark)')
      .addEventListener('change', syncThemeUI);
  }

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      if (metaColorScheme) {
        const val =
          event.newValue === 'light' || event.newValue === 'dark'
            ? event.newValue
            : 'light dark';
        metaColorScheme.setAttribute('content', val);
      }
      syncThemeUI();
    }
  });

  // Mobile navigation toggle
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileNavPanel = document.getElementById('mobile-nav-panel');

  if (mobileMenuBtn && mobileNavPanel) {
    const closeMenu = () => {
      mobileNavPanel.hidden = true;
      mobileMenuBtn.setAttribute('aria-expanded', 'false');
    };

    mobileMenuBtn.addEventListener('click', () => {
      const nextOpen = mobileNavPanel.hidden;
      mobileNavPanel.hidden = !nextOpen;
      mobileMenuBtn.setAttribute('aria-expanded', String(nextOpen));
    });

    mobileNavPanel.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !mobileNavPanel.hidden) {
        closeMenu();
        mobileMenuBtn.focus();
      }
    });
  }

  // Interactive 6-stage pipeline preview
  const STAGES = {
    SOURCE: {
      title: '01 · Source Verification',
      tag: 'sha-abcdef1',
      desc: 'Signed GitHub App webhook verifies commit SHA, branch protection, and workspace callback credentials before queuing the workflow run.',
      log: '[10:00:00] Verified GitHub signature (X-Hub-Signature-256)\n[10:00:01] Queued deployment dep-104 for student/sample-api@main',
    },
    TEST: {
      title: '02 · Automated Test Suite',
      tag: 'vitest · pass',
      desc: 'Executes unit and integration suites inside GitHub Actions so regressions stop before a container image is ever built.',
      log: '[10:00:02] Running npm test across @deployflow/api\n[10:00:20] 42 tests passed in 18.4s — proceeding to build',
    },
    BUILD: {
      title: '03 · Multi-Stage Docker Build',
      tag: 'node:22-alpine',
      desc: 'Compiles production artifacts and builds a minimal, non-root container image tagged with the exact Git commit SHA.',
      log: '[10:00:21] Building Dockerfile (target: production)\n[10:00:44] Built image sha256:deadbeef (48.2 MB compressed)',
    },
    PUSH_ACR: {
      title: '04 · Azure Container Registry Push',
      tag: 'deployflowacr2026',
      desc: 'Pushes the immutable image tag and records its SHA-256 digest in PostgreSQL for auditable release provenance.',
      log: '[10:00:45] Pushing deployflowacr2026.azurecr.io/sample-api:sha-abcdef1\n[10:00:52] Digest sha256:deadbeef registered in DeployFlow',
    },
    DEPLOY_ACA: {
      title: '05 · Azure Container Apps Rollout',
      tag: 'df-sample-api--sha-abcdef1',
      desc: 'Provisions the new Container Apps revision in rg-deployflow-staging while preserving the previous healthy revision.',
      log: '[10:00:53] Provisioning revision df-sample-api--sha-abcdef1\n[10:01:04] Revision ready (100% staging ingress assigned)',
    },
    HEALTH: {
      title: '06 · Readiness Probe & Promotion',
      tag: '200 OK · 14ms',
      desc: 'Verifies /health readiness over HTTPS and marks the revision as the new safe rollback baseline.',
      log: '[10:01:05] GET https://df-sample-api.azurecontainerapps.io/health -> 200\n[10:01:07] Deployment succeeded in 67s',
    },
  };

  const stageButtons = Array.from(document.querySelectorAll('.stage-chip'));
  const inspectorTitle = document.getElementById('inspector-title');
  const inspectorTag = document.getElementById('inspector-tag');
  const inspectorDesc = document.getElementById('inspector-desc');
  const inspectorLog = document.getElementById('inspector-log');
  const simulateBtn = document.getElementById('simulate-btn');
  const statusBadge = document.getElementById('demo-status-badge');

  function selectStage(stageKey) {
    const info = STAGES[stageKey];
    if (!info) return;

    stageButtons.forEach((btn) => {
      const isSelected = btn.dataset.stage === stageKey;
      btn.classList.toggle('is-selected', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    if (inspectorTitle) inspectorTitle.textContent = info.title;
    if (inspectorTag) inspectorTag.textContent = info.tag;
    if (inspectorDesc) inspectorDesc.textContent = info.desc;
    if (inspectorLog) inspectorLog.textContent = info.log;
  }

  const stageInspector = document.querySelector('.stage-inspector');
  let simTimer = null;
  function stopSimulation() {
    if (simTimer !== null) {
      window.clearInterval(simTimer);
      simTimer = null;
    }
    if (stageInspector) stageInspector.setAttribute('aria-live', 'polite');
    if (simulateBtn) simulateBtn.textContent = 'Simulate Pipeline Run';
    if (statusBadge) statusBadge.textContent = 'Healthy · 200 OK';
  }

  stageButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      stopSimulation();
      selectStage(btn.dataset.stage);
    });
  });

  if (simulateBtn && stageButtons.length > 0) {
    const order = stageButtons.map((btn) => btn.dataset.stage);
    simulateBtn.addEventListener('click', () => {
      if (simTimer !== null) {
        stopSimulation();
        return;
      }

      if (stageInspector) stageInspector.setAttribute('aria-live', 'off');
      let index = 0;
      selectStage(order[index]);
      simulateBtn.textContent = 'Pause Simulation';
      if (statusBadge) statusBadge.textContent = 'Running Stage 1/6...';

      simTimer = window.setInterval(() => {
        index += 1;
        if (index >= order.length) {
          stopSimulation();
          return;
        }
        selectStage(order[index]);
        if (statusBadge) {
          statusBadge.textContent = `Running Stage ${index + 1}/${order.length}...`;
        }
      }, 1300);
    });
  }

  // Copy workflow YAML to clipboard
  const copyBtn = document.getElementById('copy-yaml-btn');
  const yamlCode = document.getElementById('workflow-yaml-code');
  const copyFeedback = document.getElementById('copy-feedback');

  if (copyBtn && yamlCode) {
    copyBtn.addEventListener('click', async () => {
      const text = yamlCode.textContent ?? '';
      try {
        await navigator.clipboard.writeText(text);
        if (copyFeedback) {
          copyFeedback.textContent = 'Workflow YAML copied to clipboard.';
        }
      } catch {
        if (copyFeedback) {
          copyFeedback.textContent = 'Clipboard unavailable — select and copy the YAML block.';
        }
      }
    });
  }

  // Progressive scroll reveal (keeps elements visible if reduced motion or no IO)
  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const revealNodes = document.querySelectorAll('.reveal');
  if (!prefersReducedMotion && 'IntersectionObserver' in window && revealNodes.length > 0) {
    revealNodes.forEach((el) => el.classList.add('is-pending'));

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove('is-pending');
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );

    revealNodes.forEach((el) => observer.observe(el));
  }
})();
