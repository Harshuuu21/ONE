'use client';

import { useState } from 'react';
import { FIELD, LABEL, PRIMARY_BUTTON } from '@/components/ui/controls';
import { Sheet } from '@/components/ui/sheet';
import { useAuthContext } from '@/contexts/AuthProvider';
import { AuthApi } from '@/features/authentication/services/authApi';
import { useResource } from '@/hooks/useResource';
import { errorMessage } from '@/services/api';
import { SafetyService } from '../services/community.service';
import { COMMUNITY_RULES } from './RulesSheet';

/** The name others see, the people you blocked, and the rules. */
export function CommunityProfileSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="Your community profile">
      <Profile />
    </Sheet>
  );
}

function Profile() {
  const { user, setUser } = useAuthContext();
  const blocks = useResource('blocks', SafetyService.listBlocks);
  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      setUser(await AuthApi.updateProfile({ nickname: nickname.trim() || null }));
      setMessage('Saved.');
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const unblock = async (userId: string) => {
    try {
      blocks.setData(await SafetyService.unblock(userId));
    } catch (err) {
      setMessage(errorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={save} className="space-y-3">
        <label className="block">
          <span className={LABEL}>Nickname</span>
          <input
            value={nickname}
            onChange={(e) => {
              setNickname(e.target.value);
              setMessage(null);
            }}
            placeholder="Leave empty to use your first name"
            minLength={3}
            maxLength={30}
            className={FIELD}
          />
        </label>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Other members only ever see this name. Your number, balances and spending are never shown.
        </p>
        <div className="flex items-center gap-3">
          <button disabled={saving} className={PRIMARY_BUTTON}>
            {saving ? 'Saving...' : 'Save'}
          </button>
          {message && <span className="text-sm text-muted-foreground">{message}</span>}
        </div>
      </form>

      <section>
        <h3 className={LABEL}>Blocked members</h3>
        {blocks.error && <p className="text-sm text-destructive">{blocks.error}</p>}
        {blocks.data?.length === 0 && <p className="text-sm text-muted-foreground">You have not blocked anyone.</p>}
        <ul className="divide-y divide-border">
          {blocks.data?.map((b) => (
            <li key={b.userId} className="flex min-h-12 items-center justify-between text-sm">
              {b.name}
              <button type="button" onClick={() => unblock(b.userId)} className="min-h-11 px-2 font-medium text-primary">
                Unblock
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className={LABEL}>Community rules</h3>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
          {COMMUNITY_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
