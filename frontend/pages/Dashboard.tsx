import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';

import { useAuth } from '../App';
import {
  deleteGalleryImage,
  downloadGalleryImage,
  mockFetchGallery,
  updateGalleryImage,
} from '../services/api';
import { getAccessToken } from '../services/session';
import { GalleryQuery, GalleryResponse, ProcessedImage } from '../types';
import { Button } from '../components/Button';
import { Seo } from '../components/Seo';

const emptyGallery: GalleryResponse = {
  items: [],
  total: 0,
  page: 1,
  page_size: 8,
  pages: 1,
};

const contentTypeLabels = {
  '': 'All types',
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
};

const formatBytes = (value?: number) => {
  if (!value) return '0 KB';
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
};

const toDateTimeParam = (value: string) => {
  if (!value) return undefined;
  return new Date(`${value}T00:00:00`).toISOString();
};

const fromDateTimeParam = (value?: string) => {
  if (!value) return '';
  return value.slice(0, 10);
};

export const Dashboard: React.FC = () => {
  const { user, isLoggedIn } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [gallery, setGallery] = useState<GalleryResponse>(emptyGallery);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draftSearch, setDraftSearch] = useState(searchParams.get('search') || '');
  const [draftFrom, setDraftFrom] = useState(fromDateTimeParam(searchParams.get('created_from') || undefined));
  const [draftTo, setDraftTo] = useState(fromDateTimeParam(searchParams.get('created_to') || undefined));
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const navigate = useNavigate();

  const query = useMemo<GalleryQuery>(() => ({
    search: searchParams.get('search') || undefined,
    content_type: searchParams.get('content_type') || undefined,
    created_from: searchParams.get('created_from') || undefined,
    created_to: searchParams.get('created_to') || undefined,
    sort_by: (searchParams.get('sort_by') as GalleryQuery['sort_by']) || 'created_at',
    sort_order: (searchParams.get('sort_order') as GalleryQuery['sort_order']) || 'desc',
    page: Number(searchParams.get('page') || 1),
    page_size: Number(searchParams.get('page_size') || 8),
  }), [searchParams]);

  const writeQuery = (next: GalleryQuery) => {
    const merged = { ...query, ...next };
    const params = new URLSearchParams();

    if (merged.search) params.set('search', merged.search);
    if (merged.content_type) params.set('content_type', merged.content_type);
    if (merged.created_from) params.set('created_from', merged.created_from);
    if (merged.created_to) params.set('created_to', merged.created_to);
    if (merged.sort_by && merged.sort_by !== 'created_at') params.set('sort_by', merged.sort_by);
    if (merged.sort_order && merged.sort_order !== 'desc') params.set('sort_order', merged.sort_order);
    if (merged.page && merged.page !== 1) params.set('page', String(merged.page));
    if (merged.page_size && merged.page_size !== 8) params.set('page_size', String(merged.page_size));

    setSearchParams(params);
  };

  useEffect(() => {
    setDraftSearch(searchParams.get('search') || '');
    setDraftFrom(fromDateTimeParam(searchParams.get('created_from') || undefined));
    setDraftTo(fromDateTimeParam(searchParams.get('created_to') || undefined));
  }, [searchParams]);

  useEffect(() => {
    if (!isLoggedIn) {
      const token = getAccessToken();
      if (!token) navigate('/auth');
      return;
    }

    const loadImages = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await mockFetchGallery(query);
        setGallery(data);
      } catch (e) {
        console.error('Error loading gallery:', e);
        setError('Could not load gallery. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    loadImages();
  }, [isLoggedIn, navigate, query]);

  const submitFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    writeQuery({
      search: draftSearch.trim() || undefined,
      created_from: toDateTimeParam(draftFrom),
      created_to: draftTo ? new Date(`${draftTo}T23:59:59`).toISOString() : undefined,
      page: 1,
    });
  };

  const clearFilters = () => {
    setDraftSearch('');
    setDraftFrom('');
    setDraftTo('');
    writeQuery({
      search: undefined,
      content_type: undefined,
      created_from: undefined,
      created_to: undefined,
      sort_by: 'created_at',
      sort_order: 'desc',
      page: 1,
      page_size: 8,
    });
  };

  const startEdit = (image: ProcessedImage) => {
    setEditingId(image.id);
    setTitleDraft(image.title || image.original_filename);
  };

  const saveTitle = async (image: ProcessedImage) => {
    const nextTitle = titleDraft.trim();
    if (!nextTitle) return;
    const updated = await updateGalleryImage(image.id, nextTitle);
    setGallery((current) => ({
      ...current,
      items: current.items.map((item) => item.id === image.id ? updated : item),
    }));
    setEditingId(null);
  };

  const removeImage = async (image: ProcessedImage) => {
    const confirmed = window.confirm(`Delete "${image.title || image.original_filename}"?`);
    if (!confirmed) return;

    await deleteGalleryImage(image.id);
    setGallery((current) => ({
      ...current,
      total: Math.max(0, current.total - 1),
      items: current.items.filter((item) => item.id !== image.id),
    }));
  };

  const toggleSortOrder = () => {
    writeQuery({
      sort_order: query.sort_order === 'desc' ? 'asc' : 'desc',
      page: 1,
    });
  };

  return (
    <div className="min-h-screen py-10 px-6 md:px-12 max-w-7xl mx-auto w-full">
      <Seo
        title="Private Gallery | Nullify"
        description="Review, filter, edit, download, and delete your protected Nullify image history."
        canonicalPath="/dashboard"
        robots="noindex,nofollow"
      />

      <div className="flex flex-col gap-6 mb-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-widest text-teal-400 mb-2">Private gallery</p>
            <h1 className="text-3xl md:text-4xl font-bold text-white">
              {user?.email || 'Account'}
            </h1>
          </div>
          <div className="text-gray-400 text-sm">
            {gallery.total} saved {gallery.total === 1 ? 'image' : 'images'}
          </div>
        </div>

        <form
          onSubmit={submitFilters}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-navy-800/60 border border-white/10 rounded-lg p-4"
        >
          <label className="md:col-span-4">
            <span className="block text-xs text-gray-400 mb-1">Search</span>
            <div className="relative">
              <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={draftSearch}
                onChange={(event) => setDraftSearch(event.target.value)}
                className="w-full bg-navy-900 border border-white/10 rounded px-9 py-2 text-white outline-none focus:border-teal-400"
                placeholder="Filename or title"
              />
            </div>
          </label>

          <label className="md:col-span-2">
            <span className="block text-xs text-gray-400 mb-1">Type</span>
            <select
              value={query.content_type || ''}
              onChange={(event) => writeQuery({ content_type: event.target.value || undefined, page: 1 })}
              className="w-full bg-navy-900 border border-white/10 rounded px-3 py-2 text-white outline-none focus:border-teal-400"
            >
              {Object.entries(contentTypeLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <label className="md:col-span-2">
            <span className="block text-xs text-gray-400 mb-1">From</span>
            <input
              type="date"
              value={draftFrom}
              onChange={(event) => setDraftFrom(event.target.value)}
              className="w-full bg-navy-900 border border-white/10 rounded px-3 py-2 text-white outline-none focus:border-teal-400"
            />
          </label>

          <label className="md:col-span-2">
            <span className="block text-xs text-gray-400 mb-1">To</span>
            <input
              type="date"
              value={draftTo}
              onChange={(event) => setDraftTo(event.target.value)}
              className="w-full bg-navy-900 border border-white/10 rounded px-3 py-2 text-white outline-none focus:border-teal-400"
            />
          </label>

          <div className="md:col-span-2 flex items-end gap-2">
            <Button type="submit" className="!px-4 w-full">
              <Search className="w-4 h-4" />
            </Button>
            <Button type="button" variant="outline" className="!px-3" onClick={clearFilters} aria-label="Clear filters">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <select
              value={query.sort_by}
              onChange={(event) => writeQuery({ sort_by: event.target.value as GalleryQuery['sort_by'], page: 1 })}
              className="bg-navy-800 border border-white/10 rounded px-3 py-2 text-white text-sm outline-none focus:border-teal-400"
            >
              <option value="created_at">Date</option>
              <option value="title">Title</option>
              <option value="original_filename">Filename</option>
              <option value="file_size_bytes">Size</option>
            </select>
            <Button type="button" variant="outline" className="!px-3 !py-2 text-sm" onClick={toggleSortOrder}>
              <ArrowUpDown className="w-4 h-4" />
              {query.sort_order === 'desc' ? 'Desc' : 'Asc'}
            </Button>
          </div>

          <select
            value={query.page_size}
            onChange={(event) => writeQuery({ page_size: Number(event.target.value), page: 1 })}
            className="bg-navy-800 border border-white/10 rounded px-3 py-2 text-white text-sm outline-none focus:border-teal-400"
            aria-label="Page size"
          >
            <option value={4}>4 per page</option>
            <option value={8}>8 per page</option>
            <option value={12}>12 per page</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-teal-400" />
        </div>
      ) : error ? (
        <div className="text-red-200 bg-red-950/40 border border-red-500/30 p-6 rounded-lg">
          {error}
        </div>
      ) : gallery.items.length === 0 ? (
        <div className="text-gray-400 text-center text-lg bg-navy-800/50 p-12 rounded-lg border border-white/5">
          Gallery is empty. Upload some photos on the home page.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {gallery.items.map((image) => (
            <div key={image.id} className="bg-navy-800/70 rounded-lg overflow-hidden border border-white/10">
              <div className="relative aspect-square bg-navy-900">
                <img
                  src={image.processed_file_path}
                  alt={image.title || image.original_filename}
                  className="w-full h-full object-cover"
                  onError={(event) => {
                    (event.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>

              <div className="p-4 space-y-3">
                {editingId === image.id ? (
                  <div className="flex gap-2">
                    <input
                      value={titleDraft}
                      onChange={(event) => setTitleDraft(event.target.value)}
                      maxLength={120}
                      className="min-w-0 flex-1 bg-navy-900 border border-white/10 rounded px-3 py-2 text-white outline-none focus:border-teal-400"
                      aria-label="Image title"
                    />
                    <Button type="button" className="!px-3" onClick={() => saveTitle(image)} aria-label="Save title">
                      <Save className="w-4 h-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-white font-semibold truncate">
                        {image.title || image.original_filename}
                      </h2>
                      <p className="text-xs text-gray-500 truncate">{image.original_filename}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startEdit(image)}
                      className="text-gray-400 hover:text-teal-400 p-1"
                      aria-label="Edit title"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(image.created_at).toLocaleDateString()}
                  </span>
                  <span>{formatBytes(image.file_size_bytes)}</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant="outline" className="!px-3" onClick={() => downloadGalleryImage(image)}>
                    <Download className="w-4 h-4" />
                    Save
                  </Button>
                  <Button type="button" variant="outline" className="!px-3 !text-red-200" onClick={() => removeImage(image)}>
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && gallery.pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-8">
          <Button
            type="button"
            variant="outline"
            disabled={gallery.page <= 1}
            onClick={() => writeQuery({ page: gallery.page - 1 })}
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-gray-300 text-sm">
            Page {gallery.page} of {gallery.pages}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={gallery.page >= gallery.pages}
            onClick={() => writeQuery({ page: gallery.page + 1 })}
            aria-label="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
};
