import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  FALLBACK_ALBUMS,
  FALLBACK_ANNOUNCEMENTS,
  FALLBACK_BOOKS,
  FALLBACK_GALLERY_ITEMS,
  FALLBACK_NEWS,
  FALLBACK_SETTINGS,
  FALLBACK_TEACHERS,
} from '../data/fallbackPublicData';
import { parentStudentLinkId } from './validation';

export async function isDemoSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'system', 'demo_seeded'));
    return snap.exists() && snap.data().seeded === true;
  } catch {
    return false;
  }
}

export async function runSeedDemoData(adminUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    const meta = () => ({
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: adminUid,
    });

    // 1. School settings
    batch.set(doc(db, 'settings', 'school_profile'), {
      ...FALLBACK_SETTINGS,
      ...meta(),
    });

    // 2. Academic year
    batch.set(doc(db, 'academic_years', 'ay_2026_2027_ganjil'), {
      id: 'ay_2026_2027_ganjil',
      name: '2026/2027',
      semester: 'Ganjil',
      isCurrent: true,
      status: 'active',
      ...meta(),
    });

    // 3. Classes
    const classes = [
      {
        id: 'cls_1a',
        name: 'Kelas 1A',
        gradeLevel: 1,
        homeroomTeacherId: 'tch_5',
        homeroomTeacherName: 'Dewi Kartika, S.Pd.',
        academicYearId: 'ay_2026_2027_ganjil',
        scheduleSummary: 'Senin–Jumat 07.00–12.00 WIB · Dhuha & Literasi Pagi',
        status: 'active',
      },
      {
        id: 'cls_4a',
        name: 'Kelas 4A',
        gradeLevel: 4,
        homeroomTeacherId: 'tch_2',
        homeroomTeacherName: 'Siti Aminah, S.Pd.',
        academicYearId: 'ay_2026_2027_ganjil',
        scheduleSummary: 'Senin: B. Indonesia & IPAS · Selasa: Matematika & Tahfidz · Rabu: PAI & PJOK · Kamis: IPAS & B. Arab · Jumat: Literasi & Jumat Bersih',
        status: 'active',
      },
      {
        id: 'cls_5a',
        name: 'Kelas 5A',
        gradeLevel: 5,
        homeroomTeacherId: 'tch_4',
        homeroomTeacherName: 'Nur Hidayati, S.Pd.',
        academicYearId: 'ay_2026_2027_ganjil',
        scheduleSummary: 'Senin: Matematika & B. Indonesia · Selasa: IPAS & Tahfidz · Rabu: PJOK & Seni · Kamis: Matematika & PAI · Jumat: Pramuka & Literasi',
        status: 'active',
      },
    ];
    for (const cls of classes) {
      batch.set(doc(db, 'classes', cls.id), { ...cls, ...meta() });
    }

    // 4. Subjects
    const subjects = [
      { id: 'sub_pai', code: 'PAI', name: 'Pendidikan Agama Islam & Budi Pekerti', group: 'Keislaman', status: 'active' },
      { id: 'sub_tahfidz', code: 'THF', name: 'Tahfidz Al-Qur’an', group: 'Keislaman', status: 'active' },
      { id: 'sub_ipas', code: 'IPAS', name: 'Ilmu Pengetahuan Alam & Sosial', group: 'Wajib', status: 'active' },
      { id: 'sub_mtk', code: 'MTK', name: 'Matematika', group: 'Wajib', status: 'active' },
      { id: 'sub_bindo', code: 'BIN', name: 'Bahasa Indonesia', group: 'Wajib', status: 'active' },
      { id: 'sub_barab', code: 'BAR', name: 'Bahasa Arab Dasar', group: 'Muatan Lokal', status: 'active' },
    ];
    for (const sub of subjects) {
      batch.set(doc(db, 'subjects', sub.id), { ...sub, ...meta() });
    }

    // 5. Teachers
    for (const t of FALLBACK_TEACHERS) {
      batch.set(doc(db, 'teachers', t.id), { ...t, ...meta() });
    }

    // 6. Demo Students & Parents & ID-based relationship
    const students = [
      {
        id: 'std_101',
        nisn: '0154829101',
        fullName: 'Aisyah Putri Ramadhani',
        gender: 'P',
        classId: 'cls_4a',
        className: 'Kelas 4A',
        academicYearId: 'ay_2026_2027_ganjil',
        userUid: '',
        extracurricular: 'Kaligrafi & Seni Islami, Tahfidz Lanjutan',
        status: 'active',
      },
      {
        id: 'std_102',
        nisn: '0148392014',
        fullName: 'Muhammad Zaky Al-Fatih',
        gender: 'L',
        classId: 'cls_5a',
        className: 'Kelas 5A',
        academicYearId: 'ay_2026_2027_ganjil',
        userUid: '',
        extracurricular: 'Panahan Tradisional Anak, Tahfidz Lanjutan',
        status: 'active',
      },
    ];
    for (const s of students) {
      batch.set(doc(db, 'students', s.id), { ...s, ...meta() });
    }

    batch.set(doc(db, 'parents', 'prt_201'), {
      id: 'prt_201',
      fullName: 'Hendra Wijaya',
      phone: '0812-8800-3421',
      email: 'hendra.wijaya@example.com',
      relationshipLabel: 'Ayah',
      userUid: '',
      status: 'active',
      ...meta(),
    });

    const linkId = parentStudentLinkId('prt_201', 'std_101');
    batch.set(doc(db, 'parent_students', linkId), {
      id: linkId,
      parentId: 'prt_201',
      parentUserUid: 'prt_201',
      studentId: 'std_101',
      studentClassId: 'cls_4a',
      relationType: 'ayah',
      status: 'active',
      ...meta(),
    });

    // 7. Announcements (public + internal roles)
    for (const ann of FALLBACK_ANNOUNCEMENTS) {
      batch.set(doc(db, 'announcements', ann.id), { ...ann, ...meta() });
    }
    batch.set(doc(db, 'announcements', 'ann_guru_1'), {
      id: 'ann_guru_1',
      title: 'Rapat Koordinasi Kurikulum Semester Genap',
      content:
        'Seluruh guru dan wali kelas diharapkan hadir pada Senin, 5 Januari 2027 pukul 13.30 WIB di Ruang Guru untuk membahas kalender kegiatan semester genap.',
      category: 'Internal Guru',
      priority: 'penting',
      audience: 'guru',
      publishDate: '2026-12-22',
      expiryDate: '2027-01-10',
      status: 'active',
      ...meta(),
    });
    batch.set(doc(db, 'announcements', 'ann_ortu_1'), {
      id: 'ann_ortu_1',
      title: 'Panduan Pendampingan Literasi Rumah Selama Liburan',
      content:
        'Ayah dan Bunda dapat mendampingi ananda membaca 15 menit setiap hari melalui buku cetak di rumah atau katalog Perpustakaan Digital pada portal ini.',
      category: 'Orang Tua',
      priority: 'normal',
      audience: 'orang_tua',
      publishDate: '2026-12-21',
      expiryDate: '2027-01-15',
      status: 'active',
      ...meta(),
    });

    // 8. Events
    const events = [
      {
        id: 'evt_1',
        title: 'Hari Pertama Masuk Semester Genap',
        date: '2027-01-04',
        time: '07.00 – 08.30 WIB',
        location: 'Lapangan Utama SD AL MARHAMAH',
        description: 'Apel pagi penyambutan siswa, doa bersama, dan pengarahan wali kelas.',
        audience: 'all',
        status: 'scheduled',
      },
      {
        id: 'evt_2',
        title: 'Rapat Koordinasi Guru & Kurikulum',
        date: '2027-01-05',
        time: '13.30 – 15.00 WIB',
        location: 'Ruang Guru Lantai 2',
        description: 'Penyusunan target tahfidz dan jadwal ekstrakurikuler semester genap.',
        audience: 'guru',
        status: 'scheduled',
      },
      {
        id: 'evt_3',
        title: 'Sosialisasi PPDB & Kunjungan Sekolah',
        date: '2027-01-16',
        time: '08.30 – 11.30 WIB',
        location: 'Aula Utama SD AL MARHAMAH',
        description: 'Sesi pengenalan program unggulan bagi calon orang tua murid.',
        audience: 'orang_tua',
        status: 'scheduled',
      },
      {
        id: 'evt_4',
        title: 'Jumat Bersih & Perawatan Kebun Edukasi',
        date: '2027-01-22',
        time: '07.30 – 09.00 WIB',
        location: 'Taman Belajar Belakang',
        description: 'Seluruh siswa membawa botol air minum dan merawat petak tanaman kelas masing-masing.',
        audience: 'siswa',
        status: 'scheduled',
      },
    ];
    for (const evt of events) {
      batch.set(doc(db, 'events', evt.id), { ...evt, ...meta() });
    }

    // 9. News (published + 1 draft + 1 pending_approval for workflow demo)
    for (const n of FALLBACK_NEWS) {
      batch.set(doc(db, 'news', n.id), {
        ...n,
        authorUid: adminUid,
        ...meta(),
      });
    }
    batch.set(doc(db, 'news', 'news_pending_1'), {
      id: 'news_pending_1',
      title: 'Persiapan Latihan Gabungan Pramuka Siaga Januari 2027',
      slug: 'persiapan-latihan-gabungan-pramuka-siaga',
      category: 'Ekstrakurikuler',
      summary: 'Draf berita persiapan kegiatan Pramuka Siaga yang menunggu persetujuan Admin.',
      content: 'Regu Pramuka SD AL MARHAMAH menyiapkan kegiatan latihan gabungan bersama gugus depan sekitar pada akhir Januari 2027.',
      authorName: 'Bambang Suryanto, S.Pd.',
      authorUid: adminUid,
      revisionNote: '',
      publishedAt: '',
      status: 'pending_approval',
      ...meta(),
    });

    // 10. Documents (External PDF links)
    const docs = [
      {
        id: 'doc_1',
        title: 'Kalender Akademik Tahun Ajaran 2026/2027',
        category: 'Akademik',
        description: 'Jadwal efektif belajar, libur semester, dan agenda kegiatan utama sekolah.',
        externalUrl: 'https://drive.google.com/file/d/1contoh-kalender-akademik/view',
        fileFormat: 'PDF',
        allowedRoles: ['admin', 'kepala_sekolah', 'guru', 'siswa', 'orang_tua'],
        status: 'active',
      },
      {
        id: 'doc_2',
        title: 'Tata Tertib Siswa & Panduan Seragam Sekolah',
        category: 'Kesiswaan',
        description: 'Pedoman kedisiplinan, adab lingkungan sekolah, dan ketentuan seragam harian.',
        externalUrl: 'https://drive.google.com/file/d/1contoh-tata-tertib/view',
        fileFormat: 'PDF',
        allowedRoles: ['admin', 'kepala_sekolah', 'guru', 'siswa', 'orang_tua'],
        status: 'active',
      },
      {
        id: 'doc_3',
        title: 'Format Perangkat Ajar & Modul Tematik Guru',
        category: 'Administrasi Guru',
        description: 'Templat dokumen rencana pembelajaran semester genap khusus tenaga pendidik.',
        externalUrl: 'https://drive.google.com/file/d/1contoh-format-ajar/view',
        fileFormat: 'PDF',
        allowedRoles: ['admin', 'kepala_sekolah', 'guru'],
        status: 'active',
      },
    ];
    for (const d of docs) {
      batch.set(doc(db, 'documents', d.id), { ...d, ...meta() });
    }

    // 11. Materials & Assignments
    batch.set(doc(db, 'materials', 'mat_1'), {
      id: 'mat_1',
      title: 'Mengenal Bagian Tumbuhan dan Fungsinya',
      description: 'Ringkasan PDF bergambar materi IPAS Kelas 4 Bab 1 beserta lembar pengamatan daun.',
      classId: 'cls_4a',
      className: 'Kelas 4A',
      subjectId: 'sub_ipas',
      subjectName: 'Ilmu Pengetahuan Alam & Sosial',
      materialType: 'pdf',
      externalUrl: 'https://drive.google.com/file/d/1contoh-materi-tumbuhan/view',
      teacherUid: adminUid,
      teacherName: 'Siti Aminah, S.Pd.',
      status: 'active',
      ...meta(),
    });
    batch.set(doc(db, 'materials', 'mat_2'), {
      id: 'mat_2',
      title: 'Video Murottal & Tajwid Surat An-Naba',
      description: 'Tautan video pembelajaran makharijul huruf untuk murajaah di rumah.',
      classId: 'cls_4a',
      className: 'Kelas 4A',
      subjectId: 'sub_tahfidz',
      subjectName: 'Tahfidz Al-Qur’an',
      materialType: 'video',
      externalUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      teacherUid: adminUid,
      teacherName: 'Muhammad Rizqi, S.Ag.',
      status: 'active',
      ...meta(),
    });

    batch.set(doc(db, 'assignments', 'asg_1'), {
      id: 'asg_1',
      title: 'Catatan Pengamatan 2 Jenis Daun di Sekitar Rumah',
      instructions:
        'Amati 2 lembar daun di sekitar rumahmu. Tuliskan nama tanaman, bentuk tulang daun (menyirip/menjari/sejajar), dan warnanya. Kamu boleh menuliskan jawaban singkat langsung atau melampirkan tautan foto Google Drive.',
      classId: 'cls_4a',
      className: 'Kelas 4A',
      subjectName: 'Ilmu Pengetahuan Alam & Sosial',
      dueDate: '2027-01-12',
      referenceUrl: 'https://drive.google.com/file/d/1contoh-panduan-tugas/view',
      teacherUid: adminUid,
      teacherName: 'Siti Aminah, S.Pd.',
      status: 'active',
      ...meta(),
    });
    batch.set(doc(db, 'assignments', 'asg_2'), {
      id: 'asg_2',
      title: 'Latihan Pecahan Sederhana (5 Soal Cerita)',
      instructions:
        'Kerjakan soal latihan pecahan pada tautan referensi di buku tulis, lalu tuliskan ringkasan jawaban atau tautan foto catatan Google Drive.',
      classId: 'cls_5a',
      className: 'Kelas 5A',
      subjectName: 'Matematika',
      dueDate: '2027-01-15',
      referenceUrl: '',
      teacherUid: adminUid,
      teacherName: 'Nur Hidayati, S.Pd.',
      status: 'active',
      ...meta(),
    });

    // 12. Books, Albums, Gallery
    for (const b of FALLBACK_BOOKS) {
      batch.set(doc(db, 'books', b.id), { ...b, ...meta() });
    }
    for (const alb of FALLBACK_ALBUMS) {
      batch.set(doc(db, 'albums', alb.id), { ...alb, ...meta() });
    }
    for (const item of FALLBACK_GALLERY_ITEMS) {
      batch.set(doc(db, 'gallery_items', item.id), { ...item, ...meta() });
    }

    // 13. Segregated Forum Topics
    const topics = [
      {
        id: 'top_guru_1',
        forumGroup: 'guru',
        title: 'Berbagi Strategi Literasi 15 Menit Sebelum Pelajaran',
        body: 'Bapak dan Ibu guru, mari berbagi buku atau aktivitas literasi pagi yang paling disenangi siswa di kelas masing-masing.',
        authorUid: adminUid,
        authorName: 'Siti Aminah, S.Pd.',
        authorRole: 'guru',
        commentCount: 0,
        status: 'active',
      },
      {
        id: 'top_siswa_1',
        forumGroup: 'siswa',
        title: 'Buku Cerita Favoritmu Selama Liburan?',
        body: 'Assalamu’alaikum teman-teman! Yuk ceritakan judul buku yang sedang kamu baca dan satu pelajaran baik dari ceritanya dengan bahasa yang sopan.',
        authorUid: adminUid,
        authorName: 'Admin SD AL MARHAMAH',
        authorRole: 'admin',
        commentCount: 0,
        status: 'active',
      },
      {
        id: 'top_ortu_1',
        forumGroup: 'orang_tua',
        title: 'Tips Menjaga Jadwal Murajaah Anak di Rumah',
        body: 'Forum ini terbuka bagi Ayah/Bunda untuk saling berbagi cara menyenangkan membangun rutinitas mengaji dan belajar anak di rumah.',
        authorUid: adminUid,
        authorName: 'Admin SD AL MARHAMAH',
        authorRole: 'admin',
        commentCount: 0,
        status: 'active',
      },
    ];
    for (const top of topics) {
      batch.set(doc(db, 'forum_topics', top.id), { ...top, ...meta() });
    }

    // 14. Sentinel + Audit log
    batch.set(doc(db, 'system', 'demo_seeded'), {
      initialized: true,
      seeded: true,
      adminUid,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });

    batch.set(doc(db, 'activity_logs', `log_seed_${Date.now()}`), {
      id: `log_seed_${Date.now()}`,
      action: 'Seed Data Demo Awal',
      module: 'system',
      description: 'Admin mengisi data demo awal sekolah, kelas, berita, pengumuman, agenda, buku, galeri, dan contoh tugas.',
      actorUid: adminUid,
      actorName: 'Administrator',
      actorRole: 'admin',
      targetId: 'demo_seeded',
      status: 'recorded',
      ...meta(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'system/demo_seeded');
  }
}
