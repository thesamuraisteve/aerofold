import { SoundEngine } from './audio.js';
import { createDefaultBlueprint } from './catalog.js';
import { DogfightArena } from './engine/arena.js';
import { loadActiveBlueprint, loadSettings, recordScore, saveSettings } from './storage.js';
import type { HudSnapshot, PlaneBlueprint, UserSettings } from './types.js';
import { HangarController } from './ui/hangar.js';

function bootstrap(): void {
  const settings: UserSettings = loadSettings();
  const sound = new SoundEngine(settings.muted);
  const initialBlueprint = loadActiveBlueprint() ?? createDefaultBlueprint();

  const hangarView = document.getElementById('hangar-view')!;
  const arenaView = document.getElementById('arena-view')!;
  const arenaCanvas = document.getElementById('arena-canvas') as HTMLCanvasElement;
  const pauseOverlay = document.getElementById('pause-overlay')!;
  const gameOverOverlay = document.getElementById('gameover-overlay')!;

  const muteBtn = document.getElementById('btn-toggle-mute')!;
  const mouseAimBtn = document.getElementById('btn-toggle-mouse')!;
  const arenaMuteBtn = document.getElementById('arena-btn-mute')!;
  const arenaMouseBtn = document.getElementById('arena-btn-mouse')!;
  const arenaCamBtn = document.getElementById('arena-btn-cam');

  const syncSettingsUi = () => {
    const muteLabel = settings.muted ? '🔇 Audio Off' : '🔊 Audio On';
    muteBtn.textContent = muteLabel;
    muteBtn.setAttribute('aria-pressed', String(!settings.muted));
    arenaMuteBtn.textContent = settings.muted ? '🔇' : '🔊';
    arenaMuteBtn.setAttribute('aria-pressed', String(!settings.muted));
    const mouseLabel = settings.mouseAim ? '🖱 Mouse Aim: ON' : '⌨ Stick Aim';
    mouseAimBtn.textContent = mouseLabel;
    mouseAimBtn.setAttribute('aria-pressed', String(settings.mouseAim));
    arenaMouseBtn.textContent = settings.mouseAim ? '🖱 Mouse [V]' : '⌨ Stick [V]';
    arenaMouseBtn.setAttribute('aria-pressed', String(settings.mouseAim));
    sound.setMuted(settings.muted);
    arena.setOptions({ mouseAim: settings.mouseAim, showFoldLines: settings.showFoldLines });
    saveSettings(settings);
  };

  let hangar: HangarController;

  const arena = new DogfightArena(arenaCanvas, sound, {
    onHudUpdate: (hud) => updateArenaHud(hud),
    onCameraModeChange: (mode) => {
      if (arenaCamBtn) {
        arenaCamBtn.textContent = mode === 'cockpit' ? '🛩 Cockpit [C]' : '🎥 Chase [C]';
      }
    },
    onMouseAimToggle: () => {
      settings.mouseAim = !settings.mouseAim;
      syncSettingsUi();
      sound.playFoldClick();
    },
    onGameOver: (res) => {
      recordScore({
        planeName: res.planeName,
        score: res.score,
        wave: res.wave,
        kills: res.kills,
        grade: res.grade
      });
      hangar.refreshLeaderboard();

      const summary = document.getElementById('gameover-summary');
      if (summary) {
        summary.innerHTML = `
          <div class="go-stat"><span>Score</span><strong>${res.score.toLocaleString()}</strong></div>
          <div class="go-stat"><span>Wave Reached</span><strong>Wave ${res.wave}</strong></div>
          <div class="go-stat"><span>Bogies Folded</span><strong>${res.kills}</strong></div>
          <div class="go-stat"><span>Airframe</span><strong>${res.planeName} (${res.grade})</strong></div>
        `;
      }
      gameOverOverlay.classList.remove('hidden');
    }
  });

  const launchSortie = (bp: PlaneBlueprint) => {
    hangar.stopPreview();
    hangarView.classList.add('hidden');
    arenaView.classList.remove('hidden');
    pauseOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    arena.setOptions({ mouseAim: settings.mouseAim, showFoldLines: settings.showFoldLines });
    arena.start(bp);
  };

  const returnToHangar = () => {
    arena.stop();
    arenaView.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    hangarView.classList.remove('hidden');
    hangar.refreshLeaderboard();
    hangar.resumePreview();
  };

  hangar = new HangarController(initialBlueprint, sound, settings.showFoldLines, {
    onLaunch: launchSortie,
    onShowFoldLinesChange: (show) => {
      settings.showFoldLines = show;
      syncSettingsUi();
    }
  });

  syncSettingsUi();

  // Global settings buttons
  const toggleMute = () => {
    settings.muted = !settings.muted;
    syncSettingsUi();
    if (!settings.muted) sound.playFoldClick();
  };
  const toggleMouseAim = () => {
    settings.mouseAim = !settings.mouseAim;
    syncSettingsUi();
    sound.playFoldClick();
  };

  muteBtn.addEventListener('click', toggleMute);
  arenaMuteBtn.addEventListener('click', toggleMute);
  mouseAimBtn.addEventListener('click', toggleMouseAim);
  arenaMouseBtn.addEventListener('click', toggleMouseAim);
  arenaCamBtn?.addEventListener('click', () => {
    arena.toggleCameraMode();
  });

  // Arena controls
  document.getElementById('arena-btn-pause')?.addEventListener('click', () => {
    const isPaused = arena.togglePause();
    pauseOverlay.classList.toggle('hidden', !isPaused);
  });

  document.getElementById('btn-resume')?.addEventListener('click', () => {
    arena.setPaused(false);
    pauseOverlay.classList.add('hidden');
  });

  document.getElementById('btn-restart-sortie')?.addEventListener('click', () => {
    launchSortie(hangar.getBlueprint());
  });

  document.getElementById('btn-gameover-retry')?.addEventListener('click', () => {
    launchSortie(hangar.getBlueprint());
  });

  document.getElementById('btn-pause-hangar')?.addEventListener('click', returnToHangar);
  document.getElementById('btn-gameover-hangar')?.addEventListener('click', returnToHangar);

  // Global hotkeys (Pause, Mute, Quick Retry)
  window.addEventListener('keydown', (e) => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    if ((e.code === 'KeyP' || e.code === 'Escape') && arena.isRunning()) {
      const isPaused = arena.togglePause();
      pauseOverlay.classList.toggle('hidden', !isPaused);
    } else if (e.code === 'KeyM') {
      toggleMute();
    } else if (e.code === 'KeyR' && !gameOverOverlay.classList.contains('hidden')) {
      launchSortie(hangar.getBlueprint());
    }
  });
}

function updateArenaHud(hud: HudSnapshot): void {
  const hpFill = document.getElementById('hud-hp-fill');
  const hpText = document.getElementById('hud-hp-text');
  if (hpFill && hpText) {
    const pct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
    hpFill.style.width = `${pct.toFixed(1)}%`;
    hpFill.style.background = pct < 30 ? '#ef4444' : pct < 60 ? '#f59e0b' : '#22c55e';
    hpText.textContent = `${hud.hp}/${hud.maxHp}`;
  }

  const boostFill = document.getElementById('hud-boost-fill');
  const boostText = document.getElementById('hud-boost-text');
  if (boostFill && boostText) {
    boostFill.style.width = `${hud.energy}%`;
    boostText.textContent = hud.overchargeTimer > 0 ? `OVERCHARGE ${hud.overchargeTimer.toFixed(1)}s` : `${hud.energy}%`;
  }

  const evadeEl = document.getElementById('hud-evade-status');
  if (evadeEl) {
    evadeEl.textContent = hud.evadeReadyRatio >= 0.99 ? 'E: ROLL READY' : `E: ${Math.round(hud.evadeReadyRatio * 100)}%`;
    evadeEl.classList.toggle('ready', hud.evadeReadyRatio >= 0.99);
  }

  const scoreEl = document.getElementById('hud-score');
  if (scoreEl) scoreEl.textContent = hud.score.toLocaleString();

  const waveEl = document.getElementById('hud-wave');
  if (waveEl) waveEl.textContent = `WAVE ${hud.wave} · ${hud.enemiesRemaining} BOGIES`;

  const comboEl = document.getElementById('hud-combo');
  if (comboEl) {
    comboEl.textContent = hud.combo > 1 ? `x${hud.combo} COMBO` : '';
    comboEl.classList.toggle('active', hud.combo > 1);
  }

  const buffsEl = document.getElementById('hud-buffs');
  if (buffsEl) {
    const tags: string[] = [];
    if (hud.spreadShotTimer > 0) tags.push(`<span class="buff-pill buff-spread">SPREAD ${hud.spreadShotTimer.toFixed(1)}s</span>`);
    if (hud.overchargeTimer > 0) tags.push(`<span class="buff-pill buff-boost">TURBO ${hud.overchargeTimer.toFixed(1)}s</span>`);
    if (hud.inThermal) tags.push(`<span class="buff-pill buff-thermal">UPDRAFT +LIFT</span>`);
    buffsEl.innerHTML = tags.join('');
  }

  const windArrow = document.getElementById('hud-wind-arrow');
  if (windArrow) {
    windArrow.style.transform = `rotate(${(hud.windAngle * 180) / Math.PI}deg)`;
  }
  const windSpeed = document.getElementById('hud-wind-speed');
  if (windSpeed) {
    windSpeed.textContent = `${Math.round(hud.windStrength)} kt`;
  }

  const bossBar = document.getElementById('hud-boss-bar');
  if (bossBar) {
    if (hud.boss) {
      bossBar.classList.remove('hidden');
      const nameEl = document.getElementById('hud-boss-name');
      const fillEl = document.getElementById('hud-boss-fill');
      if (nameEl) nameEl.textContent = `${hud.boss.name} · PHASE ${hud.boss.phase}`;
      if (fillEl) fillEl.style.width = `${((hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100).toFixed(1)}%`;
    } else {
      bossBar.classList.add('hidden');
    }
  }

  const bannerEl = document.getElementById('hud-wave-banner');
  if (bannerEl) {
    if (hud.waveBanner && hud.waveBannerAlpha > 0.01) {
      bannerEl.textContent = hud.waveBanner;
      bannerEl.style.opacity = hud.waveBannerAlpha.toFixed(3);
      bannerEl.classList.remove('hidden');
    } else {
      bannerEl.style.opacity = '0';
      bannerEl.classList.add('hidden');
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
