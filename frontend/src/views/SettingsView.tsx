import { runtime } from '../api/capabilities';
import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Power, Save } from 'lucide-react';
import type { AppearanceMode, AppSettings, IdentityResponse } from '../types/api';
import { truncateAgentKey } from '../utils/musicLogic';

interface SettingsViewProps {
  studioEnabled: boolean;
  identity: IdentityResponse | null;
  appearance: AppearanceMode;
  onChangeAppearance: (mode: AppearanceMode) => void;
  onSaveSettings: (changes: Partial<AppSettings>) => Promise<void>;
  onCopyText: (label: string, value: string) => void;
  onRequestShutdown: () => void;
}

export function SettingsView({
  studioEnabled,
  identity,
  appearance,
  onChangeAppearance,
  onSaveSettings,
  onCopyText,
  onRequestShutdown,
}: SettingsViewProps) {
  const [savingStudio, setSavingStudio] = useState(false);
  const [bootstrapUrl, setBootstrapUrl] = useState('http://127.0.0.1:47011');
  const [relayUrl, setRelayUrl] = useState('http://127.0.0.1:47011');
  const [runLocalBootstrap, setRunLocalBootstrap] = useState(true);
  const [allowLan, setAllowLan] = useState(false);
  const [hostEnabled, setHostEnabled] = useState(true);
  const [hostBind, setHostBind] = useState('127.0.0.1:47108');
  const [hostAdvertiseIp, setHostAdvertiseIp] = useState('');
  const [audioBackend, setAudioBackend] = useState('alsa');
  const [saving, setSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!identity?.settings) return;
    const s = identity.settings;
    setBootstrapUrl(s.bootstrap_url);
    setRelayUrl(s.relay_url);
    setRunLocalBootstrap(s.run_local_bootstrap);
    setAllowLan(s.allow_lan);
    setHostEnabled(s.host_enabled);
    setHostBind(s.host_bind);
    setHostAdvertiseIp(s.host_advertise_ip ?? '');
    setAudioBackend(s.audio_backend);
  }, [identity]);

  const handleCopy = (id: string, label: string, value: string | null | undefined) => {
    if (!value) return;
    onCopyText(label, value);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey((prev) => (prev === id ? null : prev)), 2000);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        bootstrap_url: bootstrapUrl.trim(),
        relay_url: relayUrl.trim(),
        run_local_bootstrap: runLocalBootstrap,
        allow_lan: allowLan,
        host_enabled: hostEnabled,
        host_bind: hostBind.trim(),
        host_advertise_ip: hostAdvertiseIp.trim() || null,
        audio_backend: audioBackend,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="hm-settings-page">
      <div className="hm-page-header">
        <div>
          <h1 className="hm-page-title">Settings</h1>
          <p className="hm-page-subtitle">
            Playback output, appearance, and your artist &amp; listener identity.
          </p>
        </div>
        <button
          type="button"
          className="hm-btn is-danger is-sm"
          onClick={onRequestShutdown}
        >
          <Power size={14} aria-hidden="true" />
          <span>Quit App</span>
        </button>
      </div>

      <div className="hm-settings-grid">
        <div className="hm-settings-col">
          <Appearance appearance={appearance} onChangeAppearance={onChangeAppearance} />
          {runtime.kind === 'native' && <div className="hm-panel">
            <label className="hm-studio-toggle">
              <input type="checkbox" checked={studioEnabled} disabled={!identity || savingStudio}
                onChange={async e => {
                  setSavingStudio(true);
                  try { await onSaveSettings({ show_artist_studio: e.target.checked }); }
                  finally { setSavingStudio(false); }
                }} />
              Show Artist Studio
            </label>
            <p className="hm-page-subtitle">Show publishing, requests and earnings. Hiding them keeps your identity, releases and permissions intact.</p>
          </div>}
          <div className="hm-panel">
            <h2 className="hm-section-heading mb-3">Your Identity</h2>
            <p className="hm-meta-line mb-3">
              Share your identity with artists so they can deliver access directly to you.
            </p>
            <div className="hm-identity-pill-row">
              <div className="hm-identity-pill" title={identity?.agent ?? ''}>
                <span className="hm-identity-pill-label">Artist identity</span>
                <code className="hm-identity-pill-key hm-mono">
                  {truncateAgentKey(identity?.agent, 10, 6)}
                </code>
                <button
                  type="button"
                  className="hm-identity-copy-btn"
                  disabled={!identity?.agent}
                  onClick={() => handleCopy('agent', 'Artist identity', identity?.agent)}
                >
                  {copiedKey === 'agent' ? (
                    <>
                      <Check size={12} aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <details className="hm-tech-drawer mt-4">
              <summary>Technical details</summary>
              <div className="hm-form mt-3">
                <div className="hm-field">
                  <span className="hm-label">Listener X25519 Key</span>
                  <div className="hm-key-row">
                    <code className="hm-key-value">{identity?.listener_x25519 || '—'}</code>
                    <button
                      type="button"
                      className="hm-btn is-sm"
                      disabled={!identity?.listener_x25519}
                      onClick={() =>
                        handleCopy('x25519', 'Listener X25519 key', identity?.listener_x25519)
                      }
                    >
                      {copiedKey === 'x25519' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="hm-field">
                  <span className="hm-label">Artist Ed25519 Key</span>
                  <div className="hm-key-row">
                    <code className="hm-key-value">{identity?.artist_ed25519 || '—'}</code>
                    <button
                      type="button"
                      className="hm-btn is-sm"
                      disabled={!identity?.artist_ed25519}
                      onClick={() =>
                        handleCopy('ed25519', 'Artist Ed25519 key', identity?.artist_ed25519)
                      }
                    >
                      {copiedKey === 'ed25519' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="hm-field">
                  <span className="hm-label">Hosting Endpoint</span>
                  <code className="hm-key-value">
                    {identity?.host
                      ? `${identity.host.url} · ${identity.host.fingerprint.slice(0, 16)}…`
                      : 'Hosting disabled'}
                  </code>
                </div>
              </div>
            </details>
          </div>
        </div>

        <div className="hm-panel">
          <h2 className="hm-section-heading mb-3">Audio &amp; Hosting</h2>
          <form className="hm-form" onSubmit={handleSave}>
            <div className="hm-field">
              <label htmlFor="hm-set-audio" className="hm-label">
                Audio Output Engine
              </label>
              <select
                id="hm-set-audio"
                className="hm-select"
                value={audioBackend}
                onChange={(e) => setAudioBackend(e.target.value)}
              >
                <option value="alsa">ALSA (Linux Native PCM)</option>
                <option value="pipewire">PipeWire</option>
                <option value="wasapi">WASAPI (Windows Native)</option>
                <option value="coreaudio">CoreAudio (macOS)</option>
              </select>
            </div>

            <label className="hm-checkbox-row">
              <input
                type="checkbox"
                className="hm-checkbox"
                checked={hostEnabled}
                onChange={(e) => setHostEnabled(e.target.checked)}
              />
              <span className="hm-checkbox-label">
                Host my published releases directly from this device
              </span>
            </label>

            <details className="hm-tech-drawer">
              <summary>Advanced network settings</summary>
              <div className="hm-form mt-3">
                <div className="hm-field">
                  <label htmlFor="hm-set-bootstrap" className="hm-label">
                    Bootstrap URL
                  </label>
                  <input
                    id="hm-set-bootstrap"
                    type="url"
                    className="hm-input hm-mono"
                    required
                    value={bootstrapUrl}
                    onChange={(e) => setBootstrapUrl(e.target.value)}
                  />
                </div>

                <div className="hm-field">
                  <label htmlFor="hm-set-relay" className="hm-label">
                    Relay URL
                  </label>
                  <input
                    id="hm-set-relay"
                    type="url"
                    className="hm-input hm-mono"
                    required
                    value={relayUrl}
                    onChange={(e) => setRelayUrl(e.target.value)}
                  />
                </div>

                <div className="hm-field-row">
                  <div className="hm-field">
                    <label htmlFor="hm-set-bind" className="hm-label">
                      Host Bind Address
                    </label>
                    <input
                      id="hm-set-bind"
                      type="text"
                      className="hm-input hm-mono"
                      required
                      placeholder="127.0.0.1:47108"
                      value={hostBind}
                      onChange={(e) => setHostBind(e.target.value)}
                    />
                  </div>
                  <div className="hm-field">
                    <label htmlFor="hm-set-adv-ip" className="hm-label">
                      Advertised LAN IP (optional)
                    </label>
                    <input
                      id="hm-set-adv-ip"
                      type="text"
                      className="hm-input hm-mono"
                      placeholder="192.168.1.50"
                      value={hostAdvertiseIp}
                      onChange={(e) => setHostAdvertiseIp(e.target.value)}
                    />
                  </div>
                </div>

                <label className="hm-checkbox-row">
                  <input
                    type="checkbox"
                    className="hm-checkbox"
                    checked={runLocalBootstrap}
                    onChange={(e) => setRunLocalBootstrap(e.target.checked)}
                  />
                  <span className="hm-checkbox-label">
                    Run local loopback bootstrap &amp; relay server
                  </span>
                </label>

                <label className="hm-checkbox-row">
                  <input
                    type="checkbox"
                    className="hm-checkbox"
                    checked={allowLan}
                    onChange={(e) => setAllowLan(e.target.checked)}
                  />
                  <span className="hm-checkbox-label">
                    Allow private local network (RFC1918) peers
                  </span>
                </label>
              </div>
            </details>

            <div className="pt-2">
              <button type="submit" className="hm-btn is-primary" disabled={saving}>
                <Save size={14} aria-hidden="true" />
                <span>{saving ? 'Saving…' : 'Save Settings'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}

export function Appearance({ appearance, onChangeAppearance }: Pick<SettingsViewProps, 'appearance' | 'onChangeAppearance'>) {
  return (
    <div className="hm-panel">
            <h2 className="hm-section-heading mb-3">Appearance</h2>
            <div className="hm-field">
              <label htmlFor="hm-appearance-select" className="hm-label">
                Theme
              </label>
              <select
                id="hm-appearance-select"
                className="hm-select"
                value={appearance}
                onChange={(e) => onChangeAppearance(e.target.value as AppearanceMode)}
              >
                <option value="ocean-dark">Obsidian Cyan (Default)</option>
                <option value="obsidian">Studio Emerald</option>
                <option value="amethyst-night">Amethyst Night</option>
                <option value="daylight">Daylight</option>
              </select>
            </div>
          </div>
  );
}
