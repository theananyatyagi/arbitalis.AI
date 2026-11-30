import { RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import type {
  AppSettings,
  ExecutionMode,
  UserAccessRole,
} from '../types/arbitalis';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onResetDemo: () => Promise<void>;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onResetDemo,
}: SettingsViewProps) {
  const [preferredMode, setPreferredMode] = useState<ExecutionMode>(
    settings.preferredMode
  );
  const [userName, setUserName] = useState(settings.activeUserName);
  const [userRole, setUserRole] = useState<UserAccessRole>(settings.activeUserRole);
  const [strictGrounding, setStrictGrounding] = useState(
    settings.strictSourceGrounding
  );
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await onUpdateSettings({
        preferredMode,
        activeUserName: userName,
        activeUserRole: userRole,
        strictSourceGrounding: strictGrounding,
      });
      setStatusMsg('Settings saved.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="pb-4 border-b border-[#DFD6C7]">
        <div className="text-xs font-semibold text-[#70262D]">
          Platform Governance &amp; Execution Engine
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#231A16] mt-1">
          Settings
        </h1>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Execution Mode */}
        <section className="bg-white border border-[#DFD6C7] rounded-sm p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#EFE9DF]">
            <h2 className="text-sm font-semibold text-[#231A16]">
              AI Orchestration Execution Mode
            </h2>
            <span className="text-xs font-mono text-[#70262D]">
              {settings.geminiConfigured
                ? 'Server AI Key Active'
                : 'Demonstration Mode Active'}
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <label className="flex items-start gap-3 p-3.5 border border-[#DFD6C7] rounded-sm cursor-pointer hover:bg-[#FBF9F5]">
              <input
                type="radio"
                name="execMode"
                checked={preferredMode === 'live_gemini'}
                disabled={!settings.geminiConfigured}
                onChange={() => setPreferredMode('live_gemini')}
                className="mt-0.5 accent-[#70262D]"
              />
              <div>
                <div className="font-semibold text-[#231A16]">
                  Live Server-Side Gemini Reasoning
                </div>
                <p className="text-[#3A302A] mt-0.5 leading-relaxed">
                  Executes multi-agent synthesis and live document analysis on the server using the environment-injected Gemini API key.{' '}
                  {!settings.geminiConfigured &&
                    '(Unavailable until GEMINI_API_KEY is configured in server secrets.)'}
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5 border border-[#DFD6C7] rounded-sm cursor-pointer hover:bg-[#FBF9F5]">
              <input
                type="radio"
                name="execMode"
                checked={preferredMode === 'demo_deterministic'}
                onChange={() => setPreferredMode('demo_deterministic')}
                className="mt-0.5 accent-[#70262D]"
              />
              <div>
                <div className="font-semibold text-[#231A16]">
                  Explicitly Labelled Demonstration Mode (Deterministic Workflow)
                </div>
                <p className="text-[#3A302A] mt-0.5 leading-relaxed">
                  Runs deterministic case-isolated RAG retrieval and grounded text extraction, clearly labelled as Demonstration Mode.
                </p>
              </div>
            </label>
          </div>
        </section>

        {/* Practitioner Identity & Role */}
        <section className="bg-white border border-[#DFD6C7] rounded-sm p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#231A16] pb-3 border-b border-[#EFE9DF]">
            Practitioner Profile &amp; Tribunal Role
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-medium text-[#231A16] mb-1">
                Practitioner Name
              </label>
              <input
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="w-full border border-[#DFD6C7] rounded-sm px-3 py-2 text-xs text-[#231A16]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#231A16] mb-1">
                Access Role
              </label>
              <select
                value={userRole}
                onChange={(e) => setUserRole(e.target.value as UserAccessRole)}
                className="w-full border border-[#DFD6C7] rounded-sm px-3 py-2 text-xs text-[#231A16]"
              >
                <option value="Presiding Arbitrator">Presiding Arbitrator</option>
                <option value="Senior Counsel">Senior Counsel</option>
                <option value="Tribunal Secretary">Tribunal Secretary</option>
              </select>
            </div>
          </div>
        </section>

        {/* Governance Safeguards */}
        <section className="bg-white border border-[#DFD6C7] rounded-sm p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-[#EFE9DF]">
            <ShieldCheck className="w-4 h-4 text-[#70262D]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#231A16]">
              Source Grounding &amp; Verification Safeguards
            </h2>
          </div>

          <label className="flex items-center justify-between gap-4 py-1 cursor-pointer text-[#3A302A]">
            <span>
              Enforce strict case-isolated source grounding (prohibit unverified citations)
            </span>
            <input
              type="checkbox"
              checked={strictGrounding}
              onChange={(e) => setStrictGrounding(e.target.checked)}
              className="w-4 h-4 accent-[#70262D]"
            />
          </label>
        </section>

        {errorMsg && (
          <div className="p-3 bg-[#FBF2F3] border border-[#70262D]/30 text-[#70262D] rounded-sm text-xs">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-sm text-xs">
            {statusMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={async () => {
              await onResetDemo();
              setStatusMsg('Demonstration workspace reset to initial state.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#DFD6C7] bg-white hover:bg-[#FBF9F5] text-xs font-medium text-[#231A16] rounded-sm cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demonstration Data</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#70262D] hover:bg-[#581D23] text-white text-xs font-medium rounded-sm cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
