'use client';

import { Trophy, Award } from 'lucide-react';
import type { LeaderboardData } from '../types';

export function LeaderboardSection({ data }: { data: LeaderboardData }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-2xl border border-primary/40 bg-primary/5 p-4">
        <Trophy className="size-5 text-primary shrink-0" />
        <div>
          <p className="font-medium text-primary">
            Rank #{data.myRank}{data.myPercentile <= 50 && ` · Top ${data.myPercentile}% of your community`}
          </p>
          <p className="text-sm text-muted-foreground">
            Your reputation score ({data.myScore}) grows as you help others and finish your goals.
          </p>
        </div>
      </div>

      <div className="rounded-3xl border border-border bg-card p-6">
        <h3 className="mb-4 font-serif text-lg font-medium">Top Community Contributors</h3>
        <div className="space-y-3">
          {data.entries.map((member) => (
            <div
              key={member.id}
              className={`flex items-center justify-between rounded-2xl px-4 py-3 border transition-colors ${
                member.isCurrentUser
                  ? 'border-primary/40 bg-primary/5'
                  : 'border-transparent border-b-border/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex size-8 items-center justify-center rounded-full text-sm font-semibold ${
                    member.rank <= 3
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-secondary-foreground'
                  }`}
                >
                  #{member.rank}
                </div>
                <div>
                  <p className="font-medium text-foreground">{member.name}</p>
                  <p className="text-xs text-muted-foreground">{member.title}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                {member.badges ? (
                  <span className="hidden sm:inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Award className="size-3.5 text-primary" />
                    {member.badges}
                  </span>
                ) : null}
                <span className="font-mono text-lg font-semibold tabular-nums text-primary">
                  {member.score}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
