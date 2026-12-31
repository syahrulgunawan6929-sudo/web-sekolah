import { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, logActivity, OperationType } from '../../lib/firebase';
import { deleteInternalFile } from '../../lib/fileStorage';
import {
  generateId,
  isValidMediaUrlOrEmpty,
  isValidResourceUrl,
  sanitizeMultiline,
  sanitizeText,
} from '../../lib/validation';
import { SafeImage } from '../SafeImage';
import { FileUploadField } from '../shared/FileUploadField';
import { ResourceLinkButton } from '../shared/ResourceLinkButton';
import { SCHOOL_IMAGES } from '../../data/fallbackPublicData';
import type { Album, Book, GalleryItem, SchoolDocument, UserAccount } from '../../types/school';

// ─── Pusat Dokumen ──────────────────────────────────────────────────────────
export function DocumentsModule({
  documents,
  canManage,
  actor,
  onRefresh,
}: {
  documents: SchoolDocument[];
  canManage: boolean;
  actor: UserAccount | null;
  onRefresh: () => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [docCat, setDocCat] = useState('Akademik');
  const [description, setDescription] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [fileFormat, setFileFormat] = useState('PDF');
  const [allowedRoles, setAllowedRoles] = useState<string[]>([
    'admin', 'kepala_sekolah', 'guru', 'siswa', 'orang_tua',
  ]);
  const [err, setErr] = useState('');

  const roleFiltered = documents.filter((d) => {
    if (canManage || actor?.role === 'kepala_sekolah') return true;
    if (!d.allowedRoles || d.allowedRoles.length === 0) return true;
    return actor ? d.allowedRoles.includes(actor.role) : false;
  });

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(roleFiltered.map((d) => d.category)))],
    [roleFiltered],
  );

  const visible = roleFiltered.filter((d) => {
    const matchCat = category === 'Semua' || d.category === category;
    const matchText = `${d.title} ${d.description || ''}`.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchText;
  });

  const toggleRole = (r: string) =>
    setAllowedRoles((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !canManage) return;
    if (!isValidResourceUrl(externalUrl)) {
      setErr('Silakan unggah berkas atau masukkan tautan https:// yang valid.');
      return;
    }
    setErr('');
    const id = generateId('doc');
    try {
      await setDoc(doc(db, 'documents', id), {
        id,
        title: sanitizeText(title, 200),
        category: sanitizeText(docCat, 64),
        description: sanitizeMultiline(description, 600),
        externalUrl: externalUrl.trim(),
        fileFormat: sanitizeText(fileFormat || 'BERKAS', 16).toUpperCase(),
        allowedRoles,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid || actor.id,
      });
      await logActivity(actor, 'Tambah Dokumen', 'documents', `Menambahkan dokumen: ${title}`, id);
      setTitle('');
      setDescription('');
      setExternalUrl('');
      setFileFormat('PDF');
      setShowForm(false);
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `documents/${id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative">
            <Search className="w-4 h-4 text-[#4a5d52] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari dokumen..."
              className="pl-9 pr-3 py-2 text-xs bg-white border border-[#dde6e1] w-56"
            />
          </div>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 text-xs border ${
                category === c ? 'bg-[#0f5132] text-white border-[#0f5132]' : 'bg-white border-[#dde6e1] text-[#4a5d52]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Tambah Dokumen
          </button>
        )}
      </div>

      {canManage && showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#dde6e1] p-5 space-y-4">
          {err && <p className="text-xs text-[#7a230b] bg-[#fdf5f2] p-2 border border-[#e6c4b8]">{err}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input required placeholder="Judul dokumen" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2 text-sm border border-[#dde6e1]" />
            <input required placeholder="Kategori (mis. Akademik)" value={docCat} onChange={(e) => setDocCat(e.target.value)} className="px-3 py-2 text-sm border border-[#dde6e1]" />
          </div>
          <FileUploadField
            label="Berkas Dokumen / Tautan Eksternal"
            required
            value={externalUrl}
            onChange={(url, meta) => {
              setExternalUrl(url);
              if (meta?.fileFormat) setFileFormat(meta.fileFormat);
            }}
            module="documents"
            visibility="internal"
            actorUid={actor?.uid || actor?.id || ''}
          />
          <textarea rows={2} placeholder="Deskripsi ringkas" value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#dde6e1]" />
          <div className="flex flex-wrap gap-3 text-xs">
            <span className="font-medium text-[#111c16]">Akses Peran:</span>
            {['admin', 'kepala_sekolah', 'guru', 'siswa', 'orang_tua'].map((r) => (
              <label key={r} className="inline-flex items-center gap-1">
                <input type="checkbox" checked={allowedRoles.includes(r)} onChange={() => toggleRole(r)} />
                {r.replace('_', ' ')}
              </label>
            ))}
          </div>
          <button type="submit" className="px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold">Simpan Dokumen</button>
        </form>
      )}

      <div className="bg-white border border-[#dde6e1] divide-y divide-[#eef3f0]">
        {visible.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#4a5d52]">Tidak ada dokumen ditemukan.</p>
        ) : (
          visible.map((d) => (
            <div key={d.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#4a5d52]">
                  {d.category} · {d.fileFormat || 'PDF'} · Akses: {(d.allowedRoles || []).join(', ') || 'Semua'}
                </p>
                <h3 className="text-sm font-semibold text-[#111c16] mt-0.5">{d.title}</h3>
                {d.description && <p className="text-xs text-[#4a5d52] mt-0.5">{d.description}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <ResourceLinkButton
                  url={d.externalUrl}
                  externalLabel="Buka Tautan"
                  downloadLabel={`Unduh ${d.fileFormat || 'Berkas'}`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#e9f2ed] text-[#0f5132] text-xs font-semibold hover:bg-[#d7e8df]"
                />
                {canManage && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteDoc(doc(db, 'documents', d.id));
                      await deleteInternalFile(d.externalUrl);
                      onRefresh();
                    }}
                    className="p-1.5 border border-[#e6c4b8] text-[#7a230b]"
                    aria-label={`Hapus ${d.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ─── Perpustakaan Digital (Books) ───────────────────────────────────────────
export function DigitalLibraryModule({
  books,
  canManage,
  actor,
  onRefresh,
}: {
  books: Book[];
  canManage: boolean;
  actor: UserAccount | null;
  onRefresh: () => void;
}) {
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('Semua');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('Keislaman');
  const [year, setYear] = useState('2026');
  const [summary, setSummary] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [err, setErr] = useState('');

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(books.map((b) => b.category)))],
    [books],
  );
  const filtered = books.filter(
    (b) =>
      (cat === 'Semua' || b.category === cat) &&
      `${b.title} ${b.author}`.toLowerCase().includes(search.toLowerCase()),
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !canManage) return;
    if (!isValidResourceUrl(externalUrl)) {
      setErr('Silakan unggah berkas buku atau masukkan tautan https:// yang valid.');
      return;
    }
    if (!isValidMediaUrlOrEmpty(coverUrl)) {
      setErr('URL sampul wajib diawali https:// atau dikosongkan.');
      return;
    }
    setErr('');
    const id = generateId('book');
    try {
      await setDoc(doc(db, 'books', id), {
        id,
        title: sanitizeText(title, 200),
        author: sanitizeText(author, 120),
        category: sanitizeText(category, 64),
        year: sanitizeText(year, 10),
        summary: sanitizeMultiline(summary, 800),
        externalUrl: externalUrl.trim(),
        coverUrl: coverUrl.trim(),
        isPublic,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid || actor.id,
      });
      setTitle('');
      setAuthor('');
      setSummary('');
      setExternalUrl('');
      setCoverUrl('');
      setShowForm(false);
      onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `books/${id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative">
            <Search className="w-4 h-4 text-[#4a5d52] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari buku atau penulis..."
              className="pl-9 pr-3 py-2 text-xs bg-white border border-[#dde6e1] w-56"
            />
          </div>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-3 py-1.5 text-xs border ${
                cat === c ? 'bg-[#0f5132] text-white border-[#0f5132]' : 'bg-white border-[#dde6e1] text-[#4a5d52]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        {canManage && (
          <button type="button" onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold">
            <Plus className="w-4 h-4" /> Tambah Buku
          </button>
        )}
      </div>

      {canManage && showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#dde6e1] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {err && <p className="sm:col-span-2 text-xs text-[#7a230b] bg-[#fdf5f2] p-2 border border-[#e6c4b8]">{err}</p>}
          <input required placeholder="Judul buku" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2 text-sm border border-[#dde6e1]" />
          <input required placeholder="Penulis" value={author} onChange={(e) => setAuthor(e.target.value)} className="px-3 py-2 text-sm border border-[#dde6e1]" />
          <input required placeholder="Kategori" value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 text-sm border border-[#dde6e1]" />
          <input placeholder="Tahun terbit" value={year} onChange={(e) => setYear(e.target.value)} className="px-3 py-2 text-sm border border-[#dde6e1]" />
          <div className="sm:col-span-2">
            <FileUploadField
              label="Berkas Buku Digital / Tautan Eksternal"
              required
              value={externalUrl}
              onChange={(url) => setExternalUrl(url)}
              module="books"
              visibility={isPublic ? 'public' : 'internal'}
              actorUid={actor?.uid || actor?.id || ''}
            />
          </div>
          <input placeholder="URL sampul terkompresi (https://... opsional)" value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} className="sm:col-span-2 px-3 py-2 text-sm border border-[#dde6e1]" />
          <textarea rows={2} placeholder="Ringkasan buku" value={summary} onChange={(e) => setSummary(e.target.value)} className="sm:col-span-2 px-3 py-2 text-sm border border-[#dde6e1]" />
          <label className="inline-flex items-center gap-2 text-xs">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
            Tampilkan di halaman publik Perpustakaan
          </label>
          <div className="flex justify-end">
            <button type="submit" className="px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold">Simpan Buku</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((b) => (
          <article key={b.id} className="bg-white border border-[#dde6e1] p-4 flex flex-col">
            <p className="text-xs text-[#4a5d52] mb-1">
              {b.category} {b.year ? `· ${b.year}` : ''} {b.isPublic ? '· Publik' : '· Internal'}
            </p>
            <h3 className="font-serif text-base font-semibold text-[#111c16]">{b.title}</h3>
            <p className="text-xs text-[#0f5132] font-medium mb-2">{b.author}</p>
            <p className="text-xs text-[#4a5d52] flex-1 mb-3">{b.summary}</p>
            <div className="flex items-center justify-between">
              <ResourceLinkButton
                url={b.externalUrl}
                externalLabel="Baca / Buka Tautan"
                downloadLabel="Unduh Berkas Buku"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f5132] hover:underline"
              />
              {canManage && (
                <button
                  type="button"
                  onClick={async () => {
                    await deleteDoc(doc(db, 'books', b.id));
                    await deleteInternalFile(b.externalUrl);
                    onRefresh();
                  }}
                  className="text-xs text-[#7a230b] hover:underline"
                >
                  Hapus
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

// ─── Galeri Internal (Albums & Gallery Items) ───────────────────────────────
export function GalleryInternalModule({
  albums,
  items,
  canManage,
  actor,
  onRefresh,
}: {
  albums: Album[];
  items: GalleryItem[];
  canManage: boolean;
  actor: UserAccount | null;
  onRefresh: () => void;
}) {
  const [selectedAlbum, setSelectedAlbum] = useState('all');
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumVis, setAlbumVis] = useState<'public' | 'internal'>('internal');
  const [itemTitle, setItemTitle] = useState('');
  const [itemAlbumId, setItemAlbumId] = useState('');
  const [itemUrl, setItemUrl] = useState('');
  const [itemCaption, setItemCaption] = useState('');
  const [itemVis, setItemVis] = useState<'public' | 'internal'>('internal');
  const [err, setErr] = useState('');

  const addAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !canManage) return;
    const id = generateId('alb');
    await setDoc(doc(db, 'albums', id), {
      id,
      title: sanitizeText(albumTitle, 160),
      description: '',
      coverUrl: SCHOOL_IMAGES.quranHall,
      eventDate: new Date().toISOString().slice(0, 10),
      visibility: albumVis,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: actor.uid || actor.id,
    });
    setAlbumTitle('');
    onRefresh();
  };

  const addPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !canManage) return;
    if (!isValidMediaUrlOrEmpty(itemUrl) || !itemUrl.trim()) {
      setErr('Gunakan URL gambar eksternal terkompresi yang diawali https://.');
      return;
    }
    setErr('');
    const id = generateId('gal');
    await setDoc(doc(db, 'gallery_items', id), {
      id,
      albumId: itemAlbumId || albums[0]?.id || 'default',
      title: sanitizeText(itemTitle, 160),
      caption: sanitizeText(itemCaption, 400),
      imageUrl: itemUrl.trim(),
      visibility: itemVis,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: actor.uid || actor.id,
    });
    setItemTitle('');
    setItemUrl('');
    setItemCaption('');
    onRefresh();
  };

  const visibleItems = items.filter((i) => selectedAlbum === 'all' || i.albumId === selectedAlbum);

  return (
    <div className="space-y-6">
      {canManage && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={addAlbum} className="bg-white border border-[#dde6e1] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#111c16]">Buat Album Baru</h3>
            <input required placeholder="Nama album kegiatan" value={albumTitle} onChange={(e) => setAlbumTitle(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#dde6e1]" />
            <div className="flex items-center justify-between gap-2">
              <select value={albumVis} onChange={(e) => setAlbumVis(e.target.value as 'public' | 'internal')} className="px-3 py-1.5 text-xs border border-[#dde6e1] bg-white">
                <option value="internal">Internal Portal</option>
                <option value="public">Publik (Beranda/Galeri)</option>
              </select>
              <button type="submit" className="px-3 py-1.5 bg-[#0f5132] text-white text-xs font-semibold">Tambah Album</button>
            </div>
          </form>

          <form onSubmit={addPhoto} className="bg-white border border-[#dde6e1] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#111c16]">Tambah Foto (URL Eksternal Terkompresi)</h3>
            {err && <p className="text-xs text-[#7a230b]">{err}</p>}
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Judul foto" value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
              <select value={itemAlbumId} onChange={(e) => setItemAlbumId(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1] bg-white">
                <option value="">-- Pilih Album --</option>
                {albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
              </select>
            </div>
            <input required placeholder="URL gambar terkompresi (https://...)" value={itemUrl} onChange={(e) => setItemUrl(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#dde6e1]" />
            <div className="flex items-center gap-2">
              <input placeholder="Keterangan singkat" value={itemCaption} onChange={(e) => setItemCaption(e.target.value)} className="flex-1 px-3 py-1.5 text-xs border border-[#dde6e1]" />
              <select value={itemVis} onChange={(e) => setItemVis(e.target.value as 'public' | 'internal')} className="px-2 py-1.5 text-xs border border-[#dde6e1] bg-white">
                <option value="internal">Internal</option>
                <option value="public">Publik</option>
              </select>
              <button type="submit" className="px-3 py-1.5 bg-[#0f5132] text-white text-xs font-semibold">Simpan</button>
            </div>
          </form>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedAlbum('all')}
          className={`px-3 py-1.5 text-xs border ${selectedAlbum === 'all' ? 'bg-[#0f5132] text-white border-[#0f5132]' : 'bg-white border-[#dde6e1]'}`}
        >
          Semua Album ({items.length})
        </button>
        {albums.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setSelectedAlbum(a.id)}
            className={`px-3 py-1.5 text-xs border ${selectedAlbum === a.id ? 'bg-[#0f5132] text-white border-[#0f5132]' : 'bg-white border-[#dde6e1]'}`}
          >
            {a.title} ({a.visibility === 'public' ? 'Publik' : 'Internal'})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleItems.map((i) => (
          <figure key={i.id} className="bg-white border border-[#dde6e1] overflow-hidden">
            <div className="aspect-[4/3] bg-[#e9f2ed]">
              <SafeImage src={i.imageUrl} alt={i.title} className="w-full h-full object-cover" />
            </div>
            <figcaption className="p-3.5">
              <p className="text-[11px] text-[#4a5d52] mb-0.5">
                {i.visibility === 'public' ? 'Publik' : 'Internal'} · {i.status}
              </p>
              <p className="text-sm font-semibold text-[#111c16]">{i.title}</p>
              {i.caption && <p className="text-xs text-[#4a5d52] mt-0.5">{i.caption}</p>}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
