import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  ClipboardList,
  FileText,
  FolderOpen,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  MessageSquare,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError, logActivity, OperationType } from '../../lib/firebase';
import {
  generateId,
  isValidResourceUrl,
  isValidResourceUrlOrEmpty,
  sanitizeMultiline,
  sanitizeText,
  slugify,
} from '../../lib/validation';
import { DashboardShell, type DashboardTabItem } from '../../components/dashboard/DashboardShell';
import { AnnouncementsModule } from '../../components/dashboard/AnnouncementsModule';
import { EventsCalendarModule } from '../../components/dashboard/EventsCalendarModule';
import {
  DigitalLibraryModule,
  DocumentsModule,
  GalleryInternalModule,
} from '../../components/dashboard/DocumentsLibraryGalleryModules';
import { ForumModule } from '../../components/dashboard/ForumModule';
import { GuruServiceView } from '../../components/dashboard/ServicesModules';
import { FileUploadField } from '../../components/shared/FileUploadField';
import { ResourceLinkButton } from '../../components/shared/ResourceLinkButton';
import {
  NEWS_STATUS_LABELS,
  UserRole,
  type Album,
  type Announcement,
  type AnnouncementRead,
  type Assignment,
  type Book,
  type GalleryItem,
  type LearningMaterial,
  type NewsArticle,
  type SchoolClass,
  type SchoolDocument,
  type SchoolEvent,
  type Submission,
} from '../../types/school';

const TABS: DashboardTabItem[] = [
  { id: 'overview', label: 'Ringkasan Kelas', icon: LayoutDashboard, group: 'Utama' },
  { id: 'announcements', label: 'Pengumuman', icon: Bell, group: 'Utama' },
  { id: 'events', label: 'Agenda Sekolah', icon: Calendar, group: 'Utama' },
  { id: 'materials', label: 'Materi Ajar', icon: BookOpen, group: 'E-Learning Sederhana' },
  { id: 'assignments', label: 'Tugas & Pengumpulan', icon: ClipboardList, group: 'E-Learning Sederhana' },
  { id: 'news', label: 'Pengajuan Berita', icon: FileText, group: 'Publikasi & Dokumen' },
  { id: 'documents', label: 'Pusat Dokumen', icon: FolderOpen, group: 'Publikasi & Dokumen' },
  { id: 'library', label: 'Perpustakaan', icon: BookOpen, group: 'Layanan' },
  { id: 'gallery', label: 'Galeri Internal', icon: ImageIcon, group: 'Layanan' },
  { id: 'forum', label: 'Forum Guru', icon: MessageSquare, group: 'Layanan' },
  { id: 'service', label: 'Layanan Guru', icon: HelpCircle, group: 'Layanan' },
];

export function GuruDashboard() {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [documents, setDocuments] = useState<SchoolDocument[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [myNews, setMyNews] = useState<NewsArticle[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);

  // Forms
  const [matTitle, setMatTitle] = useState('');
  const [matClassId, setMatClassId] = useState('');
  const [matSubject, setMatSubject] = useState('');
  const [matType, setMatType] = useState<'pdf' | 'video' | 'tautan' | 'berkas'>('pdf');
  const [matUrl, setMatUrl] = useState('');
  const [matDesc, setMatDesc] = useState('');

  const [asgTitle, setAsgTitle] = useState('');
  const [asgClassId, setAsgClassId] = useState('');
  const [asgSubject, setAsgSubject] = useState('');
  const [asgDue, setAsgDue] = useState('2027-01-20');
  const [asgRef, setAsgRef] = useState('');
  const [asgInstr, setAsgInstr] = useState('');

  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, string>>({});

  const [newsTitle, setNewsTitle] = useState('');
  const [newsCategory, setNewsCategory] = useState('Kegiatan');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [formMsg, setFormMsg] = useState('');

  const uid = profile?.uid || profile?.id || '';

  const loadAll = useCallback(async () => {
    if (!uid) return;
    try {
      const [
        cSnap, aSnap, rSnap, eSnap, dSnap, mSnap, asgSnap, subSnap, nSnap, bSnap, albSnap, gSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'classes'), limit(30))),
        getDocs(query(collection(db, 'announcements'), limit(50))),
        getDocs(query(collection(db, 'announcement_reads'), where('userUid', '==', uid), limit(100))),
        getDocs(query(collection(db, 'events'), limit(50))),
        getDocs(
          query(
            collection(db, 'documents'),
            where('status', '==', 'active'),
            where('allowedRoles', 'array-contains', 'guru'),
            limit(50),
          ),
        ),
        getDocs(query(collection(db, 'materials'), limit(60))),
        getDocs(query(collection(db, 'assignments'), limit(60))),
        getDocs(query(collection(db, 'submissions'), limit(100))),
        getDocs(query(collection(db, 'news'), where('authorUid', '==', uid), limit(30))),
        getDocs(query(collection(db, 'books'), limit(50))),
        getDocs(query(collection(db, 'albums'), limit(30))),
        getDocs(query(collection(db, 'gallery_items'), limit(50))),
      ]);
      setClasses(cSnap.docs.map((d) => d.data() as SchoolClass));
      setAnnouncements(aSnap.docs.map((d) => d.data() as Announcement));
      setReadIds(new Set(rSnap.docs.map((d) => (d.data() as AnnouncementRead).announcementId)));
      setEvents(eSnap.docs.map((d) => d.data() as SchoolEvent));
      setDocuments(dSnap.docs.map((d) => d.data() as SchoolDocument));
      setMaterials(mSnap.docs.map((d) => d.data() as LearningMaterial));
      setAssignments(asgSnap.docs.map((d) => d.data() as Assignment));
      setSubmissions(subSnap.docs.map((d) => d.data() as Submission));
      setMyNews(nSnap.docs.map((d) => d.data() as NewsArticle));
      setBooks(bSnap.docs.map((d) => d.data() as Book));
      setAlbums(albSnap.docs.map((d) => d.data() as Album));
      setGalleryItems(gSnap.docs.map((d) => d.data() as GalleryItem));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'guru_dashboard');
    }
  }, [uid]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!profile) return null;

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidResourceUrl(matUrl)) {
      setFormMsg('Silakan unggah berkas materi atau masukkan tautan https:// yang valid.');
      return;
    }
    const id = generateId('mat');
    const cls = classes.find((c) => c.id === matClassId);
    await setDoc(doc(db, 'materials', id), {
      id,
      title: sanitizeText(matTitle, 200),
      description: sanitizeMultiline(matDesc, 1000),
      classId: matClassId || classes[0]?.id || 'cls_4a',
      className: cls?.name || '',
      subjectName: sanitizeText(matSubject, 120),
      materialType: matType,
      externalUrl: matUrl.trim(),
      teacherUid: uid,
      teacherName: profile.displayName,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: uid,
    });
    await logActivity(profile, 'Tambah Materi', 'materials', `Menambahkan materi: ${matTitle}`, id);
    setMatTitle('');
    setMatUrl('');
    setMatDesc('');
    setFormMsg('Materi berhasil ditambahkan.');
    void loadAll();
  };

  const handleAddAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidResourceUrlOrEmpty(asgRef)) {
      setFormMsg('Panduan tugas wajib berupa berkas terunggah atau tautan https:// yang valid.');
      return;
    }
    const id = generateId('asg');
    const cls = classes.find((c) => c.id === asgClassId);
    await setDoc(doc(db, 'assignments', id), {
      id,
      title: sanitizeText(asgTitle, 200),
      instructions: sanitizeMultiline(asgInstr, 2000),
      classId: asgClassId || classes[0]?.id || 'cls_4a',
      className: cls?.name || '',
      subjectName: sanitizeText(asgSubject, 120),
      dueDate: asgDue,
      referenceUrl: asgRef.trim(),
      teacherUid: uid,
      teacherName: profile.displayName,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: uid,
    });
    await logActivity(profile, 'Buat Tugas', 'assignments', `Membuat tugas: ${asgTitle}`, id);
    setAsgTitle('');
    setAsgInstr('');
    setAsgRef('');
    setFormMsg('Tugas baru berhasil dibuat.');
    void loadAll();
  };

  const handleSendFeedback = async (sub: Submission) => {
    const fb = sanitizeMultiline(feedbackDraft[sub.id] || '', 1000);
    if (!fb) return;
    await updateDoc(doc(db, 'submissions', sub.id), {
      feedback: fb,
      reviewedBy: uid,
      status: 'reviewed',
      updatedAt: serverTimestamp(),
    });
    setFormMsg(`Umpan balik terkirim untuk ${sub.studentName}.`);
    void loadAll();
  };

  const handleSubmitNews = async (status: 'draft' | 'pending_approval') => {
    if (!newsTitle.trim() || !newsContent.trim()) return;
    const id = generateId('news');
    await setDoc(doc(db, 'news', id), {
      id,
      title: sanitizeText(newsTitle, 200),
      slug: slugify(newsTitle),
      category: sanitizeText(newsCategory, 64),
      summary: sanitizeText(newsSummary || newsContent.slice(0, 180), 500),
      content: sanitizeMultiline(newsContent, 8000),
      coverUrl: '',
      authorName: profile.displayName,
      authorUid: uid,
      revisionNote: '',
      publishedAt: '',
      status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: uid,
    });
    setNewsTitle('');
    setNewsSummary('');
    setNewsContent('');
    setFormMsg(
      status === 'draft'
        ? 'Draf berita disimpan.'
        : 'Berita diajukan ke Admin untuk ditinjau dan disetujui.',
    );
    void loadAll();
  };

  const handleResubmitNews = async (n: NewsArticle) => {
    await updateDoc(doc(db, 'news', n.id), {
      status: 'pending_approval',
      updatedAt: serverTimestamp(),
    });
    setFormMsg(`Berita "${n.title}" diajukan kembali ke Admin.`);
    void loadAll();
  };

  return (
    <DashboardShell role={UserRole.GURU} tabs={TABS} activeTab={activeTab} onSelectTab={setActiveTab}>
      {formMsg && (
        <div className="mb-4 px-3 py-2 bg-[#e9f2ed] border border-[#c9dcd2] text-xs text-[#0f5132]">
          {formMsg}
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Kelas Aktif', value: classes.length },
              { label: 'Materi Tautan', value: materials.length },
              { label: 'Tugas Dibuat', value: assignments.length },
              { label: 'Pengumpulan Masuk', value: submissions.length },
            ].map((s) => (
              <div key={s.label} className="bg-white border border-[#dde6e1] p-4">
                <p className="font-mono text-2xl font-semibold text-[#0f5132] tabular-nums">{s.value}</p>
                <p className="text-xs text-[#4a5d52] mt-1">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#dde6e1] divide-y divide-[#eef3f0]">
            <div className="px-5 py-3 bg-[#f0f5f2] text-xs font-semibold">Daftar Kelas</div>
            {classes.map((c) => (
              <div key={c.id} className="px-5 py-3 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <p className="font-semibold text-[#111c16]">{c.name}</p>
                  <p className="text-xs text-[#4a5d52]">Wali: {c.homeroomTeacherName || '-'}</p>
                </div>
                <p className="text-xs text-[#4a5d52] max-w-md">{c.scheduleSummary}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'announcements' && (
        <AnnouncementsModule
          announcements={announcements}
          readIds={readIds}
          canManage={false}
          canMarkRead={true}
          actor={profile}
          onRefresh={loadAll}
        />
      )}

      {activeTab === 'events' && (
        <EventsCalendarModule events={events} canManage={false} actor={profile} onRefresh={loadAll} />
      )}

      {activeTab === 'materials' && (
        <div className="space-y-5">
          <form onSubmit={handleAddMaterial} className="bg-white border border-[#dde6e1] p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Judul materi" value={matTitle} onChange={(e) => setMatTitle(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
            <select required value={matClassId} onChange={(e) => setMatClassId(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1] bg-white">
              <option value="">-- Pilih Kelas --</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input placeholder="Mata pelajaran" value={matSubject} onChange={(e) => setMatSubject(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
            <select value={matType} onChange={(e) => setMatType(e.target.value as 'pdf' | 'video' | 'tautan' | 'berkas')} className="px-3 py-2 text-xs border border-[#dde6e1] bg-white">
              <option value="pdf">PDF / Modul</option>
              <option value="berkas">Berkas Umum (Office/ZIP/Gambar)</option>
              <option value="video">Video Pembelajaran</option>
              <option value="tautan">Tautan Web Edukasi</option>
            </select>
            <div className="sm:col-span-2">
              <FileUploadField
                label="Berkas Materi / Tautan Eksternal"
                required
                value={matUrl}
                onChange={(url) => setMatUrl(url)}
                module="materials"
                visibility="internal"
                actorUid={uid}
              />
            </div>
            <textarea rows={2} placeholder="Deskripsi singkat" value={matDesc} onChange={(e) => setMatDesc(e.target.value)} className="sm:col-span-2 px-3 py-2 text-xs border border-[#dde6e1]" />
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" className="px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold">Bagikan Materi</button>
            </div>
          </form>

          <div className="bg-white border border-[#dde6e1] divide-y divide-[#eef3f0]">
            {materials.map((m) => (
              <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-[#4a5d52]">
                    {m.className || m.classId} · {m.subjectName || 'Umum'} · {m.materialType.toUpperCase()}
                  </p>
                  <h3 className="text-sm font-semibold text-[#111c16]">{m.title}</h3>
                  {m.description && <p className="text-xs text-[#4a5d52]">{m.description}</p>}
                </div>
                <ResourceLinkButton
                  url={m.externalUrl}
                  externalLabel="Buka Tautan"
                  downloadLabel="Unduh Berkas"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f5132] shrink-0 hover:underline"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'assignments' && (
        <div className="space-y-6">
          <form onSubmit={handleAddAssignment} className="bg-white border border-[#dde6e1] p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <h2 className="sm:col-span-2 font-serif text-base font-semibold text-[#111c16]">Buat Tugas Baru</h2>
            <input required placeholder="Judul tugas" value={asgTitle} onChange={(e) => setAsgTitle(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
            <select required value={asgClassId} onChange={(e) => setAsgClassId(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1] bg-white">
              <option value="">-- Pilih Kelas --</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input placeholder="Mata pelajaran" value={asgSubject} onChange={(e) => setAsgSubject(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
            <input type="date" required value={asgDue} onChange={(e) => setAsgDue(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
            <div className="sm:col-span-2">
              <FileUploadField
                label="Berkas Panduan Tugas / Tautan Eksternal"
                value={asgRef}
                onChange={(url) => setAsgRef(url)}
                module="assignments"
                visibility="internal"
                actorUid={uid}
              />
            </div>
            <textarea required rows={2} placeholder="Instruksi tugas untuk siswa..." value={asgInstr} onChange={(e) => setAsgInstr(e.target.value)} className="sm:col-span-2 px-3 py-2 text-xs border border-[#dde6e1]" />
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" className="px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold">Simpan Tugas</button>
            </div>
          </form>

          <div className="bg-white border border-[#dde6e1] divide-y divide-[#eef3f0]">
            <div className="px-5 py-3 bg-[#f0f5f2] text-xs font-semibold">
              Pengumpulan Tugas Siswa ({submissions.length})
            </div>
            {submissions.length === 0 ? (
              <p className="p-6 text-xs text-[#4a5d52] text-center">Belum ada pengumpulan siswa masuk.</p>
            ) : (
              submissions.map((sub) => (
                <div key={sub.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#111c16]">
                      {sub.studentName} · {sub.assignmentTitle || sub.assignmentId}
                    </span>
                    <span className={sub.status === 'reviewed' ? 'text-[#0f5132] font-semibold' : 'text-[#8a3b08]'}>
                      {sub.status === 'reviewed' ? 'Sudah Diberi Umpan Balik' : 'Menunggu Tinjauan'}
                    </span>
                  </div>
                  {sub.answerText && <p className="text-xs text-[#28382f]">{sub.answerText}</p>}
                  {sub.externalUrl && (
                    <ResourceLinkButton
                      url={sub.externalUrl}
                      externalLabel="Lihat Tautan Tugas"
                      downloadLabel="Unduh Berkas Tugas"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f5132] hover:underline"
                    />
                  )}
                  <div className="flex gap-2 pt-1">
                    <input
                      placeholder="Tuliskan umpan balik / apresiasi guru..."
                      value={feedbackDraft[sub.id] ?? sub.feedback ?? ''}
                      onChange={(e) => setFeedbackDraft((p) => ({ ...p, [sub.id]: e.target.value }))}
                      className="flex-1 px-3 py-1.5 text-xs border border-[#dde6e1]"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendFeedback(sub)}
                      className="px-3 py-1.5 bg-[#0f5132] text-white text-xs font-semibold shrink-0"
                    >
                      Kirim Umpan Balik
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'news' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#dde6e1] p-5 space-y-3">
            <h2 className="font-serif text-base font-semibold text-[#111c16]">Ajukan Draf Berita Sekolah</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input placeholder="Judul berita" value={newsTitle} onChange={(e) => setNewsTitle(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
              <input placeholder="Kategori" value={newsCategory} onChange={(e) => setNewsCategory(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
            </div>
            <input placeholder="Ringkasan singkat" value={newsSummary} onChange={(e) => setNewsSummary(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#dde6e1]" />
            <textarea rows={4} placeholder="Isi lengkap berita..." value={newsContent} onChange={(e) => setNewsContent(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#dde6e1]" />
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => handleSubmitNews('draft')} className="px-3 py-2 border border-[#dde6e1] text-xs font-medium">
                Simpan Draf
              </button>
              <button type="button" onClick={() => handleSubmitNews('pending_approval')} className="px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold">
                Ajukan Persetujuan Admin
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#dde6e1] divide-y divide-[#eef3f0]">
            {myNews.length === 0 ? (
              <p className="p-6 text-xs text-[#4a5d52] text-center">Anda belum menulis draf berita.</p>
            ) : (
              myNews.map((n) => (
                <div key={n.id} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#111c16]">{n.title}</h3>
                    <span className="text-xs font-semibold text-[#0f5132]">{NEWS_STATUS_LABELS[n.status]}</span>
                  </div>
                  {n.revisionNote && (
                    <p className="text-xs text-[#7a230b] bg-[#fdf5f2] border border-[#e6c4b8] p-2">
                      Catatan Revisi Admin: {n.revisionNote}
                    </p>
                  )}
                  {(n.status === 'draft' || n.status === 'revision_requested') && (
                    <button
                      type="button"
                      onClick={() => handleResubmitNews(n)}
                      className="text-xs font-semibold text-[#0f5132] hover:underline"
                    >
                      Ajukan Ulang ke Admin
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'documents' && (
        <DocumentsModule documents={documents} canManage={false} actor={profile} onRefresh={loadAll} />
      )}
      {activeTab === 'library' && (
        <DigitalLibraryModule books={books} canManage={false} actor={profile} onRefresh={loadAll} />
      )}
      {activeTab === 'gallery' && (
        <GalleryInternalModule albums={albums} items={galleryItems} canManage={false} actor={profile} onRefresh={loadAll} />
      )}
      {activeTab === 'forum' && <ForumModule forumGroup="guru" actor={profile} />}
      {activeTab === 'service' && <GuruServiceView />}
    </DashboardShell>
  );
}
