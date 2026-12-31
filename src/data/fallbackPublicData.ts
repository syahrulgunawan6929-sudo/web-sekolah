import type {
  AchievementItem,
  SchoolSetting,
} from '../types/school';

export const SCHOOL_IMAGES = {
  principal: '/src/assets/images/principal_portrait_1798294782458.jpg',
  quranHall: '/src/assets/images/students_quran_reading_1798294782383.jpg',
  scienceClass: '/src/assets/images/science_classroom_1798294782155.jpg',
  library: '/src/assets/images/school_library_1798294780605.jpg',
  gardenActivity: '/src/assets/images/scouts_outdoor_activity_1798294782226.jpg',
  campusCourtyard: '/src/assets/images/hero_school_campus_1798294782197.jpg',
};

export const DEFAULT_SETTINGS: SchoolSetting = {
  id: 'school_profile',
  schoolName: 'SD AL MARHAMAH',
  tagline: 'Menumbuhkan Generasi Qurani, Berakhlak Mulia, Cerdas, dan Peduli Sesama',
  npsn: '',
  accreditation: '',
  address: '',
  phone: '',
  email: '',
  serviceHours: '',
  principalName: '',
  principalMessage: '',
  principalPhotoUrl: '',
  logoUrl: '',
  vision: '',
  mission: '',
  studentCount: 0,
  teacherCount: 0,
  classCount: 0,
  achievementCount: 0,
  ppdbInfo: '',
  ppdbSchedule: '',
  status: 'active',
  createdBy: 'system',
};

export const FEATURED_PROGRAMS = [
  {
    number: '01',
    title: 'Tahfidz & Pembiasaan Adab',
    description:
      'Program hafalan Juz 30 bertahap, sholat Dhuha berjamaah, dan pembiasaan doa harian yang terintegrasi sepanjang jam sekolah.',
  },
  {
    number: '02',
    title: 'Literasi & Sains Kontekstual',
    description:
      'Pembelajaran aktif berbasis pengamatan alam, membaca kritis, dan numerasi aplikatif yang menumbuhkan rasa ingin tahu.',
  },
  {
    number: '03',
    title: 'Ekstrakurikuler Ramah Anak',
    description:
      'Pilihan kegiatan Pramuka, Panahan, Kaligrafi, Seni Islami, dan Klub Sains untuk menyalurkan bakat dan kerja sama siswa.',
  },
  {
    number: '04',
    title: 'Sinergi Sekolah & Keluarga',
    description:
      'Portal informasi terpisah untuk orang tua dan guru guna memastikan pendampingan belajar anak berjalan selaras.',
  },
];

export const ACHIEVEMENTS_LIST: AchievementItem[] = [];

export const EXTRACURRICULAR_LIST = [
  {
    name: 'Pramuka Siaga & Penggalang',
    schedule: 'Sesuai jadwal sekolah',
    mentor: 'Pembina Ekstrakurikuler',
    description: 'Melatih kemandirian, disiplin, baris-berbaris, dan kepedulian sesama.',
  },
  {
    name: 'Tahfidz Lanjutan',
    schedule: 'Sesuai jadwal sekolah',
    mentor: 'Pembina Ekstrakurikuler',
    description: 'Penguatan hafalan Juz 30 dan surat-surat pilihan dengan bimbingan tajwid.',
  },
  {
    name: 'Kaligrafi & Seni Islami',
    schedule: 'Sesuai jadwal sekolah',
    mentor: 'Pembina Ekstrakurikuler',
    description: 'Pengenalan seni tulis indah huruf Arab (khat naskhi) dan kreativitas dekoratif.',
  },
  {
    name: 'Klub Sains & Numerasi',
    schedule: 'Sesuai jadwal sekolah',
    mentor: 'Pembina Ekstrakurikuler',
    description: 'Eksperimen sains sederhana dan latihan pemecahan masalah matematika ceria.',
  },
  {
    name: 'Panahan Tradisional Anak',
    schedule: 'Sesuai jadwal sekolah',
    mentor: 'Pembina Ekstrakurikuler',
    description: 'Olahraga sunnah untuk melatih fokus, ketenangan, dan postur tubuh anak.',
  },
];

/** Daftar ID dokumen demo lama agar Admin dapat membersihkannya tanpa menyentuh data asli. */
export const DEMO_DOC_IDS: Record<string, string[]> = {
  academic_years: ['ay_2026_2027_ganjil'],
  classes: ['cls_1a', 'cls_4a', 'cls_5a'],
  subjects: ['sub_pai', 'sub_tahfidz', 'sub_ipas', 'sub_mtk', 'sub_bindo', 'sub_barab'],
  teachers: ['tch_1', 'tch_2', 'tch_3', 'tch_4', 'tch_5', 'tch_6', 'tch_7', 'tch_8'],
  students: ['std_101', 'std_102'],
  parents: ['prt_201'],
  parent_students: ['prt_201__std_101'],
  announcements: ['ann_1', 'ann_2', 'ann_3', 'ann_guru_1', 'ann_ortu_1'],
  events: ['evt_1', 'evt_2', 'evt_3', 'evt_4'],
  news: ['news_1', 'news_2', 'news_3', 'news_4', 'news_pending_1'],
  documents: ['doc_1', 'doc_2', 'doc_3'],
  materials: ['mat_1', 'mat_2'],
  assignments: ['asg_1', 'asg_2'],
  books: ['book_1', 'book_2', 'book_3', 'book_4', 'book_5', 'book_6'],
  albums: ['alb_1', 'alb_2', 'alb_3'],
  gallery_items: ['gal_1', 'gal_2', 'gal_3', 'gal_4'],
  forum_topics: ['top_guru_1', 'top_siswa_1', 'top_ortu_1'],
};
