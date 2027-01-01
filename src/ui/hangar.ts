import {
  computeAerodynamics,
  decodeBlueprintCode,
  encodeBlueprintCode,
  getRadarPolygonPoints
} from '../aerodynamics.js';
import type { SoundEngine } from '../audio.js';
import {
  DECAL_LIST,
  NOSE_LIST,
  PAPER_STOCKS,
  PAPER_STOCK_LIST,
  PRESET_BLUEPRINTS,
  PROPULSION_LIST,
  TAIL_LIST,
  WEAPON_LIST,
  WING_LIST
} from '../catalog.js';
import { renderPaperPlane } from '../renderer/planeRenderer.js';
import {
  deleteBlueprintFromHangar,
  loadLeaderboard,
  loadSavedBlueprints,
  saveActiveBlueprint,
  saveBlueprintToHangar
} from '../storage.js';
import type { PlaneBlueprint } from '../types.js';

export interface HangarCallbacks {
  onLaunch: (blueprint: PlaneBlueprint) => void;
  onShowFoldLinesChange: (show: boolean) => void;
}

type BuilderTab = 'airframe' | 'systems' | 'finish' | 'hangar';

export class HangarController {
  private blueprint: PlaneBlueprint;
  private sound: SoundEngine;
  private callbacks: HangarCallbacks;

  private activeTab: BuilderTab = 'airframe';
  private showFoldLines = true;
  private previewCanvas: HTMLCanvasElement;
  private previewCtx: CanvasRenderingContext2D;
  private previewRaf: number | null = null;
  private previewTime = 0;
  private previewPitch = 0;
  private previewYaw = -0.35;
  private isDraggingPreview = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private previewBlueprintOverride: PlaneBlueprint | null = null;
  private hoveredPartDelta: Partial<Record<'speed' | 'agility' | 'armor' | 'firepower' | 'boost', number>> | null = null;

  constructor(initialBlueprint: PlaneBlueprint, sound: SoundEngine, showFoldLines: boolean, callbacks: HangarCallbacks) {
    this.blueprint = { ...initialBlueprint };
    this.sound = sound;
    this.showFoldLines = showFoldLines;
    this.callbacks = callbacks;

    const canvas = document.getElementById('hangar-preview-canvas') as HTMLCanvasElement | null;
    if (!canvas) throw new Error('Missing #hangar-preview-canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Missing 2D context for hangar preview');
    this.previewCanvas = canvas;
    this.previewCtx = ctx;

    this.bindStaticControls();
    this.renderAll();
    this.startPreviewLoop();
  }

  public getBlueprint(): PlaneBlueprint {
    return { ...this.blueprint };
  }

  public refreshLeaderboard(): void {
    const container = document.getElementById('leaderboard-list');
    if (!container) return;
    const entries = loadLeaderboard();
    if (entries.length === 0) {
      container.innerHTML = `<div class="empty-note">No sorties logged yet. Launch a flight to claim the #1 Ace spot!</div>`;
      return;
    }
    container.innerHTML = entries
      .map(
        (e, idx) => `
      <div class="lb-row">
        <span class="lb-rank">#${idx + 1}</span>
        <span class="lb-name">${escapeHtml(e.planeName)}</span>
        <span class="lb-meta">W${e.wave} · ${e.kills}K</span>
        <span class="lb-grade grade-${e.grade.toLowerCase()}">${e.grade}</span>
        <span class="lb-score">${e.score.toLocaleString()}</span>
      </div>`
      )
      .join('');
  }

  public stopPreview(): void {
    if (this.previewRaf !== null) {
      cancelAnimationFrame(this.previewRaf);
      this.previewRaf = null;
    }
  }

  public resumePreview(): void {
    if (this.previewRaf === null) {
      this.startPreviewLoop();
    }
  }

  private bindStaticControls(): void {
    // Tabs
    document.querySelectorAll<HTMLButtonElement>('[data-builder-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.builderTab as BuilderTab;
        if (!tab) return;
        this.activeTab = tab;
        this.sound.playFoldClick();
        this.renderTabs();
        this.renderPartPanel();
      });
    });

    // Plane name input
    const nameInput = document.getElementById('plane-name-input') as HTMLInputElement | null;
    if (nameInput) {
      nameInput.value = this.blueprint.name;
      nameInput.addEventListener('input', () => {
        this.blueprint.name = nameInput.value.slice(0, 28) || 'Custom Fold';
        saveActiveBlueprint(this.blueprint);
      });
    }

    // Fold lines toggle
    const foldToggle = document.getElementById('toggle-fold-lines') as HTMLInputElement | null;
    if (foldToggle) {
      foldToggle.checked = this.showFoldLines;
      foldToggle.addEventListener('change', () => {
        this.showFoldLines = foldToggle.checked;
        this.callbacks.onShowFoldLinesChange(this.showFoldLines);
        this.sound.playFoldClick();
      });
    }

    // Launch sortie button
    document.getElementById('btn-launch-sortie')?.addEventListener('click', () => {
      this.sound.playFoldClick();
      saveActiveBlueprint(this.blueprint);
      this.callbacks.onLaunch(this.getBlueprint());
    });

    // Randomize fold button
    document.getElementById('btn-randomize')?.addEventListener('click', () => {
      this.sound.playFoldClick();
      const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]!;
      const stock = pick(PAPER_STOCK_LIST);
      const adjectives = ['Mach', 'Origami', 'Sky', 'Razor', 'Paper', 'Aero', 'Stratos', 'Vortex'];
      const nouns = ['Falcon', 'Dart', 'Viper', 'Talon', 'Spear', 'Mirage', 'Comet', 'Raptor'];
      this.blueprint = {
        ...this.blueprint,
        id: `custom-${Date.now().toString(36)}`,
        name: `${pick(adjectives)} ${pick(nouns)}`,
        wing: pick(WING_LIST).id,
        tail: pick(TAIL_LIST).id,
        nose: pick(NOSE_LIST).id,
        propulsion: pick(PROPULSION_LIST).id,
        weapon: pick(WEAPON_LIST).id,
        paperStock: stock.id,
        decal: pick(DECAL_LIST).id,
        primaryColor: stock.defaultPrimary,
        accentColor: stock.defaultAccent
      };
      this.syncInputsAndRender();
    });

    // Save blueprint button
    document.getElementById('btn-save-blueprint')?.addEventListener('click', () => {
      this.saveCurrentBlueprint();
    });

    // Share code modal / copy-import
    document.getElementById('btn-export-code')?.addEventListener('click', () => {
      const code = encodeBlueprintCode(this.blueprint);
      const input = document.getElementById('share-code-input') as HTMLInputElement | null;
      if (input) {
        input.value = code;
        input.select();
      }
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(code).catch(() => {});
      }
      this.sound.playFoldClick();
      this.showToast('Blueprint Share Code copied to clipboard!');
    });

    const doImport = () => {
      const input = document.getElementById('share-code-input') as HTMLInputElement | null;
      const code = input?.value ?? '';
      const res = decodeBlueprintCode(code);
      if (!res.ok || !res.blueprint) {
        this.showToast(res.error ?? 'Invalid Share Code', true);
        return;
      }
      this.blueprint = res.blueprint;
      this.sound.playPickup();
      this.syncInputsAndRender();
      this.showToast(`Loaded "${this.blueprint.name}" from Share Code!`);
    };

    document.getElementById('btn-import-code')?.addEventListener('click', doImport);
    document.getElementById('share-code-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        doImport();
      }
    });

    // Interactive preview pointer drag rotation (mouse + touch) & double-click reset
    this.previewCanvas.addEventListener('pointerdown', (e) => {
      this.isDraggingPreview = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.previewCanvas.setPointerCapture?.(e.pointerId);
    });
    this.previewCanvas.addEventListener('pointermove', (e) => {
      if (!this.isDraggingPreview) return;
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.previewYaw += dx * 0.012;
      this.previewPitch = Math.max(-0.9, Math.min(0.9, this.previewPitch + dy * 0.012));
    });
    this.previewCanvas.addEventListener('pointerup', () => {
      this.isDraggingPreview = false;
    });
    this.previewCanvas.addEventListener('pointercancel', () => {
      this.isDraggingPreview = false;
    });
    this.previewCanvas.addEventListener('dblclick', () => {
      this.previewYaw = -0.35;
      this.previewPitch = 0;
    });
  }

  private syncInputsAndRender(): void {
    const nameInput = document.getElementById('plane-name-input') as HTMLInputElement | null;
    if (nameInput) nameInput.value = this.blueprint.name;
    const shareInput = document.getElementById('share-code-input') as HTMLInputElement | null;
    if (shareInput && document.activeElement !== shareInput) {
      shareInput.value = encodeBlueprintCode(this.blueprint);
    }
    saveActiveBlueprint(this.blueprint);
    this.renderAll();
  }

  private renderAll(): void {
    this.renderTabs();
    this.renderPartPanel();
    this.renderStats();
    this.refreshLeaderboard();
  }

  private renderTabs(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-builder-tab]').forEach((btn) => {
      const isActive = btn.dataset.builderTab === this.activeTab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
  }

  private renderPartPanel(): void {
    const panel = document.getElementById('builder-panel-content');
    if (!panel) return;

    if (this.activeTab === 'airframe') {
      panel.innerHTML = `
        ${this.renderPartGroup('Wing Geometry', 'wing', WING_LIST, this.blueprint.wing)}
        ${this.renderPartGroup('Tail & Stabilizers', 'tail', TAIL_LIST, this.blueprint.tail)}
        ${this.renderPartGroup('Nose & Weighting', 'nose', NOSE_LIST, this.blueprint.nose)}
      `;
    } else if (this.activeTab === 'systems') {
      panel.innerHTML = `
        ${this.renderPartGroup('Propulsion / Boosters', 'propulsion', PROPULSION_LIST, this.blueprint.propulsion)}
        ${this.renderPartGroup('Weapon Pods', 'weapon', WEAPON_LIST, this.blueprint.weapon)}
      `;
    } else if (this.activeTab === 'finish') {
      panel.innerHTML = `
        <div class="part-section">
          <div class="section-head"><span>Paper Stock</span><span class="section-hint">Surface Texture & Fold Sheen</span></div>
          <div class="part-grid compact-grid">
            ${PAPER_STOCK_LIST.map(
              (s) => `
              <button type="button" class="part-card ${this.blueprint.paperStock === s.id ? 'selected' : ''}" data-pick-stock="${s.id}">
                <div class="stock-swatch-row">
                  <span class="swatch" style="background:${s.defaultPrimary};border-color:${s.defaultAccent}"></span>
                  <span class="part-title">${escapeHtml(s.name)}</span>
                </div>
                <p class="part-desc">${escapeHtml(s.description)}</p>
              </button>`
            ).join('')}
          </div>
        </div>
        <div class="part-section">
          <div class="section-head"><span>Custom Paint & Trim</span><span class="section-hint">Live Hex Colors</span></div>
          <div class="color-row">
            <label class="color-picker-chip">
              <span>Primary Paper</span>
              <input id="color-primary" type="color" value="${this.blueprint.primaryColor}" />
            </label>
            <label class="color-picker-chip">
              <span>Accent / Decal</span>
              <input id="color-accent" type="color" value="${this.blueprint.accentColor}" />
            </label>
          </div>
        </div>
        <div class="part-section">
          <div class="section-head"><span>Squadron Decals</span><span class="section-hint">Wing & Nose Art</span></div>
          <div class="part-grid compact-grid">
            ${DECAL_LIST.map(
              (d) => `
              <button type="button" class="part-card ${this.blueprint.decal === d.id ? 'selected' : ''}" data-pick-decal="${d.id}">
                <div class="part-title">${escapeHtml(d.name)}</div>
                <p class="part-desc">${escapeHtml(d.description)}</p>
              </button>`
            ).join('')}
          </div>
        </div>
      `;
    } else {
      const saved = loadSavedBlueprints();
      const activeStats = computeAerodynamics(this.blueprint);
      panel.innerHTML = `
        <div class="part-section">
          <div class="section-head"><span>Featured Presets</span><span class="section-hint">Flight-Tested Prototypes</span></div>
          <div class="part-grid preset-grid">
            ${PRESET_BLUEPRINTS.map((p) => {
              const st = computeAerodynamics(p);
              const isCurrent = this.blueprint.id === p.id;
              return `
              <button type="button" class="part-card preset-card ${isCurrent ? 'selected' : ''}" data-load-preset="${p.id}">
                <div class="part-top-row">
                  <span class="stock-swatch-row">
                    <span class="swatch" style="background:${p.primaryColor};border-color:${p.accentColor}"></span>
                    <span class="part-title">${escapeHtml(p.name)}</span>
                  </span>
                  <span class="mini-grade grade-${st.grade.toLowerCase()}">${st.grade}</span>
                </div>
                <div class="part-tag">${escapeHtml(st.flightProfile)}</div>
                <div class="preset-stat-strip">
                  <span>SPD <strong>${st.speed}</strong></span>
                  <span>AGL <strong>${st.agility}</strong></span>
                  <span>ARM <strong>${st.armor}</strong></span>
                  <span>PWR <strong>${st.firepower}</strong></span>
                </div>
              </button>`;
            }).join('')}
          </div>
        </div>
        <div class="part-section">
          <div class="section-head"><span>Saved Hangar Blueprints (${saved.length})</span><span class="section-hint">Stored Locally</span></div>
          ${
            saved.length === 0
              ? `<div class="empty-hangar-callout">
                  <div class="callout-lead">
                    <span class="swatch callout-swatch" style="background:${this.blueprint.primaryColor};border-color:${this.blueprint.accentColor}"></span>
                    <div class="callout-copy">
                      <strong>Save "${escapeHtml(this.blueprint.name)}" to your Hangar</strong>
                      <span>${escapeHtml(activeStats.flightProfile)} · Class ${activeStats.grade} (${activeStats.overall}) — store custom folds locally or share them with AF1 codes.</span>
                    </div>
                  </div>
                  <button type="button" class="mini-btn accent-mini callout-save-btn" data-save-current-inline>💾 Save Current Design</button>
                </div>`
              : `<div class="saved-list">
                  ${saved
                    .map((bp) => {
                      const st = computeAerodynamics(bp);
                      return `
                      <div class="saved-item">
                        <button type="button" class="saved-load-btn" data-load-saved="${bp.id}">
                          <span class="swatch" style="background:${bp.primaryColor};border-color:${bp.accentColor}"></span>
                          <span class="saved-info">
                            <strong>${escapeHtml(bp.name)}</strong>
                            <small>${escapeHtml(st.flightProfile)} · OVR ${st.overall}</small>
                          </span>
                        </button>
                        <button type="button" class="icon-danger-btn" data-delete-saved="${bp.id}" title="Delete blueprint" aria-label="Delete ${escapeHtml(bp.name)}">✕</button>
                      </div>`;
                    })
                    .join('')}
                </div>`
          }
        </div>
      `;
    }

    this.attachDynamicPanelListeners(panel);
  }

  private renderPartGroup(
    title: string,
    slot: 'wing' | 'tail' | 'nose' | 'propulsion' | 'weapon',
    list: Array<{ id: string; name: string; tagline: string; description: string }>,
    currentId: string
  ): string {
    return `
      <div class="part-section">
        <div class="section-head"><span>${title}</span><span class="section-hint">Click to fold · Hover for stat preview</span></div>
        <div class="part-grid">
          ${list
            .map(
              (item) => `
            <button type="button" class="part-card ${item.id === currentId ? 'selected' : ''}" data-slot="${slot}" data-part-id="${item.id}">
              <div class="part-top-row">
                <span class="part-title">${escapeHtml(item.name)}</span>
                ${item.id === currentId ? '<span class="equipped-pill">EQUIPPED</span>' : ''}
              </div>
              <div class="part-tag">${escapeHtml(item.tagline)}</div>
              <p class="part-desc">${escapeHtml(item.description)}</p>
            </button>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  private attachDynamicPanelListeners(panel: HTMLElement): void {
    // Part selection + live stat delta hover preview
    panel.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach((btn) => {
      const slot = btn.dataset.slot as 'wing' | 'tail' | 'nose' | 'propulsion' | 'weapon';
      const partId = btn.dataset.partId;
      if (!slot || !partId) return;

      btn.addEventListener('click', () => {
        (this.blueprint as unknown as Record<string, string>)[slot] = partId;
        this.hoveredPartDelta = null;
        this.previewBlueprintOverride = null;
        this.sound.playFoldClick();
        saveActiveBlueprint(this.blueprint);
        this.renderPartPanel();
        this.renderStats();
      });

      btn.addEventListener('mouseenter', () => {
        const currentStats = computeAerodynamics(this.blueprint);
        const testBp: PlaneBlueprint = { ...this.blueprint, [slot]: partId } as PlaneBlueprint;
        const nextStats = computeAerodynamics(testBp);
        this.previewBlueprintOverride = testBp;
        this.hoveredPartDelta = {
          speed: nextStats.speed - currentStats.speed,
          agility: nextStats.agility - currentStats.agility,
          armor: nextStats.armor - currentStats.armor,
          firepower: nextStats.firepower - currentStats.firepower,
          boost: nextStats.boost - currentStats.boost
        };
        this.renderStats();
      });

      btn.addEventListener('mouseleave', () => {
        if (this.hoveredPartDelta || this.previewBlueprintOverride) {
          this.hoveredPartDelta = null;
          this.previewBlueprintOverride = null;
          this.renderStats();
        }
      });
    });

    // Paper stock + live preview hover
    panel.querySelectorAll<HTMLButtonElement>('[data-pick-stock]').forEach((btn) => {
      const stockId = btn.dataset.pickStock as PlaneBlueprint['paperStock'];
      const stock = PAPER_STOCKS[stockId];
      if (!stock) return;
      btn.addEventListener('click', () => {
        this.blueprint.paperStock = stockId;
        this.blueprint.primaryColor = stock.defaultPrimary;
        this.blueprint.accentColor = stock.defaultAccent;
        this.previewBlueprintOverride = null;
        this.sound.playFoldClick();
        saveActiveBlueprint(this.blueprint);
        this.renderPartPanel();
        this.renderStats();
      });
      btn.addEventListener('mouseenter', () => {
        this.previewBlueprintOverride = {
          ...this.blueprint,
          paperStock: stockId,
          primaryColor: stock.defaultPrimary,
          accentColor: stock.defaultAccent
        };
      });
      btn.addEventListener('mouseleave', () => {
        this.previewBlueprintOverride = null;
      });
    });

    // Decals + live preview hover
    panel.querySelectorAll<HTMLButtonElement>('[data-pick-decal]').forEach((btn) => {
      const decalId = btn.dataset.pickDecal as PlaneBlueprint['decal'];
      btn.addEventListener('click', () => {
        this.blueprint.decal = decalId;
        this.previewBlueprintOverride = null;
        this.sound.playFoldClick();
        saveActiveBlueprint(this.blueprint);
        this.renderPartPanel();
        this.renderStats();
      });
      btn.addEventListener('mouseenter', () => {
        this.previewBlueprintOverride = { ...this.blueprint, decal: decalId };
      });
      btn.addEventListener('mouseleave', () => {
        this.previewBlueprintOverride = null;
      });
    });

    // Color pickers
    const primaryInput = panel.querySelector<HTMLInputElement>('#color-primary');
    primaryInput?.addEventListener('input', () => {
      this.blueprint.primaryColor = primaryInput.value;
      saveActiveBlueprint(this.blueprint);
    });
    const accentInput = panel.querySelector<HTMLInputElement>('#color-accent');
    accentInput?.addEventListener('input', () => {
      this.blueprint.accentColor = accentInput.value;
      saveActiveBlueprint(this.blueprint);
    });

    // Presets
    panel.querySelectorAll<HTMLButtonElement>('[data-load-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = PRESET_BLUEPRINTS.find((p) => p.id === btn.dataset.loadPreset);
        if (!preset) return;
        this.blueprint = { ...preset };
        this.sound.playFoldClick();
        this.syncInputsAndRender();
      });
    });

    // Saved blueprints
    panel.querySelectorAll<HTMLButtonElement>('[data-load-saved]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = loadSavedBlueprints().find((b) => b.id === btn.dataset.loadSaved);
        if (!found) return;
        this.blueprint = { ...found };
        this.sound.playFoldClick();
        this.syncInputsAndRender();
      });
    });

    panel.querySelectorAll<HTMLButtonElement>('[data-delete-saved]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.deleteSaved;
        if (!id) return;
        deleteBlueprintFromHangar(id);
        this.sound.playFoldClick();
        this.renderPartPanel();
      });
    });

    panel.querySelector<HTMLButtonElement>('[data-save-current-inline]')?.addEventListener('click', () => {
      this.saveCurrentBlueprint();
    });
  }

  private saveCurrentBlueprint(): void {
    this.sound.playPickup();
    if (this.blueprint.id.startsWith('preset-')) {
      this.blueprint.id = `bp-${Date.now().toString(36)}`;
    }
    saveBlueprintToHangar(this.blueprint);
    saveActiveBlueprint(this.blueprint);
    this.showToast(`Saved "${this.blueprint.name}" to Hangar`);
    if (this.activeTab === 'hangar') this.renderPartPanel();
  }

  private renderStats(): void {
    const stats = computeAerodynamics(this.blueprint);

    // Live share code sync whenever stats refresh (unless user is typing in share box)
    const shareInput = document.getElementById('share-code-input') as HTMLInputElement | null;
    if (shareInput && document.activeElement !== shareInput && !this.previewBlueprintOverride) {
      shareInput.value = encodeBlueprintCode(this.blueprint);
    }

    const profileEl = document.getElementById('stat-flight-profile');
    if (profileEl) profileEl.textContent = stats.flightProfile;

    const gradeEl = document.getElementById('stat-grade-badge');
    if (gradeEl) {
      gradeEl.textContent = `CLASS ${stats.grade} · ${stats.overall}`;
      gradeEl.className = `grade-badge grade-${stats.grade.toLowerCase()}`;
    }

    const barsEl = document.getElementById('stat-bars-container');
    if (barsEl) {
      const rows: Array<{ key: 'speed' | 'agility' | 'armor' | 'firepower' | 'boost'; label: string; value: number; color: string }> = [
        { key: 'speed', label: 'Top Speed', value: stats.speed, color: '#38bdf8' },
        { key: 'agility', label: 'Agility', value: stats.agility, color: '#34d399' },
        { key: 'armor', label: 'Armor HP', value: stats.armor, color: '#fbbf24' },
        { key: 'firepower', label: 'Firepower', value: stats.firepower, color: '#f43f5e' },
        { key: 'boost', label: 'Boost / Lift', value: stats.boost, color: '#a78bfa' }
      ];
      barsEl.innerHTML = rows
        .map((r) => {
          const delta = this.hoveredPartDelta?.[r.key] ?? 0;
          const deltaHtml =
            delta !== 0
              ? `<span class="stat-delta ${delta > 0 ? 'pos' : 'neg'}">${delta > 0 ? `+${delta}` : delta}</span>`
              : '';
          return `
          <div class="stat-row">
            <div class="stat-meta">
              <span>${r.label}</span>
              <span><strong>${r.value}</strong> ${deltaHtml}</span>
            </div>
            <div class="stat-track">
              <div class="stat-fill" style="width:${r.value}%;background:${r.color}"></div>
            </div>
          </div>`;
        })
        .join('');
    }

    // Physics readout strip (4 evenly-spaced telemetry pills)
    const physEl = document.getElementById('physics-readout');
    if (physEl) {
      physEl.innerHTML = `
        <span class="stat-pill"><strong>${Math.round(stats.maxSpeed)}</strong><em>kt</em></span>
        <span class="stat-pill"><strong>${stats.maxHp}</strong><em>HP</em></span>
        <span class="stat-pill"><strong>${stats.turnRate.toFixed(1)}</strong><em>rad/s</em></span>
        <span class="stat-pill"><strong>${Math.round(stats.stallResistance * 100)}%</strong><em>lift</em></span>
      `;
    }

    // Live SVG 5-axis radar chart
    const radarSvg = document.getElementById('stat-radar-svg');
    if (radarSvg) {
      const cx = 86;
      const cy = 86;
      const maxR = 60;
      const pts = getRadarPolygonPoints(stats, cx, cy, maxR);
      const rings = [0.33, 0.66, 1.0].map((factor) => {
        const ringPts = Array.from({ length: 5 }, (_, i) => {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
          return `${(cx + Math.cos(a) * maxR * factor).toFixed(1)},${(cy + Math.sin(a) * maxR * factor).toFixed(1)}`;
        }).join(' ');
        return `<polygon points="${ringPts}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="1"/>`;
      });

      const spokes = Array.from({ length: 5 }, (_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        const x2 = cx + Math.cos(a) * maxR;
        const y2 = cy + Math.sin(a) * maxR;
        const lx = cx + Math.cos(a) * (maxR + 15);
        const ly = cy + Math.sin(a) * (maxR + 15);
        return `
          <line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(148,163,184,0.2)" stroke-width="1"/>
          <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" fill="#94a3b8" font-size="9" font-weight="700">${pts[i]!.label}</text>
        `;
      });

      const polyString = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      radarSvg.innerHTML = `
        ${rings.join('')}
        ${spokes.join('')}
        <polygon points="${polyString}" fill="rgba(56,189,248,0.26)" stroke="#38bdf8" stroke-width="2" />
        ${pts.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="#e0f2fe" />`).join('')}
      `;
    }
  }

  private startPreviewLoop(): void {
    const tick = () => {
      this.previewTime += 0.016;
      this.drawPreview();
      this.previewRaf = requestAnimationFrame(tick);
    };
    this.previewRaf = requestAnimationFrame(tick);
  }

  private drawPreview(): void {
    const canvas = this.previewCanvas;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width || 480));
    const h = Math.max(180, Math.floor(rect.height || 260));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = this.previewCtx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Blueprint drafting table background
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bg.addColorStop(0, '#0f365c');
    bg.addColorStop(1, '#081b31');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Blueprint major/minor engineering grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < w; x += 24) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 0; y < h; y += 24) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Subtle schematic measurement circle
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.16)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Gentle hover float + live banking animation
    const bankWave = this.isDraggingPreview ? this.previewPitch : Math.sin(this.previewTime * 1.45) * 0.52 + this.previewPitch * 0.4;
    const floatY = Math.sin(this.previewTime * 2.1) * 5;
    const yaw = this.previewYaw + Math.sin(this.previewTime * 0.7) * 0.08;

    const activeBp = this.previewBlueprintOverride ?? this.blueprint;

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5 + floatY);
    ctx.rotate(yaw);
    const scale = Math.min(w, h) / 108;
    renderPaperPlane(ctx, activeBp, {
      scale,
      bank: bankWave,
      boosting: true,
      showFoldLines: this.showFoldLines,
      showShadow: true,
      isPreview: true,
      time: this.previewTime
    });
    ctx.restore();

    // Engineering blueprint callout crosshair when fold lines are toggled on
    if (this.showFoldLines) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(22, h * 0.5);
      ctx.lineTo(w - 22, h * 0.5);
      ctx.moveTo(w * 0.5, 18);
      ctx.lineTo(w * 0.5, h - 26);
      ctx.stroke();
      ctx.restore();
    }

    // Blueprint HUD corner caption
    ctx.fillStyle = this.previewBlueprintOverride ? '#fde047' : 'rgba(186, 230, 253, 0.78)';
    ctx.font = '600 10px ui-monospace, monospace';
    const prefix = this.previewBlueprintOverride ? 'PREVIEW // ' : 'SPEC // ';
    ctx.fillText(`${prefix}${activeBp.wing.toUpperCase()} · ${activeBp.weapon.toUpperCase()}`, 14, h - 14);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.65)';
    ctx.fillText('DRAG TO BANK · DBL-CLICK RESET', w - 14, h - 14);

    ctx.restore();
  }

  private showToast(msg: string, isError = false): void {
    const el = document.getElementById('hangar-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `toast visible ${isError ? 'toast-error' : ''}`;
    window.setTimeout(() => {
      el.classList.remove('visible');
    }, 2600);
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
