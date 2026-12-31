import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  Calendar,
  ClipboardCheck,
  FileText,
  Flag,
  FolderOpen,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError, logActivity, OperationType } from '../../lib/firebase';
import { clearDemoData, hasDemoData } from '../../lib/seedDemoData';
import {
  emailToWhitelistId,
  formatShortDateTime,
  generateId,
  isInternalFileUrl,
  isValidMediaUrlOrEmpty,
  parentStudentLinkId,
  sanitizeMultiline,
  sanitizeText,
} from '../../lib/validation';
import { deleteInternalFile } from '../../lib/fileStorage';
import { DashboardShell, type DashboardTabItem } from '../../components/dashboard/DashboardShell';
import { AnnouncementsModule } from '../../components/dashboard/AnnouncementsModule';
import { EventsCalendarModule } from '../../components/dashboard/EventsCalendarModule';
import {
  DigitalLibraryModule,
  DocumentsModule,
  GalleryInternalModule,
} from '../../components/dashboard/DocumentsLibraryGalleryModules';
import { ForumModerationModule, ForumModule } from '../../components/dashboard/ForumModule';
import { PpdbAdminModule } from '../../components/dashboard/PpdbAdminModule';
import { FileUploadField } from '../../components/shared/FileUploadField';
import { SchoolEmblem } from '../../components/PublicLayout';
import { SafeImage } from '../../components/SafeImage';
import {
  NEWS_STATUS_LABELS,
  UserRole,
  type ActivityLog,
  type Album,
  type Announcement,
  type Book,
  type FeaturedProgram,
  type ForumReport,
  type GalleryItem,
  type NewsArticle,
  type NewsStatus,
  type ParentProfile,
  type ParentStudentLink,
  type PpdbReceipt,
  type PpdbRegistration,
  type SchoolClass,
  type SchoolDocument,
  type SchoolEvent,
  type SchoolSetting,
  type Student,
  type Subject,
  type Teacher,
  type UserAccount,
} from '../../types/school';

const TABS: DashboardTabItem[] = [
  { id: 'overview', label: 'Ringkasan & Log', icon: LayoutDashboard, group: 'Utama' },
  { id: 'users', label: 'Akun Whitelist', icon: UserCheck, group: 'Manajemen Data' },
  { id: 'academic', label: 'Guru, Siswa & Kelas', icon: Users, group: 'Manajemen Data' },
  { id: 'relations', label: 'Relasi Orang Tua-Anak', icon: Link2, group: 'Manajemen Data' },
  { id: 'settings', label: 'Profil Sekolah', icon: Settings, group: 'Manajemen Data' },
  { id: 'news', label: 'Persetujuan Berita', icon: FileText, group: 'Konten & Agenda' },
  { id: 'announcements', label: 'Pengumuman', icon: Bell, group: 'Konten & Agenda' },
  { id: 'events', label: 'Agenda Sekolah', icon: Calendar, group: 'Konten & Agenda' },
  { id: 'documents', label: 'Pusat Dokumen', icon: FolderOpen, group: 'Konten & Agenda' },
  { id: 'ppdb', label: 'PPDB Online', icon: ClipboardCheck, group: 'Konten & Agenda' },
  { id: 'library', label: 'Perpustakaan Digital', icon: BookOpen, group: 'Rilis Lanjutan' },
  { id: 'gallery', label: 'Galeri Internal', icon: ImageIcon, group: 'Rilis Lanjutan' },
  { id: 'forum', label: 'Pantau Forum', icon: MessageSquare, group: 'Rilis Lanjutan' },
  { id: 'moderation', label: 'Moderasi Laporan', icon: Flag, group: 'Rilis Lanjutan' },
];

export function AdminDashboard() {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [demoExists, setDemoExists] = useState(false);
  const [clearingDemo, setClearingDemo] = useState(false);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [notice, setNotice] = useState('');

  const [settings, setSettings] = useState<SchoolSetting | null>(null);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [parents, setParents] = useState<ParentProfile[]>([]);
  const [links, setLinks] = useState<ParentStudentLink[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [documents, setDocuments] = useState<SchoolDocument[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [reports, setReports] = useState<ForumReport[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [ppdbRegs, setPpdbRegs] = useState<PpdbRegistration[]>([]);
  const [ppdbReceipts, setPpdbReceipts] = useState<PpdbReceipt[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [
        demoFlag, setSnap, uSnap, tSnap, sSnap, pSnap, lSnap, cSnap, subSnap,
        aSnap, eSnap, nSnap, dSnap, bSnap, albSnap, gSnap, rSnap, logSnap,
        ppdbRegSnap, ppdbRecSnap,
      ] = await Promise.all([
        hasDemoData(),
        getDoc(doc(db, 'settings', 'school_profile')),
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'teachers'), limit(50))),
        getDocs(query(collection(db, 'students'), limit(100))),
        getDocs(query(collection(db, 'parents'), limit(100))),
        getDocs(query(collection(db, 'parent_students'), limit(100))),
        getDocs(query(collection(db, 'classes'), limit(30))),
        getDocs(query(collection(db, 'subjects'), limit(30))),
        getDocs(query(collection(db, 'announcements'), limit(50))),
        getDocs(query(collection(db, 'events'), limit(50))),
        getDocs(query(collection(db, 'news'), limit(50))),
        getDocs(query(collection(db, 'documents'), limit(50))),
        getDocs(query(collection(db, 'books'), limit(50))),
        getDocs(query(collection(db, 'albums'), limit(30))),
        getDocs(query(collection(db, 'gallery_items'), limit(60))),
        getDocs(query(collection(db, 'forum_reports'), limit(50))),
        getDocs(query(collection(db, 'activity_logs'), limit(40))),
        getDocs(query(collection(db, 'ppdb_registrations'), limit(100))),
        getDocs(query(collection(db, 'ppdb_receipts'), limit(100))),
      ]);
      setDemoExists(demoFlag);
      if (setSnap.exists()) setSettings(setSnap.data() as SchoolSetting);
      setUsers(uSnap.docs.map((d) => d.data() as UserAccount));
      setTeachers(tSnap.docs.map((d) => d.data() as Teacher));
      setStudents(sSnap.docs.map((d) => d.data() as Student));
      setParents(pSnap.docs.map((d) => d.data() as ParentProfile));
      setLinks(lSnap.docs.map((d) => d.data() as ParentStudentLink));
      setClasses(cSnap.docs.map((d) => d.data() as SchoolClass));
      setSubjects(subSnap.docs.map((d) => d.data() as Subject));
      setAnnouncements(aSnap.docs.map((d) => d.data() as Announcement));
      setEvents(eSnap.docs.map((d) => d.data() as SchoolEvent));
      setNews(nSnap.docs.map((d) => d.data() as NewsArticle));
      setDocuments(dSnap.docs.map((d) => d.data() as SchoolDocument));
      setBooks(bSnap.docs.map((d) => d.data() as Book));
      setAlbums(albSnap.docs.map((d) => d.data() as Album));
      setGalleryItems(gSnap.docs.map((d) => d.data() as GalleryItem));
      setReports(rSnap.docs.map((d) => d.data() as ForumReport));
      const logList = logSnap.docs.map((d) => d.data() as ActivityLog);
      logList.sort((a, b) => {
        const at = (a.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
        const bt = (b.createdAt as { toMillis?: () => number })?.toMillis?.() || 0;
        return bt - at;
      });
      setLogs(logList);
      setPpdbRegs(ppdbRegSnap.docs.map((d) => d.data() as PpdbRegistration));
      setPpdbReceipts(ppdbRecSnap.docs.map((d) => d.data() as PpdbReceipt));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'admin_dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!profile) return null;

  const handleClearDemo = async () => {
    setClearingDemo(true);
    setNotice('');
    try {
      await clearDemoData(profile.uid || profile.id);
      setConfirmClearDemo(false);
      setNotice('Seluruh data demo lama berhasil dihapus. Data asli sekolah dan profil sekolah tetap aman.');
      await loadAll();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menghapus data demo.');
    } finally {
      setClearingDemo(false);
    }
  };

  return (
    <DashboardShell
      role={UserRole.ADMIN}
      tabs={TABS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      logoUrl={settings?.logoUrl}
      headerAction={
        demoExists ? (
          <button
            type="button"
            onClick={() => setConfirmClearDemo(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#7a230b] text-white text-xs font-semibold hover:bg-[#5e1a08] whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" /> Hapus Data Demo
          </button>
        ) : undefined
      }
    >
      {notice && (
        <div className="mb-4 p-3 bg-[#e9f2ed] border border-[#c9dcd2] text-xs text-[#0f5132]">
          {notice}
        </div>
      )}

      {confirmClearDemo && (
        <div className="mb-5 bg-white border border-[#7a230b] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-base font-semibold text-[#111c16]">
              Konfirmasi Hapus Data Demo Lama
            </h2>
            <p className="text-xs text-[#4a5d52] mt-1">
              Tindakan ini hanya menghapus dokumen contoh bawaan (kelas, guru, siswa, berita,
              pengumuman, agenda, buku, galeri, dan topik forum demo). Profil sekolah serta data
              asli yang sudah Anda input sendiri tidak akan terhapus.
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmClearDemo(false)}
              className="px-3 py-2 text-xs border border-[#dde6e1]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={clearingDemo}
              onClick={handleClearDemo}
              className="px-4 py-2 bg-[#7a230b] text-white text-xs font-semibold disabled:opacity-60"
            >
              {clearingDemo ? 'Menghapus...' : 'Hapus Data Demo Sekarang'}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#dde6e1] p-10 text-center text-sm text-[#4a5d52]">
          Memuat data dashboard Admin...
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Akun Whitelist', value: users.length },
                  { label: 'Siswa Terdaftar', value: students.length },
                  { label: 'Guru & Tendik', value: teachers.length },
                  { label: 'Berita Menunggu', value: news.filter((n) => n.status === 'pending_approval').length },
                  { label: 'Laporan Forum Terbuka', value: reports.filter((r) => r.status === 'open').length },
                  { label: 'Pengumuman Aktif', value: announcements.length },
                  { label: 'Agenda Terjadwal', value: events.length },
                  { label: 'Pendaftar PPDB', value: ppdbRegs.length },
                  { label: 'Buku Perpustakaan', value: books.length },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white border border-[#dde6e1] p-4">
                    <p className="font-mono text-2xl font-semibold text-[#0f5132] tabular-nums">
                      {stat.value}
                    </p>
                    <p className="text-xs text-[#4a5d52] mt-1">{stat.label}</p>
                  </div>
                ))}
              </div>

              {demoExists && (
                <div className="bg-white border border-[#e7c9c1] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-serif text-base font-semibold text-[#111c16]">
                      Bersihkan Data Demo Lama
                    </h2>
                    <p className="text-xs text-[#4a5d52] mt-0.5">
                      Masih terdeteksi data contoh bawaan di database. Hapus sekali klik agar Anda
                      bisa mengisi seluruh data asli sekolah dengan bersih.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmClearDemo(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#7a230b] text-white text-xs font-semibold shrink-0 hover:bg-[#5e1a08]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Data Demo
                  </button>
                </div>
              )}

              <div className="bg-white border border-[#dde6e1]">
                <div className="px-5 py-3.5 border-b border-[#dde6e1] flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#0f5132]" />
                  <h2 className="font-serif text-base font-semibold text-[#111c16]">
                    Log Aktivitas Terbaru
                  </h2>
                </div>
                <div className="divide-y divide-[#eef3f0]">
                  {logs.length === 0 ? (
                    <p className="p-6 text-xs text-[#4a5d52] text-center">Belum ada aktivitas tercatat.</p>
                  ) : (
                    logs.slice(0, 15).map((l) => (
                      <div key={l.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                        <div>
                          <span className="font-semibold text-[#111c16]">{l.action}</span>
                          <span className="text-[#4a5d52]"> · {l.description}</span>
                        </div>
                        <span className="text-[#4a5d52] shrink-0 tabular-nums">
                          {l.actorName || l.actorRole} · {formatShortDateTime(l.createdAt)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <WhitelistUsersManager users={users} actor={profile} onRefresh={loadAll} />
          )}

          {activeTab === 'academic' && (
            <AcademicDataManager
              teachers={teachers}
              students={students}
              parents={parents}
              classes={classes}
              subjects={subjects}
              actor={profile}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'relations' && (
            <ParentStudentManager
              parents={parents}
              students={students}
              links={links}
              actor={profile}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'settings' && (
            <SchoolSettingsEditor settings={settings} actor={profile} onRefresh={loadAll} />
          )}

          {activeTab === 'news' && (
            <NewsApprovalManager news={news} actor={profile} onRefresh={loadAll} />
          )}

          {activeTab === 'announcements' && (
            <AnnouncementsModule
              announcements={announcements}
              readIds={new Set()}
              canManage={true}
              canMarkRead={false}
              classes={classes}
              actor={profile}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'events' && (
            <EventsCalendarModule
              events={events}
              canManage={true}
              actor={profile}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'documents' && (
            <DocumentsModule
              documents={documents}
              canManage={true}
              actor={profile}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'ppdb' && (
            <PpdbAdminModule
              registrations={ppdbRegs}
              receipts={ppdbReceipts}
              canManage={true}
              actor={profile}
              schoolName={settings?.schoolName}
              schoolAddress={settings?.address}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'library' && (
            <DigitalLibraryModule
              books={books}
              canManage={true}
              actor={profile}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'gallery' && (
            <GalleryInternalModule
              albums={albums}
              items={galleryItems}
              canManage={true}
              actor={profile}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'forum' && (
            <ForumModule forumGroup="guru" actor={profile} allowGroupSwitch={true} />
          )}

          {activeTab === 'moderation' && (
            <ForumModerationModule reports={reports} actor={profile} onRefresh={loadAll} />
          )}
        </>
      )}
    </DashboardShell>
  );
}

// ─── Sub-module: Whitelist Users ────────────────────────────────────────────
function WhitelistUsersManager({
  users,
  actor,
  onRefresh,
}: {
  users: UserAccount[];
  actor: UserAccount;
  onRefresh: () => void;
}) {
  const [uidOrEmail, setUidOrEmail] = useState('email');
  const [uidVal, setUidVal] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>(UserRole.GURU);
  const [linkedProfileId, setLinkedProfileId] = useState('');
  const [classId, setClassId] = useState('');
  const [msg, setMsg] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const docId =
      uidOrEmail === 'uid' && uidVal.trim()
        ? uidVal.trim().replace(/[^a-zA-Z0-9_-]/g, '')
        : emailToWhitelistId(email);
    try {
      await setDoc(doc(db, 'users', docId), {
        id: docId,
        uid: uidOrEmail === 'uid' ? docId : '',
        email: email.trim().toLowerCase(),
        displayName: sanitizeText(displayName, 120),
        role,
        status: 'active',
        linkedProfileId: sanitizeText(linkedProfileId, 128),
        classId: sanitizeText(classId, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid || actor.id,
      });
      await logActivity(actor, 'Tambah Akun Whitelist', 'users', `Mendaftarkan ${email} (${role})`, docId);
      setUidVal('');
      setEmail('');
      setDisplayName('');
      setLinkedProfileId('');
      setClassId('');
      setMsg('Akun berhasil ditambahkan ke daftar whitelist.');
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${docId}`);
    }
  };

  const toggleStatus = async (u: UserAccount) => {
    const next = u.status === 'active' ? 'inactive' : 'active';
    await updateDoc(doc(db, 'users', u.id), {
      status: next,
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, 'Ubah Status Akun', 'users', `${u.email} -> ${next}`, u.id);
    onRefresh();
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleAdd} className="bg-white border border-[#dde6e1] p-5 space-y-4">
        <div>
          <h2 className="font-serif text-base font-semibold text-[#111c16]">
            Daftarkan Akun Whitelist (Tanpa Firebase Admin SDK)
          </h2>
          <p className="text-xs text-[#4a5d52] mt-0.5">
            Gunakan email Google terverifikasi pengguna atau Firebase UID langsung. Akun yang belum
            terdaftar di sini akan langsung ditolak saat login. Khusus peran <strong>Admin</strong>{' '}
            tambahan, wajib didaftarkan menggunakan <strong>Firebase UID</strong> langsung agar tidak
            dapat diklaim sembarang akun.
          </p>
        </div>
        {msg && <p className="text-xs text-[#0f5132] bg-[#e9f2ed] px-3 py-2 border border-[#c9dcd2]">{msg}</p>}
        <div className="flex gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5">
            <input type="radio" checked={uidOrEmail === 'email'} onChange={() => setUidOrEmail('email')} />
            Kunci berdasarkan Email (Pra-Registrasi Google Sign-In)
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input type="radio" checked={uidOrEmail === 'uid'} onChange={() => setUidOrEmail('uid')} />
            Kunci berdasarkan Firebase UID langsung
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {uidOrEmail === 'uid' && (
            <input required placeholder="Firebase UID" value={uidVal} onChange={(e) => setUidVal(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
          )}
          <input required type="email" placeholder="Alamat email" value={email} onChange={(e) => setEmail(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
          <input required placeholder="Nama lengkap" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
          <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="px-3 py-2 text-xs border border-[#dde6e1] bg-white">
            <option value={UserRole.ADMIN}>Admin</option>
            <option value={UserRole.KEPALA_SEKOLAH}>Kepala Sekolah</option>
            <option value={UserRole.GURU}>Guru</option>
            <option value={UserRole.SISWA}>Siswa</option>
            <option value={UserRole.ORANG_TUA}>Orang Tua / Wali</option>
          </select>
          <input placeholder="ID Profil (opsional, mis. std_101)" value={linkedProfileId} onChange={(e) => setLinkedProfileId(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
          <input placeholder="ID Kelas (opsional, mis. cls_4a)" value={classId} onChange={(e) => setClassId(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1]" />
        </div>
        <button type="submit" className="px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold">
          Simpan ke Whitelist
        </button>
      </form>

      <div className="overflow-x-auto bg-white border border-[#dde6e1]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#f0f5f2] border-b border-[#dde6e1]">
              <th className="py-2.5 px-4">Nama / Email</th>
              <th className="py-2.5 px-4">Peran</th>
              <th className="py-2.5 px-4">ID Dokumen</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef3f0]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-3 px-4">
                  <p className="font-semibold text-[#111c16]">{u.displayName}</p>
                  <p className="text-[#4a5d52]">{u.email}</p>
                </td>
                <td className="py-3 px-4">{u.role.replace('_', ' ')}</td>
                <td className="py-3 px-4 font-mono text-[11px] text-[#4a5d52]">{u.id}</td>
                <td className="py-3 px-4">
                  <span className={u.status === 'active' ? 'text-[#0f5132] font-semibold' : 'text-[#7a230b] font-semibold'}>
                    {u.status === 'active' ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  {u.id !== actor.id && (
                    <button
                      type="button"
                      onClick={() => toggleStatus(u)}
                      className="px-2.5 py-1 border border-[#dde6e1] hover:bg-[#f7faf8]"
                    >
                      {u.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Sub-module: Academic Data (Teachers, Students, Parents, Classes, Subjects)
function AcademicDataManager({
  teachers,
  students,
  parents,
  classes,
  subjects,
  actor,
  onRefresh,
}: {
  teachers: Teacher[];
  students: Student[];
  parents: ParentProfile[];
  classes: SchoolClass[];
  subjects: Subject[];
  actor: UserAccount;
  onRefresh: () => void;
}) {
  const [sub, setSub] = useState<'teachers' | 'students' | 'parents' | 'classes' | 'subjects'>('teachers');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [extra1, setExtra1] = useState('');
  const [extra2, setExtra2] = useState('');
  const [userUid, setUserUid] = useState('');
  const [teacherPhotoUrl, setTeacherPhotoUrl] = useState('');
  const [teacherNip, setTeacherNip] = useState('');
  const [teacherEducation, setTeacherEducation] = useState('');
  const [teacherBio, setTeacherBio] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setExtra1('');
    setExtra2('');
    setUserUid('');
    setTeacherPhotoUrl('');
    setTeacherNip('');
    setTeacherEducation('');
    setTeacherBio('');
    setFormError('');
  };

  const handleSwitchTab = (next: typeof sub) => {
    setSub(next);
    setSearch('');
    setConfirmDeleteId(null);
    setNotice('');
    resetForm();
  };

  const startEdit = (row: Teacher | Student | ParentProfile | SchoolClass | Subject) => {
    setNotice('');
    setFormError('');
    setConfirmDeleteId(null);
    setEditingId(row.id);
    if (sub === 'teachers') {
      const t = row as Teacher;
      setName(t.fullName);
      setExtra1(t.position || '');
      setExtra2(t.subjectSpecialty || '');
      setUserUid(t.userUid || '');
      setTeacherPhotoUrl(t.photoUrl || '');
      setTeacherNip(t.nip || '');
      setTeacherEducation(t.education || '');
      setTeacherBio(t.bio || '');
    } else if (sub === 'students') {
      const s = row as Student;
      setName(s.fullName);
      setExtra1(s.classId || '');
      setExtra2(s.nisn || '');
      setUserUid(s.userUid || '');
    } else if (sub === 'parents') {
      const p = row as ParentProfile;
      setName(p.fullName);
      setExtra1(p.phone || '');
      setExtra2(p.email || '');
      setUserUid(p.userUid || '');
    } else if (sub === 'classes') {
      const c = row as SchoolClass;
      setName(c.name);
      setExtra1(String(c.gradeLevel || 1));
      setExtra2(c.homeroomTeacherName || '');
      setUserUid('');
    } else {
      const sb = row as Subject;
      setName(sb.name);
      setExtra1(sb.code || '');
      setExtra2(sb.group || 'Wajib');
      setUserUid('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    setFormError('');
    try {
      const targetId =
        editingId ||
        generateId(
          sub === 'teachers'
            ? 'tch'
            : sub === 'students'
              ? 'std'
              : sub === 'parents'
                ? 'prt'
                : sub === 'classes'
                  ? 'cls'
                  : 'sub',
        );

      const baseUpdate = { updatedAt: serverTimestamp() };
      const baseCreate = {
        id: targetId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid || actor.id,
        status: 'active',
      };

      if (sub === 'teachers') {
        const trimmedPhoto = teacherPhotoUrl.trim();
        if (
          trimmedPhoto &&
          !isInternalFileUrl(trimmedPhoto) &&
          !isValidMediaUrlOrEmpty(trimmedPhoto)
        ) {
          setFormError(
            'Foto guru harus berupa berkas gambar yang diunggah atau tautan HTTPS yang valid.',
          );
          return;
        }
        const prevTeacher = editingId ? teachers.find((t) => t.id === editingId) : undefined;
        const payload = {
          fullName: sanitizeText(name, 120),
          position: sanitizeText(extra1 || 'Guru', 120),
          subjectSpecialty: sanitizeText(extra2, 120),
          nip: sanitizeText(teacherNip, 40),
          education: sanitizeText(teacherEducation, 120),
          bio: sanitizeMultiline(teacherBio, 600),
          photoUrl: trimmedPhoto,
          userUid: userUid.trim(),
          isPublic: true,
        };
        if (editingId) await updateDoc(doc(db, 'teachers', editingId), { ...payload, ...baseUpdate });
        else await setDoc(doc(db, 'teachers', targetId), { ...payload, ...baseCreate });
        if (
          prevTeacher?.photoUrl &&
          isInternalFileUrl(prevTeacher.photoUrl) &&
          prevTeacher.photoUrl !== trimmedPhoto
        ) {
          void deleteInternalFile(prevTeacher.photoUrl);
        }
      } else if (sub === 'students') {
        const cls = classes.find((c) => c.id === extra1);
        const payload = {
          fullName: sanitizeText(name, 120),
          classId: extra1 || classes[0]?.id || 'cls_4a',
          className: cls?.name || extra1,
          nisn: sanitizeText(extra2, 32),
          userUid: userUid.trim(),
        };
        if (editingId) await updateDoc(doc(db, 'students', editingId), { ...payload, ...baseUpdate });
        else
          await setDoc(doc(db, 'students', targetId), {
            ...payload,
            extracurricular: '',
            ...baseCreate,
          });
      } else if (sub === 'parents') {
        const payload = {
          fullName: sanitizeText(name, 120),
          phone: sanitizeText(extra1, 40),
          email: sanitizeText(extra2, 160),
          userUid: userUid.trim(),
        };
        if (editingId) await updateDoc(doc(db, 'parents', editingId), { ...payload, ...baseUpdate });
        else await setDoc(doc(db, 'parents', targetId), { ...payload, ...baseCreate });
      } else if (sub === 'classes') {
        const payload = {
          name: sanitizeText(name, 64),
          gradeLevel: Math.min(6, Math.max(1, Number(extra1) || 1)),
          homeroomTeacherName: sanitizeText(extra2, 120),
        };
        if (editingId) await updateDoc(doc(db, 'classes', editingId), { ...payload, ...baseUpdate });
        else await setDoc(doc(db, 'classes', targetId), { ...payload, ...baseCreate });
      } else {
        const groupVal = (['Wajib', 'Keislaman', 'Muatan Lokal'].includes(extra2)
          ? extra2
          : 'Wajib') as Subject['group'];
        const payload = {
          name: sanitizeText(name, 120),
          code: sanitizeText(extra1 || 'MP', 24).toUpperCase(),
          group: groupVal,
        };
        if (editingId) await updateDoc(doc(db, 'subjects', editingId), { ...payload, ...baseUpdate });
        else await setDoc(doc(db, 'subjects', targetId), { ...payload, ...baseCreate });
      }

      await logActivity(
        actor,
        editingId ? `Edit Data ${sub}` : `Tambah Data ${sub}`,
        sub,
        `${editingId ? 'Memperbarui' : 'Menambahkan'} ${sanitizeText(name, 80)}`,
        targetId,
      );
      setNotice(editingId ? 'Perubahan data berhasil disimpan.' : 'Data baru berhasil ditambahkan.');
      resetForm();
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, sub);
    }
  };

  const handleDelete = async (id: string, label: string) => {
    try {
      const existingTeacher = sub === 'teachers' ? teachers.find((t) => t.id === id) : undefined;
      await deleteDoc(doc(db, sub, id));
      if (existingTeacher?.photoUrl && isInternalFileUrl(existingTeacher.photoUrl)) {
        void deleteInternalFile(existingTeacher.photoUrl);
      }
      await logActivity(actor, `Hapus Data ${sub}`, sub, `Menghapus ${label}`, id);
      if (editingId === id) resetForm();
      setConfirmDeleteId(null);
      setNotice(`Data "${label}" berhasil dihapus.`);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${sub}/${id}`);
    }
  };

  const q = search.trim().toLowerCase();
  const filteredTeachers = teachers.filter(
    (t) =>
      !q ||
      t.fullName.toLowerCase().includes(q) ||
      (t.position || '').toLowerCase().includes(q) ||
      (t.subjectSpecialty || '').toLowerCase().includes(q),
  );
  const filteredStudents = students.filter(
    (s) =>
      !q ||
      s.fullName.toLowerCase().includes(q) ||
      (s.className || s.classId || '').toLowerCase().includes(q) ||
      (s.nisn || '').toLowerCase().includes(q),
  );
  const filteredParents = parents.filter(
    (p) =>
      !q ||
      p.fullName.toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q) ||
      (p.email || '').toLowerCase().includes(q),
  );
  const filteredClasses = classes.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      (c.homeroomTeacherName || '').toLowerCase().includes(q),
  );
  const filteredSubjects = subjects.filter(
    (sb) =>
      !q ||
      sb.name.toLowerCase().includes(q) ||
      sb.code.toLowerCase().includes(q) ||
      (sb.group || '').toLowerCase().includes(q),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            ['teachers', `Guru (${teachers.length})`],
            ['students', `Siswa (${students.length})`],
            ['parents', `Orang Tua (${parents.length})`],
            ['classes', `Kelas (${classes.length})`],
            ['subjects', `Mapel (${subjects.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => handleSwitchTab(key as typeof sub)}
              className={`px-3 py-1.5 text-xs font-medium border ${
                sub === key ? 'bg-[#0f5132] text-white border-[#0f5132]' : 'bg-white border-[#dde6e1]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#4a5d52] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari data..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#dde6e1] bg-white focus:outline-none focus:border-[#0f5132]"
          />
        </div>
      </div>

      {notice && (
        <div className="bg-[#e9f2ed] border border-[#c9dcd2] px-3 py-2 text-xs text-[#0f5132]">
          {notice}
        </div>
      )}
      {formError && (
        <div className="bg-[#fcf0ed] border border-[#e8bdb2] px-3 py-2 text-xs text-[#7a230b]">
          {formError}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className={`bg-white border p-4 space-y-3 ${editingId ? 'border-[#0f5132]' : 'border-[#dde6e1]'}`}
      >
        {editingId && (
          <div className="flex items-center justify-between text-xs text-[#0f5132] font-semibold">
            <span>Mode Edit: {editingId}</span>
            <button
              type="button"
              onClick={resetForm}
              className="text-[#4a5d52] underline font-normal"
            >
              Batal Edit
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            required
            placeholder={
              sub === 'classes'
                ? 'Nama kelas (mis. Kelas 6A)'
                : sub === 'subjects'
                  ? 'Nama mata pelajaran'
                  : 'Nama lengkap'
            }
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 text-xs border border-[#dde6e1]"
          />
          {sub === 'students' ? (
            <select
              value={extra1}
              onChange={(e) => setExtra1(e.target.value)}
              className="px-3 py-2 text-xs border border-[#dde6e1] bg-white"
            >
              <option value="">-- Pilih Kelas --</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              placeholder={
                sub === 'teachers'
                  ? 'Jabatan'
                  : sub === 'parents'
                    ? 'Telepon'
                    : sub === 'classes'
                      ? 'Tingkat (1-6)'
                      : 'Kode Mapel'
              }
              value={extra1}
              onChange={(e) => setExtra1(e.target.value)}
              className="px-3 py-2 text-xs border border-[#dde6e1]"
            />
          )}
          {sub === 'subjects' ? (
            <select
              value={extra2 || 'Wajib'}
              onChange={(e) => setExtra2(e.target.value)}
              className="px-3 py-2 text-xs border border-[#dde6e1] bg-white"
            >
              <option value="Wajib">Wajib</option>
              <option value="Keislaman">Keislaman</option>
              <option value="Muatan Lokal">Muatan Lokal</option>
            </select>
          ) : (
            <input
              placeholder={
                sub === 'teachers'
                  ? 'Bidang ajar'
                  : sub === 'students'
                    ? 'NISN'
                    : sub === 'parents'
                      ? 'Email'
                      : 'Nama wali kelas'
              }
              value={extra2}
              onChange={(e) => setExtra2(e.target.value)}
              className="px-3 py-2 text-xs border border-[#dde6e1]"
            />
          )}
          <div className="flex gap-2">
            {(sub === 'teachers' || sub === 'students' || sub === 'parents') && (
              <input
                placeholder="UID Firebase (opsional)"
                value={userUid}
                onChange={(e) => setUserUid(e.target.value)}
                className="w-full px-2 py-2 text-xs border border-[#dde6e1]"
              />
            )}
            <button
              type="submit"
              className="px-3 py-2 bg-[#0f5132] text-white text-xs font-semibold shrink-0"
            >
              {editingId ? 'Simpan' : 'Tambah'}
            </button>
          </div>
        </div>

        {sub === 'teachers' && (
          <div className="pt-3 border-t border-[#eef3f0] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                placeholder="NIP (opsional)"
                value={teacherNip}
                onChange={(e) => setTeacherNip(e.target.value)}
                maxLength={40}
                className="px-3 py-2 text-xs border border-[#dde6e1] font-mono tabular-nums"
              />
              <input
                placeholder="Pendidikan terakhir (mis. S1 PGSD)"
                value={teacherEducation}
                onChange={(e) => setTeacherEducation(e.target.value)}
                maxLength={120}
                className="px-3 py-2 text-xs border border-[#dde6e1]"
              />
              <input
                placeholder="Bio singkat (opsional, tampil di halaman /guru)"
                value={teacherBio}
                onChange={(e) => setTeacherBio(e.target.value)}
                maxLength={600}
                className="px-3 py-2 text-xs border border-[#dde6e1]"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-start gap-3">
              <div className="w-16 h-20 border border-[#dde6e1] bg-[#f7faf8] overflow-hidden shrink-0">
                <SafeImage
                  src={teacherPhotoUrl}
                  alt={name || 'Pratinjau foto guru'}
                  fallbackLabel="Foto"
                  className="w-full h-full object-contain object-center"
                />
              </div>
              <div className="flex-1 min-w-0">
                <FileUploadField
                  label="Foto Guru / Tenaga Kependidikan"
                  value={teacherPhotoUrl}
                  onChange={(url) => setTeacherPhotoUrl(url)}
                  module="teachers"
                  visibility="public"
                  actorUid={actor.uid || actor.id}
                  compact={true}
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  maxBytes={2 * 1024 * 1024}
                  helperText="Format PNG, JPG, WebP, atau GIF · Maks. 2 MB (otomatis tampil di halaman /guru)"
                  urlPlaceholder="https://... tautan foto guru/tendik (PNG/JPG/WebP)"
                />
              </div>
            </div>
          </div>
        )}
      </form>

      <div className="overflow-x-auto bg-white border border-[#dde6e1]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#f0f5f2] border-b border-[#dde6e1]">
              <th className="py-2.5 px-4">ID</th>
              <th className="py-2.5 px-4">Nama</th>
              <th className="py-2.5 px-4">Keterangan</th>
              <th className="py-2.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef3f0]">
            {sub === 'teachers' &&
              filteredTeachers.map((t) => (
                <tr key={t.id} className={editingId === t.id ? 'bg-[#f4f9f6]' : ''}>
                  <td className="py-2.5 px-4 font-mono text-[11px]">{t.id}</td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-10 border border-[#dde6e1] bg-[#f7faf8] overflow-hidden shrink-0">
                        <SafeImage
                          src={t.photoUrl}
                          alt={t.fullName}
                          fallbackLabel=""
                          className="w-full h-full object-contain object-center"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-[#111c16] truncate">{t.fullName}</p>
                        {!t.photoUrl && (
                          <p className="text-[10px] text-[#4a5d52]">Belum ada foto</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-[#4a5d52]">
                    {t.position} · {t.subjectSpecialty}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => startEdit(t)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-[#dde6e1] text-[#0f5132] hover:bg-[#f0f5f2]"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    {confirmDeleteId === t.id ? (
                      <span className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDelete(t.id, t.fullName)}
                          className="px-2 py-1 bg-[#7a230b] text-white font-semibold"
                        >
                          Yakin
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 border border-[#dde6e1]"
                        >
                          Batal
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(t.id)}
                        className="text-[#7a230b] hover:underline"
                      >
                        Hapus
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            {sub === 'students' &&
              filteredStudents.map((s) => (
                <tr key={s.id} className={editingId === s.id ? 'bg-[#f4f9f6]' : ''}>
                  <td className="py-2.5 px-4 font-mono text-[11px]">{s.id}</td>
                  <td className="py-2.5 px-4 font-medium">{s.fullName}</td>
                  <td className="py-2.5 px-4 text-[#4a5d52]">
                    {s.className || s.classId} · NISN {s.nisn || '-'}{' '}
                    {s.userUid ? `· UID ${s.userUid.slice(0, 8)}...` : ''}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => startEdit(s)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-[#dde6e1] text-[#0f5132] hover:bg-[#f0f5f2]"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    {confirmDeleteId === s.id ? (
                      <span className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDelete(s.id, s.fullName)}
                          className="px-2 py-1 bg-[#7a230b] text-white font-semibold"
                        >
                          Yakin
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 border border-[#dde6e1]"
                        >
                          Batal
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(s.id)}
                        className="text-[#7a230b] hover:underline"
                      >
                        Hapus
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            {sub === 'parents' &&
              filteredParents.map((p) => (
                <tr key={p.id} className={editingId === p.id ? 'bg-[#f4f9f6]' : ''}>
                  <td className="py-2.5 px-4 font-mono text-[11px]">{p.id}</td>
                  <td className="py-2.5 px-4 font-medium">{p.fullName}</td>
                  <td className="py-2.5 px-4 text-[#4a5d52]">
                    {p.phone} · {p.email} {p.userUid ? `· UID ${p.userUid.slice(0, 8)}...` : ''}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => startEdit(p)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-[#dde6e1] text-[#0f5132] hover:bg-[#f0f5f2]"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    {confirmDeleteId === p.id ? (
                      <span className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDelete(p.id, p.fullName)}
                          className="px-2 py-1 bg-[#7a230b] text-white font-semibold"
                        >
                          Yakin
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 border border-[#dde6e1]"
                        >
                          Batal
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(p.id)}
                        className="text-[#7a230b] hover:underline"
                      >
                        Hapus
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            {sub === 'classes' &&
              filteredClasses.map((c) => (
                <tr key={c.id} className={editingId === c.id ? 'bg-[#f4f9f6]' : ''}>
                  <td className="py-2.5 px-4 font-mono text-[11px]">{c.id}</td>
                  <td className="py-2.5 px-4 font-medium">{c.name}</td>
                  <td className="py-2.5 px-4 text-[#4a5d52]">
                    Tingkat {c.gradeLevel} · Wali: {c.homeroomTeacherName || '-'}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => startEdit(c)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-[#dde6e1] text-[#0f5132] hover:bg-[#f0f5f2]"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    {confirmDeleteId === c.id ? (
                      <span className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDelete(c.id, c.name)}
                          className="px-2 py-1 bg-[#7a230b] text-white font-semibold"
                        >
                          Yakin
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 border border-[#dde6e1]"
                        >
                          Batal
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(c.id)}
                        className="text-[#7a230b] hover:underline"
                      >
                        Hapus
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            {sub === 'subjects' &&
              filteredSubjects.map((sb) => (
                <tr key={sb.id} className={editingId === sb.id ? 'bg-[#f4f9f6]' : ''}>
                  <td className="py-2.5 px-4 font-mono text-[11px]">{sb.id}</td>
                  <td className="py-2.5 px-4 font-medium">{sb.name}</td>
                  <td className="py-2.5 px-4 text-[#4a5d52]">
                    {sb.code} · {sb.group}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => startEdit(sb)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-[#dde6e1] text-[#0f5132] hover:bg-[#f0f5f2]"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    {confirmDeleteId === sb.id ? (
                      <span className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDelete(sb.id, sb.name)}
                          className="px-2 py-1 bg-[#7a230b] text-white font-semibold"
                        >
                          Yakin
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 border border-[#dde6e1]"
                        >
                          Batal
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(sb.id)}
                        className="text-[#7a230b] hover:underline"
                      >
                        Hapus
                      </button>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Sub-module: Parent-Student ID Relation Binding ─────────────────────────
function ParentStudentManager({
  parents,
  students,
  links,
  actor,
  onRefresh,
}: {
  parents: ParentProfile[];
  students: Student[];
  links: ParentStudentLink[];
  actor: UserAccount;
  onRefresh: () => void;
}) {
  const [parentId, setParentId] = useState('');
  const [parentUserUid, setParentUserUid] = useState('');
  const [studentId, setStudentId] = useState('');
  const [relationType, setRelationType] = useState<'ayah' | 'ibu' | 'wali'>('ayah');

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedParent = parents.find((p) => p.id === parentId);
    const selectedStudent = students.find((s) => s.id === studentId);
    const effectiveUid = parentUserUid.trim() || selectedParent?.userUid || parentId;
    const id = parentStudentLinkId(effectiveUid, studentId);
    await setDoc(doc(db, 'parent_students', id), {
      id,
      parentId,
      parentUserUid: effectiveUid,
      studentId,
      studentClassId: selectedStudent?.classId || '',
      relationType,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: actor.uid || actor.id,
    });
    await logActivity(
      actor,
      'Ikat Relasi Orang Tua-Anak',
      'parent_students',
      `Menghubungkan parentId=${parentId} (UID=${effectiveUid}) ke studentId=${studentId}`,
      id,
    );
    setParentUserUid('');
    onRefresh();
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleLink} className="bg-white border border-[#dde6e1] p-5 space-y-4">
        <div>
          <h2 className="font-serif text-base font-semibold text-[#111c16]">
            Pengikatan Relasi Berbasis ID (Isolasi Orang Tua)
          </h2>
          <p className="text-xs text-[#4a5d52] mt-0.5">
            Dashboard Orang Tua memverifikasi dokumen <code>parent_students</code> menggunakan ID
            unik &amp; Firebase UID orang tua. Orang Tua hanya bisa melihat anak yang terdaftar di
            sini.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select required value={parentId} onChange={(e) => setParentId(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1] bg-white">
            <option value="">-- Pilih Orang Tua (ID) --</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} · {p.fullName}
              </option>
            ))}
          </select>
          <input
            placeholder="UID Firebase Orang Tua (wajib untuk isolasi)"
            value={parentUserUid}
            onChange={(e) => setParentUserUid(e.target.value)}
            className="px-3 py-2 text-xs border border-[#dde6e1]"
          />
          <select required value={studentId} onChange={(e) => setStudentId(e.target.value)} className="px-3 py-2 text-xs border border-[#dde6e1] bg-white">
            <option value="">-- Pilih Siswa (ID) --</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} · {s.fullName} ({s.className || s.classId})
              </option>
            ))}
          </select>
          <select value={relationType} onChange={(e) => setRelationType(e.target.value as 'ayah' | 'ibu' | 'wali')} className="px-3 py-2 text-xs border border-[#dde6e1] bg-white">
            <option value="ayah">Ayah</option>
            <option value="ibu">Ibu</option>
            <option value="wali">Wali</option>
          </select>
        </div>
        <button type="submit" className="px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold">
          Simpan Relasi ID
        </button>
      </form>

      <div className="overflow-x-auto bg-white border border-[#dde6e1]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#f0f5f2] border-b border-[#dde6e1]">
              <th className="py-2.5 px-4">ID Relasi</th>
              <th className="py-2.5 px-4">Parent ID / UID</th>
              <th className="py-2.5 px-4">Student ID</th>
              <th className="py-2.5 px-4">Hubungan</th>
              <th className="py-2.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef3f0]">
            {links.map((lk) => (
              <tr key={lk.id}>
                <td className="py-2.5 px-4 font-mono text-[11px]">{lk.id}</td>
                <td className="py-2.5 px-4 font-mono text-[11px]">{lk.parentId} / {lk.parentUserUid}</td>
                <td className="py-2.5 px-4 font-mono text-[11px]">{lk.studentId}</td>
                <td className="py-2.5 px-4">{lk.relationType} · {lk.status}</td>
                <td className="py-2.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteDoc(doc(db, 'parent_students', lk.id));
                      onRefresh();
                    }}
                    className="text-[#7a230b]"
                  >
                    Putuskan
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Sub-module: School Settings (Full Profile + Official Logo) ───────────────
function SchoolSettingsEditor({
  settings,
  actor,
  onRefresh,
}: {
  settings: SchoolSetting | null;
  actor: UserAccount;
  onRefresh: () => void;
}) {
  const [schoolName, setSchoolName] = useState(settings?.schoolName || 'SD AL MARHAMAH');
  const [tagline, setTagline] = useState(settings?.tagline || '');
  const [logoUrl, setLogoUrl] = useState(settings?.logoUrl || '');
  const [npsn, setNpsn] = useState(settings?.npsn || '');
  const [accreditation, setAccreditation] = useState(settings?.accreditation || '');
  const [address, setAddress] = useState(settings?.address || '');
  const [phone, setPhone] = useState(settings?.phone || '');
  const [email, setEmail] = useState(settings?.email || '');
  const [serviceHours, setServiceHours] = useState(settings?.serviceHours || '');
  const [principalName, setPrincipalName] = useState(settings?.principalName || '');
  const [principalPhotoUrl, setPrincipalPhotoUrl] = useState(settings?.principalPhotoUrl || '');
  const [principalMessage, setPrincipalMessage] = useState(settings?.principalMessage || '');
  const [vision, setVision] = useState(settings?.vision || '');
  const [mission, setMission] = useState(settings?.mission || '');
  const [studentCount, setStudentCount] = useState(String(settings?.studentCount ?? 0));
  const [teacherCount, setTeacherCount] = useState(String(settings?.teacherCount ?? 0));
  const [classCount, setClassCount] = useState(String(settings?.classCount ?? 0));
  const [achievementCount, setAchievementCount] = useState(
    String(settings?.achievementCount ?? 0),
  );
  const [ppdbInfo, setPpdbInfo] = useState(settings?.ppdbInfo || '');
  const [ppdbSchedule, setPpdbSchedule] = useState(settings?.ppdbSchedule || '');
  const [featuredPrograms, setFeaturedPrograms] = useState<FeaturedProgram[]>(
    settings?.featuredPrograms || [],
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!settings) return;
    setSchoolName(settings.schoolName || 'SD AL MARHAMAH');
    setTagline(settings.tagline || '');
    setLogoUrl(settings.logoUrl || '');
    setNpsn(settings.npsn || '');
    setAccreditation(settings.accreditation || '');
    setAddress(settings.address || '');
    setPhone(settings.phone || '');
    setEmail(settings.email || '');
    setServiceHours(settings.serviceHours || '');
    setPrincipalName(settings.principalName || '');
    setPrincipalPhotoUrl(settings.principalPhotoUrl || '');
    setPrincipalMessage(settings.principalMessage || '');
    setVision(settings.vision || '');
    setMission(settings.mission || '');
    setStudentCount(String(settings.studentCount ?? 0));
    setTeacherCount(String(settings.teacherCount ?? 0));
    setClassCount(String(settings.classCount ?? 0));
    setAchievementCount(String(settings.achievementCount ?? 0));
    setPpdbInfo(settings.ppdbInfo || '');
    setPpdbSchedule(settings.ppdbSchedule || '');
    setFeaturedPrograms(Array.isArray(settings.featuredPrograms) ? settings.featuredPrograms : []);
  }, [settings]);

  const clampCount = (raw: string) => Math.max(0, Math.min(99999, Math.floor(Number(raw) || 0)));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved('');
    setError('');
    const trimmedLogo = logoUrl.trim();
    const trimmedPrincipalPhoto = principalPhotoUrl.trim();
    if (trimmedLogo && !isInternalFileUrl(trimmedLogo) && !isValidMediaUrlOrEmpty(trimmedLogo)) {
      setError('Logo sekolah harus berupa berkas gambar yang diunggah atau tautan HTTPS yang valid.');
      return;
    }
    if (
      trimmedPrincipalPhoto &&
      !isInternalFileUrl(trimmedPrincipalPhoto) &&
      !isValidMediaUrlOrEmpty(trimmedPrincipalPhoto)
    ) {
      setError(
        'Foto kepala sekolah harus berupa berkas gambar yang diunggah atau tautan HTTPS yang valid.',
      );
      return;
    }

    setSaving(true);
    try {
      const previousLogo = settings?.logoUrl || '';
      const previousPrincipalPhoto = settings?.principalPhotoUrl || '';
      await setDoc(doc(db, 'settings', 'school_profile'), {
        id: 'school_profile',
        schoolName: sanitizeText(schoolName, 160),
        tagline: sanitizeText(tagline, 240),
        logoUrl: trimmedLogo,
        npsn: sanitizeText(npsn, 32),
        accreditation: sanitizeText(accreditation, 16),
        address: sanitizeText(address, 300),
        phone: sanitizeText(phone, 40),
        email: sanitizeText(email, 120),
        serviceHours: sanitizeText(serviceHours, 160),
        principalName: sanitizeText(principalName, 120),
        principalPhotoUrl: trimmedPrincipalPhoto,
        principalMessage: sanitizeMultiline(principalMessage, 2500),
        vision: sanitizeMultiline(vision, 1000),
        mission: sanitizeMultiline(mission, 2000),
        studentCount: clampCount(studentCount),
        teacherCount: clampCount(teacherCount),
        classCount: clampCount(classCount),
        achievementCount: clampCount(achievementCount),
        ppdbInfo: sanitizeMultiline(ppdbInfo, 2500),
        ppdbSchedule: sanitizeMultiline(ppdbSchedule, 1500),
        featuredPrograms: featuredPrograms
          .map((p, idx) => ({
            number: sanitizeText(p.number || String(idx + 1).padStart(2, '0'), 10),
            title: sanitizeText(p.title, 120),
            description: sanitizeMultiline(p.description, 500),
          }))
          .filter((p) => p.title.length > 0)
          .slice(0, 12),
        status: 'active',
        createdAt: settings?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: settings?.createdBy || actor.uid || actor.id,
      });

      if (previousLogo && isInternalFileUrl(previousLogo) && previousLogo !== trimmedLogo) {
        void deleteInternalFile(previousLogo);
      }
      if (
        previousPrincipalPhoto &&
        isInternalFileUrl(previousPrincipalPhoto) &&
        previousPrincipalPhoto !== trimmedPrincipalPhoto
      ) {
        void deleteInternalFile(previousPrincipalPhoto);
      }

      await logActivity(
        actor,
        'Perbarui Profil Sekolah',
        'settings',
        'Admin memperbarui profil lengkap, logo, foto kepala sekolah, statistik, dan jadwal PPDB.',
        'school_profile',
      );
      setSaved(
        'Seluruh profil sekolah, logo, foto kepala sekolah, statistik, dan informasi PPDB berhasil disimpan.',
      );
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'settings/school_profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {saved && (
        <p className="text-xs text-[#0f5132] bg-[#e9f2ed] border border-[#c9dcd2] p-3">{saved}</p>
      )}
      {error && (
        <p className="text-xs text-[#7a230b] bg-[#fcf0ed] border border-[#e8bdb2] p-3">{error}</p>
      )}

      {/* 1. Identitas & Logo Resmi */}
      <div className="bg-white border border-[#dde6e1] p-5 sm:p-6 space-y-4">
        <div className="border-b border-[#eef3f0] pb-2.5">
          <h2 className="font-serif text-base font-semibold text-[#111c16]">
            1. Identitas &amp; Logo Resmi Sekolah
          </h2>
          <p className="text-xs text-[#4a5d52] mt-0.5">
            Logo yang diunggah akan otomatis tampil pada header situs publik, footer, dan sidebar dashboard.
            Gunakan format PNG, JPG, atau WebP transparan/bersih (maks. 2 MB agar cepat dimuat).
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <div className="flex flex-col items-center gap-1.5 shrink-0">
            <SchoolEmblem size="lg" logoUrl={logoUrl} schoolName={schoolName} />
            <span className="text-[10px] text-[#4a5d52]">Pratinjau Logo</span>
          </div>
          <div className="flex-1 min-w-0">
            <FileUploadField
              label="Logo Resmi Sekolah (PNG / JPG / WebP)"
              value={logoUrl}
              onChange={(url) => setLogoUrl(url)}
              module="settings"
              visibility="public"
              actorUid={actor.uid || actor.id}
              compact={true}
              accept="image/png,image/jpeg,image/webp,image/gif"
              maxBytes={2 * 1024 * 1024}
              helperText="Format PNG, JPG, WebP, atau GIF · Maks. 2 MB"
              urlPlaceholder="https://... tautan gambar logo resmi (PNG/JPG/WebP)"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Nama Sekolah *</label>
            <input
              required
              maxLength={160}
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">NPSN</label>
            <input
              maxLength={32}
              value={npsn}
              onChange={(e) => setNpsn(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-[#dde6e1] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Akreditasi</label>
            <input
              maxLength={16}
              value={accreditation}
              onChange={(e) => setAccreditation(e.target.value)}
              placeholder="A (Unggul)"
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-medium mb-1">Tagline Sekolah</label>
            <input
              maxLength={240}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
        </div>
      </div>

      {/* 2. Kontak & Jam Layanan */}
      <div className="bg-white border border-[#dde6e1] p-5 sm:p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[#111c16] border-b border-[#eef3f0] pb-2.5">
          2. Kontak &amp; Jam Layanan Sekolah
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Telepon</label>
            <input
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Email Resmi</label>
            <input
              type="email"
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="block text-xs font-medium mb-1">Jam Layanan</label>
            <input
              maxLength={160}
              value={serviceHours}
              onChange={(e) => setServiceHours(e.target.value)}
              placeholder="Senin – Jumat, 07.00 – 15.00 WIB"
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-medium mb-1">Alamat Lengkap</label>
            <input
              maxLength={300}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
        </div>
      </div>

      {/* 3. Statistik Beranda */}
      <div className="bg-white border border-[#dde6e1] p-5 sm:p-6 space-y-4">
        <div className="border-b border-[#eef3f0] pb-2.5">
          <h2 className="font-serif text-base font-semibold text-[#111c16]">
            3. Statistik Sekolah (Tampil di Beranda &amp; Profil)
          </h2>
          <p className="text-xs text-[#4a5d52] mt-0.5">
            Angka ringkasan yang ditampilkan kepada masyarakat dan orang tua pada halaman utama.
          </p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Jumlah Siswa</label>
            <input
              type="number"
              min={0}
              max={99999}
              value={studentCount}
              onChange={(e) => setStudentCount(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-[#dde6e1] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Guru &amp; Tendik</label>
            <input
              type="number"
              min={0}
              max={99999}
              value={teacherCount}
              onChange={(e) => setTeacherCount(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-[#dde6e1] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Jumlah Kelas (Rombel)</label>
            <input
              type="number"
              min={0}
              max={99999}
              value={classCount}
              onChange={(e) => setClassCount(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-[#dde6e1] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Jumlah Prestasi</label>
            <input
              type="number"
              min={0}
              max={99999}
              value={achievementCount}
              onChange={(e) => setAchievementCount(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-[#dde6e1] tabular-nums"
            />
          </div>
        </div>
      </div>

      {/* 4. Pimpinan, Visi & Misi */}
      <div className="bg-white border border-[#dde6e1] p-5 sm:p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[#111c16] border-b border-[#eef3f0] pb-2.5">
          4. Kepala Sekolah, Visi &amp; Misi
        </h2>
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <div className="w-20 h-24 border border-[#dde6e1] bg-[#f7faf8] overflow-hidden">
                <SafeImage
                  src={principalPhotoUrl || ''}
                  alt={principalName || 'Foto Kepala Sekolah'}
                  fallbackLabel="Foto Kepsek"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <span className="text-[10px] text-[#4a5d52]">Pratinjau Foto</span>
            </div>
            <div className="flex-1 min-w-0 space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Nama Kepala Sekolah</label>
                <input
                  maxLength={120}
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
                />
              </div>
              <FileUploadField
                label="Foto Kepala Sekolah"
                value={principalPhotoUrl}
                onChange={(url) => setPrincipalPhotoUrl(url)}
                module="settings"
                visibility="public"
                actorUid={actor.uid || actor.id}
                compact={true}
                accept="image/png,image/jpeg,image/webp,image/gif"
                maxBytes={2 * 1024 * 1024}
                helperText="Rasio potret 3:4 disarankan · PNG, JPG, WebP, atau GIF · Maks. 2 MB"
                urlPlaceholder="https://... tautan foto resmi kepala sekolah (PNG/JPG/WebP)"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Sambutan Kepala Sekolah</label>
            <textarea
              rows={3}
              maxLength={2500}
              value={principalMessage}
              onChange={(e) => setPrincipalMessage(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Visi Sekolah</label>
            <textarea
              rows={2}
              maxLength={1000}
              value={vision}
              onChange={(e) => setVision(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Misi Sekolah (pisahkan dengan baris baru)
            </label>
            <textarea
              rows={4}
              maxLength={2000}
              value={mission}
              onChange={(e) => setMission(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
        </div>
      </div>

      {/* 5. Informasi & Jadwal PPDB */}
      <div className="bg-white border border-[#dde6e1] p-5 sm:p-6 space-y-4">
        <div className="border-b border-[#eef3f0] pb-2.5">
          <h2 className="font-serif text-base font-semibold text-[#111c16]">
            5. Informasi &amp; Jadwal PPDB Publik
          </h2>
          <p className="text-xs text-[#4a5d52] mt-0.5">
            Teks ini tampil pada tab Informasi &amp; Jadwal di halaman <code>/ppdb</code>.
          </p>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Ringkasan Informasi PPDB</label>
            <textarea
              rows={3}
              maxLength={2500}
              value={ppdbInfo}
              onChange={(e) => setPpdbInfo(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Jadwal Tahapan PPDB (pisahkan tiap tahap dengan baris baru)
            </label>
            <textarea
              rows={4}
              maxLength={1500}
              value={ppdbSchedule}
              onChange={(e) => setPpdbSchedule(e.target.value)}
              placeholder={'Gelombang 1: 10 Januari – 28 Februari 2027\nObservasi: 6 – 13 Maret 2027'}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
        </div>
      </div>

      {/* 6. Pendidikan Terpadu — Program Unggulan Sekolah */}
      <div className="bg-white border border-[#dde6e1] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#eef3f0] pb-2.5">
          <div>
            <h2 className="font-serif text-base font-semibold text-[#111c16]">
              6. Pendidikan Terpadu — Program Unggulan Sekolah
            </h2>
            <p className="text-xs text-[#4a5d52] mt-0.5">
              Daftar ini tampil di bagian Pendidikan Terpadu — Program Unggulan Sekolah pada halaman beranda. Maksimal 12 program.
            </p>
          </div>
          <button
            type="button"
            disabled={featuredPrograms.length >= 12}
            onClick={() =>
              setFeaturedPrograms((prev) => [
                ...prev,
                {
                  number: String(prev.length + 1).padStart(2, '0'),
                  title: '',
                  description: '',
                },
              ])
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0f5132] text-white text-xs font-semibold hover:bg-[#0a3a23] disabled:opacity-50 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Program
          </button>
        </div>

        {featuredPrograms.length === 0 ? (
          <p className="text-xs text-[#4a5d52] py-6 text-center bg-[#f7faf8] border border-[#eef3f0]">
            Belum ada program unggulan. Klik <strong>+ Tambah Program</strong> untuk mulai mengisi.
          </p>
        ) : (
          <div className="space-y-4">
            {featuredPrograms.map((prog, idx) => (
              <div key={idx} className="border border-[#dde6e1] bg-[#f7faf8] p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 flex-1">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium mb-1">Nomor</label>
                      <input
                        maxLength={10}
                        value={prog.number}
                        onChange={(e) =>
                          setFeaturedPrograms((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, number: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="01"
                        className="w-full px-3 py-2 text-sm font-mono border border-[#dde6e1] bg-white tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-10">
                      <label className="block text-[11px] font-medium mb-1">Judul Program</label>
                      <input
                        maxLength={120}
                        value={prog.title}
                        onChange={(e) =>
                          setFeaturedPrograms((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, title: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="Contoh: Tahfidz & Pembiasaan Adab"
                        className="w-full px-3 py-2 text-sm border border-[#dde6e1] bg-white"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setFeaturedPrograms((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label={`Hapus program ${prog.title || idx + 1}`}
                    className="mt-5 p-2 border border-[#e7c9c1] text-[#7a230b] bg-white hover:bg-[#fdf5f2] shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">Deskripsi Program</label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={prog.description}
                    onChange={(e) =>
                      setFeaturedPrograms((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, description: e.target.value } : item,
                        ),
                      )
                    }
                    placeholder="Jelaskan secara singkat kegiatan atau keunggulan program ini..."
                    className="w-full px-3 py-2 text-sm border border-[#dde6e1] bg-white"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-[#0f5132] text-white text-xs font-semibold hover:bg-[#0a3a23] disabled:opacity-60"
        >
          {saving ? 'Menyimpan...' : 'Simpan Seluruh Profil Sekolah'}
        </button>
      </div>
    </form>
  );
}

// ─── Sub-module: News Approval Workflow ─────────────────────────────────────
function NewsApprovalManager({
  news,
  actor,
  onRefresh,
}: {
  news: NewsArticle[];
  actor: UserAccount;
  onRefresh: () => void;
}) {
  const [revisionNote, setRevisionNote] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const transition = async (article: NewsArticle, nextStatus: NewsStatus) => {
    const note = revisionNote[article.id] || article.revisionNote || '';
    await updateDoc(doc(db, 'news', article.id), {
      status: nextStatus,
      revisionNote: sanitizeText(note, 1000),
      publishedAt: nextStatus === 'published' ? new Date().toISOString().slice(0, 10) : article.publishedAt || '',
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      actor,
      `Ubah Status Berita -> ${NEWS_STATUS_LABELS[nextStatus]}`,
      'news',
      `${article.title} (${article.status} → ${nextStatus})`,
      article.id,
    );
    onRefresh();
  };

  const handleDeleteNews = async (article: NewsArticle) => {
    try {
      await deleteDoc(doc(db, 'news', article.id));
      await logActivity(actor, 'Hapus Berita', 'news', `Menghapus berita "${article.title}"`, article.id);
      setConfirmDeleteId(null);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `news/${article.id}`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#dde6e1] p-4 text-xs text-[#4a5d52]">
        Alur Persetujuan Berita: <strong>draft → pending_approval → revision_requested / approved → published → archived</strong>.
        Situs publik <strong>HANYA</strong> menampilkan berita berstatus <strong>published</strong>.
      </div>
      <div className="space-y-3">
        {news.length === 0 ? (
          <p className="bg-white border border-[#dde6e1] p-8 text-center text-sm text-[#4a5d52]">
            Belum ada draf atau berita tercatat.
          </p>
        ) : (
          news.map((item) => (
            <div key={item.id} className="bg-white border border-[#dde6e1] p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-[#4a5d52]">
                    {item.category} · Penulis: {item.authorName || '-'} · Status:{' '}
                    <strong className={item.status === 'published' ? 'text-[#0f5132]' : item.status === 'revision_requested' ? 'text-[#8a3b08]' : 'text-[#111c16]'}>
                      {NEWS_STATUS_LABELS[item.status]}
                    </strong>
                  </p>
                  <h3 className="font-serif text-base font-semibold text-[#111c16] mt-0.5">{item.title}</h3>
                  <p className="text-xs text-[#4a5d52] mt-1">{item.summary}</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 sm:items-center pt-2 border-t border-[#eef3f0]">
                <input
                  placeholder="Catatan revisi (jika meminta perbaikan)..."
                  value={revisionNote[item.id] ?? item.revisionNote ?? ''}
                  onChange={(e) => setRevisionNote((p) => ({ ...p, [item.id]: e.target.value }))}
                  className="flex-1 px-3 py-1.5 text-xs border border-[#dde6e1]"
                />
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  {item.status === 'draft' && (
                    <button type="button" onClick={() => transition(item, 'pending_approval')} className="px-2.5 py-1.5 text-xs border border-[#dde6e1] hover:bg-[#f7faf8]">
                      Ajukan
                    </button>
                  )}
                  {(item.status === 'pending_approval' || item.status === 'draft') && (
                    <>
                      <button type="button" onClick={() => transition(item, 'revision_requested')} className="px-2.5 py-1.5 text-xs border border-[#e6c4b8] text-[#7a230b]">
                        Minta Revisi
                      </button>
                      <button type="button" onClick={() => transition(item, 'approved')} className="px-2.5 py-1.5 text-xs border border-[#0f5132] text-[#0f5132]">
                        Setujui
                      </button>
                    </>
                  )}
                  {(item.status === 'approved' || item.status === 'revision_requested') && (
                    <button type="button" onClick={() => transition(item, 'published')} className="px-2.5 py-1.5 text-xs bg-[#0f5132] text-white font-semibold">
                      Publikasikan
                    </button>
                  )}
                  {item.status === 'published' && (
                    <button type="button" onClick={() => transition(item, 'archived')} className="px-2.5 py-1.5 text-xs border border-[#dde6e1] text-[#4a5d52]">
                      Arsipkan
                    </button>
                  )}
                  {confirmDeleteId === item.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleDeleteNews(item)}
                        className="px-2.5 py-1.5 text-xs bg-[#7a230b] text-white font-semibold"
                      >
                        Yakin Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 text-xs border border-[#dde6e1]"
                      >
                        Batal
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-[#e6c4b8] text-[#7a230b] hover:bg-[#fdf5f2]"
                    >
                      <Trash2 className="w-3 h-3" /> Hapus
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
