'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Plus } from 'lucide-react';
import { Button, StatusBadge, SurfaceCard } from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { apiFetch } from '@/lib/api';

interface EventDetailResponse {
  event: {
    id: string;
    title: string;
    description: string;
    organizer: string;
    status: string;
  };
  competitions: Array<{
    id: string;
    title: string;
    code: string;
    status: string;
    readiness: {
      isReady: boolean;
      totalRounds: number;
      totalQuestions: number;
      totalTeams: number;
    };
  }>;
}

export default function EventDetailPage() {
  const params = useParams<{ eventId: string }>();
  const [data, setData] = useState<EventDetailResponse | null>(null);

  useEffect(() => {
    if (!params.eventId) return;
    apiFetch<EventDetailResponse>(`/api/events/${params.eventId}`).then(setData);
  }, [params.eventId]);

  return (
    <AdminShell
      title={data?.event.title ?? 'Event Detail'}
      actions={
        <Link href={`/admin/competitions/new?eventId=${params.eventId}`}>
          <Button variant="primary" size="sm" leftIcon={<Plus className="h-4 w-4" />}>
            New Competition
          </Button>
        </Link>
      }
    >
      <div className="space-y-5">
        <Link
          href="/admin/events"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Events
        </Link>

        {data && (
          <>
            <SurfaceCard level="surface" padding="md" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold">{data.event.title}</h2>
                <StatusBadge tone="success">{data.event.status}</StatusBadge>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Organizer: {data.event.organizer || '—'}
              </p>
              {data.event.description && (
                <p className="text-sm text-[var(--text-primary)]">{data.event.description}</p>
              )}
            </SurfaceCard>

            <SurfaceCard level="surface" padding="md" className="space-y-3">
              <h3 className="text-base font-semibold">
                Competitions ({data.competitions.length})
              </h3>
              {data.competitions.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  No competitions under this event yet.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {data.competitions.map((c) => (
                    <Link
                      key={c.id}
                      href={`/admin/competitions/${c.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:opacity-90"
                    >
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">
                          {c.title}{' '}
                          <span className="qa-tabular ml-2 rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-xs text-[var(--accent-primary-text)]">
                            {c.code}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--text-secondary)]">
                          {c.readiness.totalRounds} Rounds • {c.readiness.totalQuestions} Questions • {c.readiness.totalTeams} Teams
                        </div>
                      </div>
                      <StatusBadge tone={c.status === 'READY' ? 'primary' : 'neutral'}>
                        {c.status}
                      </StatusBadge>
                    </Link>
                  ))}
                </div>
              )}
            </SurfaceCard>
          </>
        )}
      </div>
    </AdminShell>
  );
}
