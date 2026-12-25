'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Bell,
  Building2,
  ChevronRight,
  FlaskConical,
  LogOut,
  Moon,
  Radio,
  Shield,
  Sprout,
  Trophy,
  User,
  type LucideIcon,
} from 'lucide-react';
import { SceneHeader } from '@/components/common/scene-header';
import { ThemeSegmentedControl } from '@/components/common/theme-control';
import { useAuthContext } from '@/contexts/AuthProvider';
import { useResource } from '@/hooks/useResource';
import { IS_MOBILE_APP } from '@/lib/native';
import { SettingsService } from '../services/settings.service';
import { AccountForm } from './AccountForm';
import { ConnectedBanksSettings } from './ConnectedBanksSettings';
import { DemoDataSettings } from './DemoDataSettings';
import { FinancialProfileSettings } from './FinancialProfileSettings';
import { NotificationSettings } from './NotificationSettings';
import { ReputationScene } from './reputation-scene';
import { SecuritySettings } from './SecuritySettings';

interface Section {
  title: string;
  note: string;
  icon: LucideIcon;
  content: ReactNode;
  /** Only makes sense while the server runs with sample data. */
  isSandboxOnly?: boolean;
}

const SECTIONS: Section[] = [
  { title: 'Your details', note: 'Name, email, delete account', icon: User, content: <AccountForm /> },
  { title: 'About your money', note: 'Work, income and interests', icon: Sprout, content: <FinancialProfileSettings /> },
  { title: 'Banks and consent', note: 'Linked banks and what ONE may read', icon: Building2, content: <ConnectedBanksSettings /> },
  { title: 'Notifications and privacy', note: 'What ONE tells you and shows others', icon: Bell, content: <NotificationSettings /> },
  { title: 'Sign-in and security', note: IS_MOBILE_APP ? 'Where you are signed in' : 'Passkeys and signed-in devices', icon: Shield, content: <SecuritySettings /> },
  { title: 'Reputation', note: 'How your score is built', icon: Trophy, content: <ReputationScene /> },
  { title: 'Appearance', note: 'Light or dark', icon: Moon, content: <ThemeSegmentedControl /> },
  { title: 'Sample data', note: 'Made-up payments for trying ONE', icon: FlaskConical, content: <DemoDataSettings />, isSandboxOnly: true },
];

const anchor = (title: string) => `#${title.toLowerCase().replaceAll(' ', '-')}`;

const ROW = 'flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/40';

function Row({ title, note, icon: Icon }: Pick<Section, 'title' | 'note' | 'icon'>) {
  return (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
        <Icon className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{note}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </>
  );
}

export function SettingsView() {
  const [openAnchor, setOpenAnchor] = useState('');
  const setup = useResource('setup-status', SettingsService.getSetupStatus);
  const { user, logout } = useAuthContext();
  const router = useRouter();
  const open = SECTIONS.find((s) => anchor(s.title) === openAnchor);

  // Each part has its own place in the history, so the back button returns to this list
  useEffect(() => {
    const read = () => setOpenAnchor(window.location.hash);
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);

  const show = (section: Section) => {
    window.history.pushState(null, '', anchor(section.title));
    setOpenAnchor(anchor(section.title));
    window.scrollTo(0, 0);
  };

  if (open) {
    return (
      <div className="max-w-2xl">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-2 px-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Settings
        </button>
        <SceneHeader title={open.title} />
        {open.content}
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <SceneHeader title="Settings" />
      <p className="mb-5 flex items-center gap-4 rounded-3xl border border-border bg-card p-5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-lg font-semibold text-accent-foreground">
          {user?.firstName?.[0]?.toUpperCase() || 'O'}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-medium">
            {[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Add your name'}
          </span>
          <span className="block text-sm text-muted-foreground">{user?.mobileNumber}</span>
        </span>
      </p>

      <nav aria-label="Settings" className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
        <Link href="/tracking" className={ROW}>
          <Row title="Automatic tracking" note="How ONE finds your payments" icon={Radio} />
        </Link>
        {SECTIONS.filter((s) => !s.isSandboxOnly || setup.data?.isSandbox).map((section) => (
          <button key={section.title} type="button" onClick={() => show(section)} className={ROW}>
            <Row {...section} />
          </button>
        ))}
      </nav>

      <button
        type="button"
        onClick={async () => {
          await logout();
          router.push('/login');
        }}
        className="mt-4 flex min-h-12 w-full items-center gap-3 rounded-3xl border border-border bg-card px-5 text-sm font-medium text-destructive"
      >
        <LogOut className="size-4" /> Log out
      </button>
      <p className="mt-5 flex gap-5 px-2 text-sm text-muted-foreground">
        <Link href="/terms" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
          Terms
        </Link>
        <Link href="/privacy" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
          Privacy
        </Link>
      </p>
    </div>
  );
}
