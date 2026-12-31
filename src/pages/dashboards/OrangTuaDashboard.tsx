import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  ClipboardList,
  Image as ImageIcon,
  LayoutDashboard,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { formatIndonesianDate } from '../../lib/validation';
import { DashboardShell, type DashboardTabItem } from '../../components/dashboard/DashboardShell';
import { AnnouncementsModule } from '../../components/dashboard/AnnouncementsModule';
import { EventsCalendarModule } from '../../components/dashboard/EventsCalendarModule';
import {
  DigitalLibraryModule,
  GalleryInternalModule,
} from '../../components/dashboard/DocumentsLibraryGalleryModules';
import { ForumModule } from '../../components/dashboard/ForumModule';
import { OrangTuaServiceView } from '../../components/dashboard/ServicesModules';
import { ResourceLinkButton } from '../../components/shared/ResourceLinkButton';
import {
  UserRole,
  type Album,
  type Announcement,
  type AnnouncementRead,
  type Assignment,
  type Book,
  type GalleryItem,
  type LearningMaterial,
  type ParentStudentLink,
  type SchoolClass,
  type SchoolEvent,
  type Student,
  type Submission,
} from '../../types/school';

const TABS: DashboardTabItem[] = [
  { id: 'overview', label: 'Profil Anak Terhubung', icon: LayoutDashboard, group: 'Pantau Anak' },
  { id: 'announcements', label: 'Pengumuman', icon: Bell, group: 'Pantau Anak' },
  { id: 'learning', label: 'Materi & Tugas Anak', icon: ClipboardList, group: 'Pantau Anak' },
  { id: 'events', label: 'Agenda Sekolah', icon: Calendar, group: 'Pantau Anak' },
  { id: 'library', label: 'Perpustakaan', icon: BookOpen, group: 'Layanan Orang Tua' },
  { id: 'gallery', label: 'Galeri Sekolah', icon: ImageIcon, group: 'Layanan Orang Tua' },
  { id: 'forum', label: 'Forum Orang Tua', icon: MessageSquare, group: 'Layanan Orang Tua' },
  { id: 'service', label: 'Layanan & Ekstrakurikuler', icon: Users, group: 'Layanan Orang Tua' },
];

export function OrangTuaDashboard() {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [linkedStudents, setLinkedStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [childClass, setChildClass] = useState<SchoolClass | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);

  const uid = profile?.uid || profile?.id || '';

  // Step 1: Strictly verify ID-based parent_students binding FIRST
  const loadLinkedChildren = useCallback(async () => {
    if (!uid) return;
    setLoading(true);
    try {
      const linkSnap = await getDocs(
        query(
          collection(db, 'parent_students'),
          where('parentUserUid', '==', uid),
          where('status', '==', 'active'),
          limit(10),
        ),
      );
      const links = linkSnap.docs.map((d) => d.data() as ParentStudentLink);

      // Fetch ONLY linked student documents via direct ID getDoc
      const studentDocs = await Promise.all(
        links.map((lk) => getDoc(doc(db, 'students', lk.studentId)).catch(() => null)),
      );
      const verifiedStudents = studentDocs
        .filter((s): s is NonNullable<typeof s> => Boolean(s && s.exists()))
        .map((s) => s.data() as Student);

      setLinkedStudents(verifiedStudents);
      const firstId = verifiedStudents[0]?.id || '';
      setSelectedStudentId((prev) =>
        prev && verifiedStudents.some((s) => s.id === prev) ? prev : firstId,
      );

      // General parent-scoped collections
      const [eSnap, rSnap, bSnap, albSnap, gSnap] = await Promise.all([
        getDocs(query(collection(db, 'events'), where('audience', 'in', ['all', 'orang_tua']), limit(40))),
        getDocs(query(collection(db, 'announcement_reads'), where('userUid', '==', uid), limit(100))),
        getDocs(query(collection(db, 'books'), limit(50))),
        getDocs(query(collection(db, 'albums'), limit(30))),
        getDocs(query(collection(db, 'gallery_items'), limit(50))),
      ]);
      setEvents(eSnap.docs.map((d) => d.data() as SchoolEvent));
      setReadIds(new Set(rSnap.docs.map((d) => (d.data() as AnnouncementRead).announcementId)));
      setBooks(bSnap.docs.map((d) => d.data() as Book));
      setAlbums(albSnap.docs.map((d) => d.data() as Album));
      setGalleryItems(gSnap.docs.map((d) => d.data() as GalleryItem));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'parent_students');
    } finally {
      setLoading(false);
    }
  }, [uid]);

  // Step 2: Load strictly isolated data ONLY for the selected verified child
  const loadChildScopedData = useCallback(async (child: Student) => {
    try {
      const [clsSnap, aSnap, mSnap, asgSnap, subSnap] = await Promise.all([
        getDoc(doc(db, 'classes', child.classId)),
        getDocs(
          query(
            collection(db, 'announcements'),
            where('status', '==', 'active'),
            where('audience', 'in', ['public', 'all', 'orang_tua', 'class']),
            limit(40),
          ),
        ),
        getDocs(
          query(
            collection(db, 'materials'),
            where('classId', '==', child.classId),
            where('status', '==', 'active'),
            limit(40),
          ),
        ),
        getDocs(
          query(
            collection(db, 'assignments'),
            where('classId', '==', child.classId),
            where('status', 'in', ['active', 'closed']),
            limit(40),
          ),
        ),
        getDocs(query(collection(db, 'submissions'), where('studentId', '==', child.id), limit(40))),
      ]);
      setChildClass(clsSnap.exists() ? (clsSnap.data() as SchoolClass) : null);
      setAnnouncements(
        aSnap.docs
          .map((d) => d.data() as Announcement)
          .filter((a) => a.status === 'active' && (a.audience !== 'class' || a.targetClassId === child.classId)),
      );
      setMaterials(mSnap.docs.map((d) => d.data() as LearningMaterial));
      setAssignments(asgSnap.docs.map((d) => d.data() as Assignment));
      setSubmissions(subSnap.docs.map((d) => d.data() as Submission));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `students/${child.id}`);
    }
  }, []);

  useEffect(() => {
    void loadLinkedChildren();
  }, [loadLinkedChildren]);

  useEffect(() => {
    const activeChild = linkedStudents.find((s) => s.id === selectedStudentId);
    if (activeChild) {
      void loadChildScopedData(activeChild);
    }
  }, [linkedStudents, selectedStudentId, loadChildScopedData]);

  if (!profile) return null;

  const activeChild = linkedStudents.find((s) => s.id === selectedStudentId) || null;

  return (
    <DashboardShell
      role={UserRole.ORANG_TUA}
      tabs={TABS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {loading ? (
        <div className="bg-white border border-[#dde6e1] p-10 text-center text-sm text-[#4a5d52]">
          Memverifikasi relasi ID anak...
        </div>
      ) : linkedStudents.length === 0 ? (
        <div className="bg-white border border-[#dde6e1] p-8 max-w-xl mx-auto text-center space-y-3">
          <ShieldCheck className="w-8 h-8 text-[#0f5132] mx-auto" />
          <h2 className="font-serif text-xl font-semibold text-[#111c16]">
            Akun Belum Terhubung ke Data Anak
          </h2>
          <p className="text-sm text-[#4a5d52] leading-relaxed">
            Demi privasi dan keamanan siswa, portal Orang Tua hanya menampilkan data anak yang telah
            dihubungkan secara resmi oleh Administrator melalui relasi ID <code>parent_students</code>.
          </p>
          <div className="bg-[#f7faf8] border border-[#dde6e1] p-3 text-xs text-left">
            <p className="text-[#4a5d52]">Sampaikan UID akun Anda kepada Administrator sekolah:</p>
            <code className="block font-mono text-[#0f5132] mt-1 break-all">{uid}</code>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Switcher if multiple verified children linked */}
          {linkedStudents.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 bg-white border border-[#dde6e1] p-3">
              <span className="text-xs font-medium text-[#4a5d52]">Pilih Ananda:</span>
              {linkedStudents.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStudentId(s.id)}
                  className={`px-3 py-1.5 text-xs font-semibold border ${
                    s.id === selectedStudentId
                      ? 'bg-[#0f5132] text-white border-[#0f5132]'
                      : 'bg-white border-[#dde6e1]'
                  }`}
                >
                  {s.fullName}
                </button>
              ))}
            </div>
          )}

          {activeTab === 'overview' && activeChild && (
            <div className="space-y-5">
              <div className="bg-white border border-[#dde6e1] p-5">
                <p className="text-xs text-[#0f5132] font-medium mb-1">
                  Profil Terverifikasi (Isolasi Relasi parent_students)
                </p>
                <h2 className="font-serif text-xl font-semibold text-[#111c16]">
                  {activeChild.fullName}
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 pt-4 border-t border-[#eef3f0] text-xs">
                  <div>
                    <dt className="text-[#4a5d52]">Kelas</dt>
                    <dd className="font-semibold text-[#111c16] mt-0.5">
                      {childClass?.name || activeChild.className || activeChild.classId}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4a5d52]">Wali Kelas</dt>
                    <dd className="font-semibold text-[#111c16] mt-0.5">
                      {childClass?.homeroomTeacherName || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4a5d52]">NISN</dt>
                    <dd className="font-mono text-[#111c16] mt-0.5 tabular-nums">
                      {activeChild.nisn || '-'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-white border border-[#dde6e1] p-4">
                  <p className="font-mono text-2xl font-semibold text-[#0f5132] tabular-nums">{materials.length}</p>
                  <p className="text-xs text-[#4a5d52] mt-1">Materi Kelas Ananda</p>
                </div>
                <div className="bg-white border border-[#dde6e1] p-4">
                  <p className="font-mono text-2xl font-semibold text-[#0f5132] tabular-nums">{assignments.length}</p>
                  <p className="text-xs text-[#4a5d52] mt-1">Tugas Kelas</p>
                </div>
                <div className="bg-white border border-[#dde6e1] p-4">
                  <p className="font-mono text-2xl font-semibold text-[#0f5132] tabular-nums">{submissions.length}</p>
                  <p className="text-xs text-[#4a5d52] mt-1">Tugas Terkumpul</p>
                </div>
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
              onRefresh={() => activeChild && loadChildScopedData(activeChild)}
            />
          )}

          {activeTab === 'learning' && activeChild && (
            <div className="space-y-5">
              <div className="bg-white border border-[#dde6e1] divide-y divide-[#eef3f0]">
                <div className="px-5 py-3 bg-[#f0f5f2] text-xs font-semibold">
                  Materi Kelas {childClass?.name || activeChild.className}
                </div>
                {materials.length === 0 ? (
                  <p className="p-6 text-xs text-[#4a5d52] text-center">Belum ada materi pada kelas ananda.</p>
                ) : (
                  materials.map((m) => (
                    <div key={m.id} className="p-4 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#4a5d52]">{m.subjectName} · {m.materialType.toUpperCase()}</p>
                        <p className="text-sm font-semibold text-[#111c16]">{m.title}</p>
                      </div>
                      <ResourceLinkButton
                        url={m.externalUrl}
                        externalLabel="Buka"
                        downloadLabel="Unduh"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f5132] hover:underline"
                      />
                    </div>
                  ))
                )}
              </div>

              <div className="bg-white border border-[#dde6e1] divide-y divide-[#eef3f0]">
                <div className="px-5 py-3 bg-[#f0f5f2] text-xs font-semibold">
                  Tugas &amp; Status Pengumpulan {activeChild.fullName}
                </div>
                {assignments.length === 0 ? (
                  <p className="p-6 text-xs text-[#4a5d52] text-center">Belum ada tugas pada kelas ananda.</p>
                ) : (
                  assignments.map((asg) => {
                    const sub = submissions.find((s) => s.assignmentId === asg.id);
                    return (
                      <div key={asg.id} className="p-4 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#111c16]">{asg.title}</h3>
                          <span className="text-xs font-semibold text-[#0f5132]">
                            {sub ? 'Sudah Dikumpulkan' : 'Belum Dikumpulkan'}
                          </span>
                        </div>
                        <p className="text-xs text-[#4a5d52]">
                          Tenggat: {formatIndonesianDate(asg.dueDate)} · {asg.subjectName}
                        </p>
                        {sub?.externalUrl && (
                          <div className="pt-1">
                            <ResourceLinkButton
                              url={sub.externalUrl}
                              externalLabel="Lihat Tautan Tugas"
                              downloadLabel="Unduh Berkas Anak"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f5132] hover:underline"
                            />
                          </div>
                        )}
                        {sub?.feedback && (
                          <p className="text-xs text-[#111c16] bg-[#f0f5f2] p-2 mt-1">
                            Umpan balik guru: {sub.feedback}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {activeTab === 'events' && (
            <EventsCalendarModule events={events} canManage={false} actor={profile} onRefresh={loadLinkedChildren} />
          )}
          {activeTab === 'library' && (
            <DigitalLibraryModule books={books} canManage={false} actor={profile} onRefresh={loadLinkedChildren} />
          )}
          {activeTab === 'gallery' && (
            <GalleryInternalModule albums={albums} items={galleryItems} canManage={false} actor={profile} onRefresh={loadLinkedChildren} />
          )}
          {activeTab === 'forum' && <ForumModule forumGroup="orang_tua" actor={profile} />}
          {activeTab === 'service' && (
            <OrangTuaServiceView childExtracurricular={activeChild?.extracurricular} />
          )}
        </div>
      )}
    </DashboardShell>
  );
}
