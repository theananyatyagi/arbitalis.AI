import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  AgentStatus,
  VerificationStatus,
} from '../types/arbitalis';

export function VerificationLabel({ status }: { status: VerificationStatus }) {
  const styles: Record<
    VerificationStatus,
    { text: string; icon: typeof ShieldCheck }
  > = {
    'Source verified': { text: 'text-emerald-800', icon: ShieldCheck },
    'Partially supported': { text: 'text-amber-800', icon: AlertTriangle },
    'Requires verification': { text: 'text-[#231A16]', icon: ShieldAlert },
    'Conflicting evidence': { text: 'text-[#70262D]', icon: AlertCircle },
  };
  const cfg = styles[status] || styles['Requires verification'];
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${cfg.text}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function AgentStatusLabel({
  status,
  dark = false,
}: {
  status: AgentStatus;
  dark?: boolean;
}) {
  const map: Record<
    AgentStatus,
    { text: string; icon: typeof CheckCircle2; spin?: boolean }
  > = {
    Idle: {
      text: dark ? 'text-[#B8ACA0]' : 'text-[#6B5F56]',
      icon: Clock,
    },
    Processing: {
      text: dark ? 'text-[#E5B8BD]' : 'text-[#70262D]',
      icon: Loader2,
      spin: true,
    },
    Completed: {
      text: dark ? 'text-emerald-300' : 'text-emerald-800',
      icon: CheckCircle2,
    },
    'Awaiting review': {
      text: dark ? 'text-amber-300' : 'text-amber-800',
      icon: AlertTriangle,
    },
    Failed: {
      text: dark ? 'text-rose-300' : 'text-[#70262D]',
      icon: AlertCircle,
    },
  };
  const cfg = map[status] || map.Idle;
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${cfg.text}`}
    >
      <Icon
        className={`w-3.5 h-3.5 shrink-0 ${cfg.spin ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      <span>{status}</span>
    </span>
  );
}
