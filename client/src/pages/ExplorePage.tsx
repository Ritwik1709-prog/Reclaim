import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { ReportCard } from '../components/ReportCard';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { EmptyState, Skeleton } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { useDebounce } from '../hooks/useDebounce';
import { PublicLayout } from '../layouts/PublicLayout';
import { CAMPUS_ZONE_OPTIONS, CATEGORY_OPTIONS } from '../lib/constants';
import { reportService } from '../services/reportService';
import type { ItemCategory, ReportType } from '../types/api';

export default function ExplorePage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [type, setType] = useState<ReportType | ''>('');
  const [category, setCategory] = useState<ItemCategory | ''>('');
  const [locationZone, setLocationZone] = useState('');
  const [page, setPage] = useState(1);

  const debouncedQuery = useDebounce(searchTerm, 300);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['reports', 'public', { type, category, locationZone, q: debouncedQuery, page }],
    queryFn: () =>
      reportService.listPublic({
        type: type || undefined,
        category: category || undefined,
        locationZone: locationZone || undefined,
        q: debouncedQuery || undefined,
        page,
        limit: 12
      })
  });

  function clearFilters() {
    setSearchTerm('');
    setType('');
    setCategory('');
    setLocationZone('');
    setPage(1);
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-700">
              Public Registry
            </p>
            <h1 className="mt-1 font-serif text-3xl font-medium text-ink sm:text-4xl">
              Explore Campus Lost &amp; Found Reports
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Public listings exclude confidential verification answers and private ownership evidence.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={clearFilters}>
            Reset Filters
          </Button>
        </div>

        <div className="mt-6 grid gap-4 rounded-xl border border-border bg-surface-elevated p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Search items"
            placeholder="Headphones, Sony, wallet..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
          />
          <Select
            label="Report Type"
            value={type}
            onChange={(e) => {
              setType(e.target.value as ReportType | '');
              setPage(1);
            }}
            placeholderOption="All types"
            options={[
              { value: 'lost', label: 'Lost Items' },
              { value: 'found', label: 'Found Items' }
            ]}
          />
          <Select
            label="Category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as ItemCategory | '');
              setPage(1);
            }}
            placeholderOption="All categories"
            options={CATEGORY_OPTIONS}
          />
          <Select
            label="Campus Zone"
            value={locationZone}
            onChange={(e) => {
              setLocationZone(e.target.value);
              setPage(1);
            }}
            placeholderOption="All campus zones"
            options={CAMPUS_ZONE_OPTIONS.map((z) => ({ value: z, label: z }))}
          />
        </div>

        {isError && (
          <Alert tone="error" title="Could not load reports" className="mt-6">
            <div className="flex items-center justify-between gap-4">
              <span>{error instanceof Error ? error.message : 'Unexpected error'}</span>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                Retry
              </Button>
            </div>
          </Alert>
        )}

        {isLoading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="card-surface space-y-3 p-4">
                <Skeleton className="h-40 w-full" />
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-full" />
              </div>
            ))}
          </div>
        ) : data && data.items.length > 0 ? (
          <>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((report) => (
                <ReportCard key={report.id} report={report} />
              ))}
            </div>

            {data.pagination.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-between border-t border-border pt-4">
                <p className="text-xs text-ink-muted">
                  Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total}{' '}
                  reports)
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= data.pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="mt-8">
            <EmptyState
              icon={<Search className="h-6 w-6" />}
              title="No matching reports found"
              description="Try adjusting your search keywords, category, or campus zone filters."
              action={
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear All Filters
                </Button>
              }
            />
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
