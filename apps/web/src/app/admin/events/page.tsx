'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Search, Calendar, ArrowRight } from 'lucide-react';
import { Button, DrawerDialog, StatusBadge, SurfaceCard } from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { apiFetch, ApiError } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

interface EventItem {
  id: string;
  title: string;
  description: string;
  organizer: string;
  startDate: string | null;
  endDate: string | null;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  competitionCount: number;
}

export default function EventsPage() {
  const { locale } = useI18n();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [description, setDescription] = useState('');
  const [formStatus, setFormStatus] = useState<'DRAFT' | 'ACTIVE'>('ACTIVE');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (status !== 'ALL') params.set('status', status);
    const res = await apiFetch<{ events: EventItem[] }>(`/api/events?${params.toString()}`);
    setEvents(res.events);
  }, [search, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiFetch('/api/events', {
        method: 'POST',
        body: JSON.stringify({
          title,
          organizer,
          description,
          status: formStatus,
        }),
      });
      setTitle('');
      setOrganizer('');
      setDescription('');
      setDrawerOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create event');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title={locale === 'th' ? 'จัดการกิจกรรม (Events)' : 'Events'}
      actions={
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setDrawerOpen(true)}
        >
          {locale === 'th' ? 'สร้างกิจกรรมใหม่' : 'New Event'}
        </Button>
      }
    >
      <div className="space-y-4">
        <SurfaceCard level="surface" padding="sm" className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={locale === 'th' ? 'ค้นหาชื่อกิจกรรมหรือผู้จัด...' : 'Search events or organizer...'}
              className="qa-control qa-focus w-full min-h-10 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="qa-control qa-focus min-h-10 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="DRAFT">DRAFT</option>
            <option value="ARCHIVED">ARCHIVED</option>
          </select>
        </SurfaceCard>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {events.map((ev) => (
            <Link key={ev.id} href={`/admin/events/${ev.id}`} className="group block">
              <SurfaceCard
                level="surface"
                padding="md"
                className="h-full space-y-3 group-hover:border-[var(--accent-primary)] transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <Calendar className="h-4 w-4 text-[var(--accent-primary)]" />
                    <span>{ev.organizer || 'Academic Committee'}</span>
                  </div>
                  <StatusBadge
                    tone={ev.status === 'ACTIVE' ? 'success' : ev.status === 'DRAFT' ? 'warning' : 'neutral'}
                  >
                    {ev.status}
                  </StatusBadge>
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">{ev.title}</h2>
                  {ev.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                      {ev.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-xs">
                  <span className="text-[var(--text-secondary)]">
                    {ev.competitionCount} {locale === 'th' ? 'การแข่งขัน' : 'Competitions'}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary-text)]">
                    <span>{locale === 'th' ? 'ดูรายละเอียด' : 'View details'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </SurfaceCard>
            </Link>
          ))}
        </div>
      </div>

      <DrawerDialog
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={locale === 'th' ? 'สร้างกิจกรรมใหม่' : 'Create New Event'}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 text-xs text-[var(--status-danger-text)]">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Event Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Science Week 2026"
              className="qa-control qa-focus w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Organizer</label>
            <input
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
              placeholder="e.g. Faculty of Science"
              className="qa-control qa-focus w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="qa-control qa-focus w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Status</label>
            <select
              value={formStatus}
              onChange={(e) => setFormStatus(e.target.value as 'DRAFT' | 'ACTIVE')}
              className="qa-control qa-focus w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="DRAFT">DRAFT</option>
            </select>
          </div>
          <Button type="submit" variant="primary" fullWidth isLoading={saving}>
            {locale === 'th' ? 'บันทึกกิจกรรม' : 'Create Event'}
          </Button>
        </form>
      </DrawerDialog>
    </AdminShell>
  );
}
