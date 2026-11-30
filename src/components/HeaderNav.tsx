import { Menu, Settings, X } from 'lucide-react';
import { useState } from 'react';
import type { ExecutionMode } from '../types/arbitalis';
import { ArbitalisLogo } from './ArbitalisLogo';

export type NavSection =
  | 'home'
  | 'guided-demo'
  | 'aria'
  | 'documents'
  | 'evidence-map'
  | 'legal-research'
  | 'about'
  | 'settings';

interface HeaderNavProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  executionMode: ExecutionMode;
}

const CORE_CAPABILITIES: Array<{ id: NavSection; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'guided-demo', label: 'Guided Demo' },
  { id: 'aria', label: 'ARIA Intelligence' },
  { id: 'documents', label: 'Document Intelligence' },
  { id: 'evidence-map', label: 'Evidence Mapping' },
  { id: 'legal-research', label: 'Legal Research' },
];

export function HeaderNav({
  activeSection,
  onNavigate,
  executionMode,
}: HeaderNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (section: NavSection) => {
    onNavigate(section);
    setMobileOpen(false);
  };

  return (
    <header className="bg-[#F7F3EC] border-b border-[#DFD6C7] sticky top-0 z-40">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Uploaded arbitalis.ai Brand Logo */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#70262D] rounded-sm cursor-pointer shrink-0"
        >
          <ArbitalisLogo height={38} />
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6"
        >
          {CORE_CAPABILITIES.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`text-[13px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#231A16] border-[#70262D] font-semibold'
                    : 'text-[#6B5F56] border-transparent hover:text-[#231A16]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Quiet Secondary Links & Settings */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="hidden md:flex items-center gap-4 text-[12px]">
            <button
              type="button"
              onClick={() => handleSelect('about')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeSection === 'about'
                  ? 'text-[#70262D] font-semibold'
                  : 'text-[#6B5F56] hover:text-[#231A16]'
              }`}
            >
              About Arbitalis
            </button>
            <span className="text-[#D4C9B8]" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              onClick={() => handleSelect('settings')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeSection === 'settings'
                  ? 'text-[#70262D] font-semibold'
                  : 'text-[#231A16] hover:text-[#70262D]'
              }`}
              title="Platform settings & execution mode"
            >
              <Settings className="w-3.5 h-3.5 text-[#70262D]" aria-hidden="true" />
              <span>
                {executionMode === 'live_gemini' ? 'Live AI' : 'Demo Mode'}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            className="lg:hidden p-2 text-[#6B5F56] hover:text-[#231A16] rounded-sm"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#FBF9F5] border-t border-[#DFD6C7] px-4 py-3 space-y-1">
          {[
            ...CORE_CAPABILITIES,
            { id: 'about' as NavSection, label: 'About Arbitalis' },
            { id: 'settings' as NavSection, label: 'Settings' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full text-left px-3 py-2.5 rounded-sm text-sm font-medium transition-colors ${
                activeSection === item.id
                  ? 'bg-[#231A16] text-white'
                  : 'text-[#231A16] hover:bg-[#EFE9DF]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
