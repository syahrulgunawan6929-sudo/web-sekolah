import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  ClipboardList,
  Image as ImageIcon,
  LayoutDashboard,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  formatIndonesianDate,
  generateId,
  isValidResourceUrlOrEmpty,
  sanitizeMultiline,
} from '../../lib/validation';
import { DashboardShell, type DashboardTabItem } from '../../components/dashboard/DashboardShell';
import { AnnouncementsModule } from '../../components/dashboard/AnnouncementsModule';
import { EventsCalendarModule } from '../../components/dashboard/EventsCalendarModule';
import {
  DigitalLibraryModule,
  GalleryInternalModule,
} from '../../components/dashboard/DocumentsLibraryGalleryModules';
import { ForumModule } from '../../components/dashboard/ForumModule';
import { SiswaServiceView } from '../../components/dashboard/ServicesModules';
import { FileUploadField } from '../../components/shared/FileUploadField';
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
  type SchoolClass,
  type SchoolEvent,
  type Student,
  type Submission,
} from '../../types/school';

const TABS: DashboardTabItem[] = [
  { id: 'overview', label: 'Kelas & Jadwal', icon: LayoutDashboard, group: 'Belajar' },
  { id: 'announcements', label: 'Pengumuman', icon: Bell, group: 'Belajar' },
  { id: 'events', label: 'Agenda Sekolah', icon: Calendar, group: 'Belajar' },
  { id: 'materials', label: 'Materi Belajar', icon: BookOpen, group: 'Belajar' },
  { id: 'assignments', label: 'Tugas & Pengumpulan', icon: ClipboardList, group: 'Belajar' },
  { id: 'library', label: 'Perpustakaan', icon: BookOpen, group: 'Layanan Siswa' },
  { id: 'gallery', label: 'Galeri Kegiatan', icon: ImageIcon, group: 'Layanan Siswa' },
  { id: 'forum', label: 'Forum Siswa', icon: MessageSquare, group: 'Layanan Siswa' },
  { id: 'service', label: 'Ekstrakurikuler & Layanan', icon: Sparkles, group: 'Layanan Siswa' },
];

export function SiswaDashboard() {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [studentInfo, setStudentInfo] = useState<Student | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);

  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [linkDrafts, setLinkDrafts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');

  const uid = profile?.uid || profile?.id || '';

  const loadAll = useCallback(async () => {
    if (!uid) return;
    try {
      const [
        stSnap, cSnap, aSnap, rSnap, eSnap, mSnap, asgSnap, subSnap, bSnap, albSnap, gSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'students'), where('userUid', '==', uid), limit(1))),
        getDocs(query(collection(db, 'classes'), limit(20))),
        getDocs(
          query(
            collection(db, 'announcements'),
            where('status', '==', 'active'),
            where('audience', 'in', ['public', 'all', 'siswa', 'class']),
            limit(40),
          ),
        ),
        getDocs(query(collection(db, 'announcement_reads'), where('userUid', '==', uid), limit(100))),
        getDocs(query(collection(db, 'events'), where('audience', 'in', ['all', 'siswa']), limit(40))),
        getDocs(query(collection(db, 'materials'), where('status', '==', 'active'), limit(50))),
        getDocs(
          query(
            collection(db, 'assignments'),
            where('status', 'in', ['active', 'closed']),
            limit(50),
          ),
        ),
        getDocs(query(collection(db, 'submissions'), where('studentUid', '==', uid), limit(50))),
        getDocs(query(collection(db, 'books'), limit(50))),
        getDocs(query(collection(db, 'albums'), limit(30))),
        getDocs(query(collection(db, 'gallery_items'), limit(50))),
      ]);
      const st = stSnap.empty ? null : (stSnap.docs[0].data() as Student);
      setStudentInfo(st);
      setClasses(cSnap.docs.map((d) => d.data() as SchoolClass));
      const targetClassId = st?.classId || profile?.classId || '';
      const anns = aSnap.docs
        .map((d) => d.data() as Announcement)
        .filter((a) => a.status === 'active' && (a.audience !== 'class' || a.targetClassId === targetClassId));
      setAnnouncements(anns);
      setReadIds(new Set(rSnap.docs.map((d) => (d.data() as AnnouncementRead).announcementId)));
      setEvents(eSnap.docs.map((d) => d.data() as SchoolEvent));
      const allMat = mSnap.docs.map((d) => d.data() as LearningMaterial);
      setMaterials(targetClassId ? allMat.filter((m) => m.classId === targetClassId) : allMat);
      const allAsg = asgSnap.docs.map((d) => d.data() as Assignment);
      setAssignments(targetClassId ? allAsg.filter((a) => a.classId === targetClassId) : allAsg);
      setSubmissions(subSnap.docs.map((d) => d.data() as Submission));
      setBooks(bSnap.docs.map((d) => d.data() as Book));
      setAlbums(albSnap.docs.map((d) => d.data() as Album));
      setGalleryItems(gSnap.docs.map((d) => d.data() as GalleryItem));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'siswa_dashboard');
    }
  }, [uid, profile?.classId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!profile) return null;

  const myClass = classes.find((c) => c.id === (studentInfo?.classId || profile.classId));

  const handleSubmitAssignment = async (asg: Assignment) => {
    const text = sanitizeMultiline(answerDrafts[asg.id] || '', 2000);
    const url = (linkDrafts[asg.id] || '').trim();
    if (!text && !url) {
      setNotice('Tuliskan jawaban ringkas, unggah berkas, atau sertakan tautan terlebih dahulu.');
      return;
    }
    if (!isValidResourceUrlOrEmpty(url)) {
      setNotice('Lampiran tugas wajib berupa berkas terunggah atau tautan https:// yang valid.');
      return;
    }
    const id = generateId('sub');
    await setDoc(doc(db, 'submissions', id), {
      id,
      assignmentId: asg.id,
      assignmentTitle: asg.title,
      classId: asg.classId,
      studentId: studentInfo?.id || profile.linkedProfileId || uid,
      studentUid: uid,
      studentName: studentInfo?.fullName || profile.displayName,
      answerText: text,
      externalUrl: url,
      feedback: '',
      reviewedBy: '',
      status: 'submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: uid,
    });
    setNotice(`Tugas "${asg.title}" berhasil dikumpulkan.`);
    setAnswerDrafts((p) => ({ ...p, [asg.id]: '' }));
    setLinkDrafts((p) => ({ ...p, [asg.id]: '' }));
    void loadAll();
  };

  return (
    <DashboardShell role={UserRole.SISWA} tabs={TABS} activeTab={activeTab} onSelectTab={setActiveTab}>
      {notice && (
        <div className="mb-4 px-3 py-2 bg-[#e9f2ed] border border-[#c9dcd2] text-xs text-[#0f5132]">
          {notice}
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#dde6e1] p-5">
            <p className="text-xs text-[#0f5132] font-medium mb-1">Assalamu’alaikum,</p>
            <h2 className="font-serif text-xl font-semibold text-[#111c16]">
              {studentInfo?.fullName || profile.displayName}
            </h2>
            <p className="text-xs text-[#4a5d52] mt-1">
              Kelas: <strong className="text-[#111c16]">{myClass?.name || studentInfo?.className || 'Belum ditetapkan'}</strong>
              {myClass?.homeroomTeacherName ? ` · Wali Kelas: ${myClass.homeroomTeacherName}` : ''}
            </p>
            {myClass?.scheduleSummary && (
              <p className="text-xs text-[#4a5d52] mt-3 pt-3 border-t border-[#eef3f0]">
                Jadwal Ringkas: {myClass.scheduleSummary}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-white border border-[#dde6e1] p-4">
              <p className="font-mono text-2xl font-semibold text-[#0f5132] tabular-nums">{materials.length}</p>
              <p className="text-xs text-[#4a5d52] mt-1">Materi Kelas</p>
            </div>
            <div className="bg-white border border-[#dde6e1] p-4">
              <p className="font-mono text-2xl font-semibold text-[#0f5132] tabular-nums">{assignments.length}</p>
              <p className="text-xs text-[#4a5d52] mt-1">Tugas Aktif</p>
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
          onRefresh={loadAll}
        />
      )}

      {activeTab === 'events' && (
        <EventsCalendarModule events={events} canManage={false} actor={profile} onRefresh={loadAll} />
      )}

      {activeTab === 'materials' && (
        <div className="bg-white border border-[#dde6e1] divide-y divide-[#eef3f0]">
          {materials.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#4a5d52]">Belum ada materi pembelajaran untuk kelasmu.</p>
          ) : (
            materials.map((m) => (
              <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-[#4a5d52]">{m.subjectName || 'Materi'} · {m.materialType.toUpperCase()}</p>
                  <h3 className="text-sm font-semibold text-[#111c16]">{m.title}</h3>
                  {m.description && <p className="text-xs text-[#4a5d52]">{m.description}</p>}
                </div>
                <ResourceLinkButton
                  url={m.externalUrl}
                  externalLabel="Buka Materi"
                  downloadLabel="Unduh Materi"
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#e9f2ed] text-[#0f5132] text-xs font-semibold shrink-0 hover:bg-[#d7e8df]"
                />
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'assignments' && (
        <div className="space-y-4">
          {assignments.length === 0 ? (
            <div className="bg-white border border-[#dde6e1] p-8 text-center text-sm text-[#4a5d52]">
              Belum ada tugas aktif untuk kelasmu.
            </div>
          ) : (
            assignments.map((asg) => {
              const existingSub = submissions.find((s) => s.assignmentId === asg.id);
              return (
                <div key={asg.id} className="bg-white border border-[#dde6e1] p-5 space-y-3">
                  <div>
                    <p className="text-xs text-[#4a5d52]">
                      {asg.subjectName || 'Tugas'} · Tenggat: <strong className="tabular-nums">{formatIndonesianDate(asg.dueDate)}</strong>
                    </p>
                    <h3 className="font-serif text-base font-semibold text-[#111c16] mt-0.5">{asg.title}</h3>
                    <p className="text-xs text-[#28382f] mt-1 leading-relaxed">{asg.instructions}</p>
                    {asg.referenceUrl && (
                      <div className="mt-2">
                        <ResourceLinkButton
                          url={asg.referenceUrl}
                          externalLabel="Lihat Panduan"
                          downloadLabel="Unduh Panduan"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f5132] hover:underline"
                        />
                      </div>
                    )}
                  </div>

                  {existingSub ? (
                    <div className="bg-[#f0f5f2] border border-[#c9dcd2] p-3 text-xs space-y-1">
                      <p className="font-semibold text-[#0f5132]">
                        Sudah Dikumpulkan ({existingSub.status === 'reviewed' ? 'Sudah Ditinjau Guru' : 'Menunggu Tinjauan'})
                      </p>
                      {existingSub.answerText && <p className="text-[#28382f]">Jawaban: {existingSub.answerText}</p>}
                      {existingSub.externalUrl && (
                        <div className="pt-1">
                          <ResourceLinkButton
                            url={existingSub.externalUrl}
                            externalLabel="Lihat Tautan Tugas"
                            downloadLabel="Unduh Berkas Terkumpul"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f5132] hover:underline"
                          />
                        </div>
                      )}
                      {existingSub.feedback && (
                        <p className="text-[#111c16] pt-1 border-t border-[#c9dcd2]">
                          <strong>Umpan Balik Guru:</strong> {existingSub.feedback}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-[#eef3f0] space-y-3">
                      <textarea
                        rows={2}
                        placeholder="Tuliskan jawaban ringkas..."
                        value={answerDrafts[asg.id] || ''}
                        onChange={(e) => setAnswerDrafts((p) => ({ ...p, [asg.id]: e.target.value }))}
                        className="w-full px-3 py-2 text-xs border border-[#dde6e1]"
                      />
                      <FileUploadField
                        label="Lampiran Tugas (Semua Jenis Berkas / Tautan)"
                        value={linkDrafts[asg.id] || ''}
                        onChange={(val) => setLinkDrafts((p) => ({ ...p, [asg.id]: val }))}
                        module="submissions"
                        visibility="internal"
                        actorUid={uid}
                        studentId={studentInfo?.id || profile.linkedProfileId || uid}
                        compact
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleSubmitAssignment(asg)}
                          className="px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold shrink-0 hover:bg-[#0a3a23]"
                        >
                          Kumpulkan Tugas
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'library' && (
        <DigitalLibraryModule books={books} canManage={false} actor={profile} onRefresh={loadAll} />
      )}
      {activeTab === 'gallery' && (
        <GalleryInternalModule albums={albums} items={galleryItems} canManage={false} actor={profile} onRefresh={loadAll} />
      )}
      {activeTab === 'forum' && <ForumModule forumGroup="siswa" actor={profile} />}
      {activeTab === 'service' && <SiswaServiceView extracurricular={studentInfo?.extracurricular} />}
    </DashboardShell>
  );
}
