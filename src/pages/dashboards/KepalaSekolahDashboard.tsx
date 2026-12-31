import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  Calendar,
  ClipboardCheck,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  LayoutDashboard,
  MessageSquare,
} from 'lucide-react';
import { collection, doc, getDoc, getDocs, limit, query } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { formatIndonesianDate, formatShortDateTime } from '../../lib/validation';
import { DashboardShell, type DashboardTabItem } from '../../components/dashboard/DashboardShell';
import { AnnouncementsModule } from '../../components/dashboard/AnnouncementsModule';
import { EventsCalendarModule } from '../../components/dashboard/EventsCalendarModule';
import {
  DigitalLibraryModule,
  DocumentsModule,
  GalleryInternalModule,
} from '../../components/dashboard/DocumentsLibraryGalleryModules';
import { ForumModule } from '../../components/dashboard/ForumModule';
import { PpdbAdminModule } from '../../components/dashboard/PpdbAdminModule';
import {
  NEWS_STATUS_LABELS,
  UserRole,
  type ActivityLog,
  type Album,
  type Announcement,
  type Book,
  type GalleryItem,
  type NewsArticle,
  type PpdbReceipt,
  type PpdbRegistration,
  type SchoolDocument,
  type SchoolEvent,
  type SchoolSetting,
} from '../../types/school';

const TABS: DashboardTabItem[] = [
  { id: 'overview', label: 'Ringkasan Monitoring', icon: LayoutDashboard, group: 'Pemantauan' },
  { id: 'news', label: 'Publikasi Berita', icon: FileText, group: 'Pemantauan' },
  { id: 'announcements', label: 'Pengumuman', icon: Bell, group: 'Pemantauan' },
  { id: 'events', label: 'Agenda Sekolah', icon: Calendar, group: 'Pemantauan' },
  { id: 'ppdb', label: 'PPDB Online', icon: ClipboardCheck, group: 'Pemantauan' },
  { id: 'logs', label: 'Log Aktivitas', icon: Activity, group: 'Pemantauan' },
  { id: 'documents', label: 'Pusat Dokumen', icon: FolderOpen, group: 'Referensi' },
  { id: 'library', label: 'Perpustakaan', icon: BookOpen, group: 'Referensi' },
  { id: 'gallery', label: 'Galeri Sekolah', icon: ImageIcon, group: 'Referensi' },
  { id: 'forum', label: 'Pantau Forum', icon: MessageSquare, group: 'Referensi' },
];

export function KepalaSekolahDashboard() {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [settings, setSettings] = useState<SchoolSetting | null>(null);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [documents, setDocuments] = useState<SchoolDocument[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [ppdbRegs, setPpdbRegs] = useState<PpdbRegistration[]>([]);
  const [ppdbReceipts, setPpdbReceipts] = useState<PpdbReceipt[]>([]);

  const loadAll = useCallback(async () => {
    try {
      const [setSnap, nSnap, aSnap, eSnap, lSnap, dSnap, bSnap, albSnap, gSnap, ppdbRegSnap, ppdbRecSnap] = await Promise.all([
        getDoc(doc(db, 'settings', 'school_profile')),
        getDocs(query(collection(db, 'news'), limit(50))),
        getDocs(query(collection(db, 'announcements'), limit(50))),
        getDocs(query(collection(db, 'events'), limit(50))),
        getDocs(query(collection(db, 'activity_logs'), limit(50))),
        getDocs(query(collection(db, 'documents'), limit(50))),
        getDocs(query(collection(db, 'books'), limit(50))),
        getDocs(query(collection(db, 'albums'), limit(30))),
        getDocs(query(collection(db, 'gallery_items'), limit(50))),
        getDocs(query(collection(db, 'ppdb_registrations'), limit(100))),
        getDocs(query(collection(db, 'ppdb_receipts'), limit(100))),
      ]);
      if (setSnap.exists()) setSettings(setSnap.data() as SchoolSetting);
      setNews(nSnap.docs.map((d) => d.data() as NewsArticle));
      setAnnouncements(aSnap.docs.map((d) => d.data() as Announcement));
      setEvents(eSnap.docs.map((d) => d.data() as SchoolEvent));
      const logList = lSnap.docs.map((d) => d.data() as ActivityLog);
      logList.sort((a, b) => {
        const at = (a.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
        const bt = (b.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
        return bt - at;
      });
      setLogs(logList);
      setDocuments(dSnap.docs.map((d) => d.data() as SchoolDocument));
      setBooks(bSnap.docs.map((d) => d.data() as Book));
      setAlbums(albSnap.docs.map((d) => d.data() as Album));
      setGalleryItems(gSnap.docs.map((d) => d.data() as GalleryItem));
      setPpdbRegs(ppdbRegSnap.docs.map((d) => d.data() as PpdbRegistration));
      setPpdbReceipts(ppdbRecSnap.docs.map((d) => d.data() as PpdbReceipt));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'kepsek_dashboard');
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!profile) return null;

  return (
    <DashboardShell
      role={UserRole.KEPALA_SEKOLAH}
      tabs={TABS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      logoUrl={settings?.logoUrl}
    >
      <div className="mb-5 bg-[#f0f5f2] border border-[#c9dcd2] px-4 py-2.5 text-xs text-[#0f5132]">
        Mode Pemantauan Read-Only: Kepala Sekolah dapat memantau seluruh informasi, publikasi, dan
        aktivitas tanpa mengubah konfigurasi teknis sistem atau mengelola akun.
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Siswa Aktif', value: settings?.studentCount ?? '-' },
              { label: 'Guru & Tendik', value: settings?.teacherCount ?? '-' },
              { label: 'Berita Dipublikasikan', value: news.filter((n) => n.status === 'published').length },
              { label: 'Agenda Terjadwal', value: events.length },
            ].map((stat) => (
              <div key={stat.label} className="bg-white border border-[#dde6e1] p-4">
                <p className="font-mono text-2xl font-semibold text-[#0f5132] tabular-nums">{stat.value}</p>
                <p className="text-xs text-[#4a5d52] mt-1">{stat.label}</p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#dde6e1] p-5">
            <h2 className="font-serif text-lg font-semibold text-[#111c16] mb-2">
              {settings?.schoolName || 'SD AL MARHAMAH'}
            </h2>
            <p className="text-xs text-[#4a5d52] leading-relaxed mb-3">{settings?.vision}</p>
            <p className="text-xs text-[#4a5d52]">
              {settings?.address} · {settings?.phone}
            </p>
          </div>
        </div>
      )}

      {activeTab === 'news' && (
        <div className="bg-white border border-[#dde6e1] divide-y divide-[#eef3f0]">
          {news.map((n) => (
            <div key={n.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs text-[#4a5d52]">
                  {n.category} · {n.authorName || '-'} · {formatIndonesianDate(n.publishedAt || n.createdAt)}
                </p>
                <h3 className="font-serif text-base font-semibold text-[#111c16]">{n.title}</h3>
              </div>
              <span className="text-xs font-semibold text-[#0f5132] shrink-0">
                {NEWS_STATUS_LABELS[n.status]}
              </span>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'announcements' && (
        <AnnouncementsModule
          announcements={announcements}
          readIds={new Set()}
          canManage={false}
          canMarkRead={false}
          actor={profile}
          onRefresh={loadAll}
        />
      )}

      {activeTab === 'events' && (
        <EventsCalendarModule events={events} canManage={false} actor={profile} onRefresh={loadAll} />
      )}

      {activeTab === 'ppdb' && (
        <PpdbAdminModule
          registrations={ppdbRegs}
          receipts={ppdbReceipts}
          canManage={false}
          actor={profile}
          schoolName={settings?.schoolName}
          schoolAddress={settings?.address}
          onRefresh={loadAll}
        />
      )}

      {activeTab === 'logs' && (
        <div className="bg-white border border-[#dde6e1] divide-y divide-[#eef3f0]">
          {logs.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#4a5d52]">Belum ada aktivitas tercatat.</p>
          ) : (
            logs.map((l) => (
              <div key={l.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <div>
                  <strong className="text-[#111c16]">{l.action}</strong>
                  <span className="text-[#4a5d52]"> · {l.description}</span>
                </div>
                <span className="text-[#4a5d52] tabular-nums shrink-0">
                  {l.actorName || l.actorRole} · {formatShortDateTime(l.createdAt)}
                </span>
              </div>
            ))
          )}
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

      {activeTab === 'forum' && (
        <ForumModule forumGroup="guru" actor={profile} readOnly={true} allowGroupSwitch={true} />
      )}
    </DashboardShell>
  );
}
