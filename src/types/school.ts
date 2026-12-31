import type { Timestamp } from 'firebase/firestore';

export enum UserRole {
  ADMIN = 'admin',
  KEPALA_SEKOLAH = 'kepala_sekolah',
  GURU = 'guru',
  SISWA = 'siswa',
  ORANG_TUA = 'orang_tua',
}

export type NewsStatus =
  | 'draft'
  | 'pending_approval'
  | 'revision_requested'
  | 'approved'
  | 'published'
  | 'archived';

export type ForumGroup = 'guru' | 'siswa' | 'orang_tua';

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    shortLabel: string;
    loginPath: string;
    dashboardPath: string;
    description: string;
  }
> = {
  [UserRole.ADMIN]: {
    label: 'Administrator',
    shortLabel: 'Admin',
    loginPath: '/login/admin',
    dashboardPath: '/dashboard/admin',
    description: 'Pengelolaan akun, data sekolah, pengumuman, agenda, moderasi, dan persetujuan berita.',
  },
  [UserRole.KEPALA_SEKOLAH]: {
    label: 'Kepala Sekolah',
    shortLabel: 'Kepala Sekolah',
    loginPath: '/login/kepala-sekolah',
    dashboardPath: '/dashboard/kepala-sekolah',
    description: 'Pemantauan read-only informasi sekolah, agenda, publikasi berita, dan log aktivitas.',
  },
  [UserRole.GURU]: {
    label: 'Guru & Wali Kelas',
    shortLabel: 'Guru',
    loginPath: '/login/guru',
    dashboardPath: '/dashboard/guru',
    description: 'Pengelolaan materi ajar tautan, tugas siswa, umpan balik, pengajuan berita, dan forum guru.',
  },
  [UserRole.SISWA]: {
    label: 'Siswa',
    shortLabel: 'Siswa',
    loginPath: '/login/siswa',
    dashboardPath: '/dashboard/siswa',
    description: 'Akses kelas, materi pembelajaran, pengumpulan tugas, perpustakaan, dan forum ramah anak.',
  },
  [UserRole.ORANG_TUA]: {
    label: 'Orang Tua / Wali',
    shortLabel: 'Orang Tua',
    loginPath: '/login/orang-tua',
    dashboardPath: '/dashboard/orang-tua',
    description: 'Pantau profil, kelas, materi, tugas, dan pengumuman khusus anak yang terhubung.',
  },
};

export const ROLE_SLUG_MAP: Record<string, UserRole> = {
  admin: UserRole.ADMIN,
  'kepala-sekolah': UserRole.KEPALA_SEKOLAH,
  guru: UserRole.GURU,
  siswa: UserRole.SISWA,
  'orang-tua': UserRole.ORANG_TUA,
};

export const NEWS_STATUS_LABELS: Record<NewsStatus, string> = {
  draft: 'Draf',
  pending_approval: 'Menunggu Persetujuan',
  revision_requested: 'Perlu Revisi',
  approved: 'Disetujui',
  published: 'Dipublikasikan',
  archived: 'Diarsipkan',
};

export interface StandardDoc {
  id: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
  createdBy: string;
  status: string;
}

export interface FeaturedProgram {
  number: string;
  title: string;
  description: string;
}

export interface SchoolSetting extends StandardDoc {
  schoolName: string;
  tagline?: string;
  npsn?: string;
  accreditation?: string;
  address?: string;
  phone?: string;
  email?: string;
  serviceHours?: string;
  principalName?: string;
  principalMessage?: string;
  vision?: string;
  mission?: string;
  studentCount?: number;
  teacherCount?: number;
  classCount?: number;
  achievementCount?: number;
  ppdbInfo?: string;
  ppdbSchedule?: string;
  featuredPrograms?: FeaturedProgram[];
  logoUrl?: string;
  principalPhotoUrl?: string;
  status: 'active' | 'inactive';
}

export interface UserAccount extends StandardDoc {
  uid?: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: 'active' | 'inactive';
  linkedProfileId?: string;
  classId?: string;
}

export interface ActivityLog extends StandardDoc {
  action: string;
  module: string;
  description: string;
  actorUid: string;
  actorName?: string;
  actorRole: string;
  targetId?: string;
  status: 'recorded';
}

export interface Teacher extends StandardDoc {
  nip?: string;
  fullName: string;
  position: string;
  subjectSpecialty?: string;
  education?: string;
  bio?: string;
  isPublic?: boolean;
  userUid?: string;
  photoUrl?: string;
  status: 'active' | 'inactive';
}

export interface Student extends StandardDoc {
  nisn?: string;
  fullName: string;
  gender?: 'L' | 'P';
  classId: string;
  className?: string;
  academicYearId?: string;
  userUid?: string;
  extracurricular?: string;
  status: 'active' | 'inactive' | 'graduated';
}

export interface ParentProfile extends StandardDoc {
  fullName: string;
  phone?: string;
  email?: string;
  relationshipLabel?: string;
  userUid?: string;
  status: 'active' | 'inactive';
}

export interface ParentStudentLink extends StandardDoc {
  parentId: string;
  parentUserUid: string;
  studentId: string;
  studentClassId?: string;
  relationType: 'ayah' | 'ibu' | 'wali';
  status: 'active' | 'inactive';
}

export interface AcademicYear extends StandardDoc {
  name: string;
  semester: 'Ganjil' | 'Genap';
  isCurrent?: boolean;
  status: 'active' | 'inactive';
}

export interface SchoolClass extends StandardDoc {
  name: string;
  gradeLevel: number;
  homeroomTeacherId?: string;
  homeroomTeacherName?: string;
  academicYearId?: string;
  scheduleSummary?: string;
  status: 'active' | 'inactive';
}

export interface Subject extends StandardDoc {
  code: string;
  name: string;
  group?: 'Wajib' | 'Keislaman' | 'Muatan Lokal';
  status: 'active' | 'inactive';
}

export interface Announcement extends StandardDoc {
  title: string;
  content: string;
  category?: string;
  priority: 'rendah' | 'normal' | 'penting';
  audience: 'public' | 'all' | 'guru' | 'siswa' | 'orang_tua' | 'class';
  targetClassId?: string;
  attachmentUrl?: string;
  publishDate?: string;
  expiryDate?: string;
  status: 'active' | 'inactive' | 'archived';
}

export interface AnnouncementRead extends StandardDoc {
  announcementId: string;
  userUid: string;
  userRole?: string;
  status: 'read';
}

export interface SchoolEvent extends StandardDoc {
  title: string;
  date: string;
  time?: string;
  location: string;
  description?: string;
  audience: 'all' | 'guru' | 'siswa' | 'orang_tua';
  status: 'scheduled' | 'completed' | 'cancelled';
}

export interface NewsArticle extends StandardDoc {
  title: string;
  slug?: string;
  category: string;
  summary: string;
  content: string;
  coverUrl?: string;
  authorName?: string;
  authorUid: string;
  revisionNote?: string;
  publishedAt?: string;
  status: NewsStatus;
}

export interface SchoolDocument extends StandardDoc {
  title: string;
  category: string;
  description?: string;
  externalUrl: string;
  fileFormat?: string;
  allowedRoles?: string[];
  status: 'active' | 'inactive';
}

export interface LearningMaterial extends StandardDoc {
  title: string;
  description?: string;
  classId: string;
  className?: string;
  subjectId?: string;
  subjectName?: string;
  materialType: 'pdf' | 'video' | 'tautan' | 'berkas';
  externalUrl: string;
  teacherUid?: string;
  teacherName?: string;
  status: 'active' | 'inactive';
}

export interface Assignment extends StandardDoc {
  title: string;
  instructions: string;
  classId: string;
  className?: string;
  subjectName?: string;
  dueDate: string;
  referenceUrl?: string;
  teacherUid?: string;
  teacherName?: string;
  status: 'active' | 'closed';
}

export interface Submission extends StandardDoc {
  assignmentId: string;
  assignmentTitle?: string;
  classId: string;
  studentId?: string;
  studentUid: string;
  studentName: string;
  answerText?: string;
  externalUrl?: string;
  feedback?: string;
  reviewedBy?: string;
  status: 'submitted' | 'reviewed';
}

export interface Book extends StandardDoc {
  title: string;
  author: string;
  category: string;
  year?: string;
  summary?: string;
  externalUrl: string;
  coverUrl?: string;
  isPublic?: boolean;
  status: 'active' | 'inactive';
}

export interface Album extends StandardDoc {
  title: string;
  description?: string;
  coverUrl?: string;
  eventDate?: string;
  visibility: 'public' | 'internal';
  status: 'active' | 'inactive';
}

export interface GalleryItem extends StandardDoc {
  albumId: string;
  title: string;
  caption?: string;
  imageUrl: string;
  visibility: 'public' | 'internal';
  status: 'active' | 'hidden';
}

export interface ForumTopic extends StandardDoc {
  forumGroup: ForumGroup;
  title: string;
  body: string;
  authorUid: string;
  authorName: string;
  authorRole: string;
  commentCount?: number;
  status: 'active' | 'hidden';
}

export interface ForumComment extends StandardDoc {
  topicId: string;
  forumGroup: ForumGroup;
  body: string;
  authorUid: string;
  authorName: string;
  authorRole: string;
  status: 'active' | 'hidden';
}

export interface ForumReport extends StandardDoc {
  targetType: 'topic' | 'comment';
  targetId: string;
  topicId?: string;
  forumGroup: ForumGroup;
  targetExcerpt?: string;
  reason: string;
  reporterUid: string;
  reporterName?: string;
  reporterRole?: string;
  moderationNote?: string;
  status: 'open' | 'hidden_content' | 'dismissed';
}

export interface AchievementItem {
  id: string;
  title: string;
  studentOrTeam: string;
  level: string;
  year: string;
  category: string;
  description: string;
}

export type PpdbStatus =
  | 'submitted'
  | 'revision_needed'
  | 'verified'
  | 'accepted'
  | 'rejected';

export const PPDB_STATUS_LABELS: Record<PpdbStatus, string> = {
  submitted: 'Menunggu Verifikasi Pemberkasan',
  revision_needed: 'Perlu Perbaikan Berkas',
  verified: 'Terverifikasi Pemberkasan',
  accepted: 'Diterima',
  rejected: 'Belum Memenuhi Syarat',
};

export interface PpdbRegistration extends StandardDoc {
  regNumber: string;
  verificationCode: string;
  academicYear: string;
  wave: string;
  childName: string;
  gender: 'L' | 'P';
  birthPlace: string;
  birthDate: string;
  nik?: string;
  nisn?: string;
  religion?: string;
  childOrder?: string;
  schoolOrigin?: string;
  fatherName?: string;
  fatherJob?: string;
  motherName?: string;
  motherJob?: string;
  guardianName?: string;
  parentName: string;
  parentPhone: string;
  parentEmail?: string;
  address: string;
  agreeCopyFamilyCard?: boolean;
  agreeCopyParentId?: boolean;
  agreeDiploma?: boolean;
  agreeDataTruth?: boolean;
  physicalDocsAgreed?: boolean;
  birthCertUrl?: string;
  familyCardUrl?: string;
  photoUrl?: string;
  healthCertUrl?: string;
  submittedDate: string;
  verifiedAt?: string;
  verifiedBy?: string;
  verificationNote?: string;
  status: PpdbStatus;
}

export interface PpdbReceipt extends StandardDoc {
  regNumber: string;
  verificationCode: string;
  academicYear: string;
  wave: string;
  childName: string;
  gender: 'L' | 'P';
  submittedDate: string;
  verifiedAt?: string;
  verifiedBy?: string;
  verificationNote?: string;
  hasDocsComplete?: boolean;
  physicalDocsAgreed?: boolean;
  status: PpdbStatus;
}

