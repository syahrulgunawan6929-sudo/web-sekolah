import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { DEMO_DOC_IDS } from '../data/fallbackPublicData';

/** Mengecek apakah masih ada data demo lama di Firestore (tanpa menyentuh data asli). */
export async function hasDemoData(): Promise<boolean> {
  try {
    const [sentinelSnap, sampleTeacherSnap, sampleNewsSnap, sampleClassSnap] = await Promise.all([
      getDoc(doc(db, 'system', 'demo_seeded')).catch(() => null),
      getDoc(doc(db, 'teachers', 'tch_1')).catch(() => null),
      getDoc(doc(db, 'news', 'news_1')).catch(() => null),
      getDoc(doc(db, 'classes', 'cls_1a')).catch(() => null),
    ]);
    if (sentinelSnap?.exists() && sentinelSnap.data().seeded === true) return true;
    return Boolean(sampleTeacherSnap?.exists() || sampleNewsSnap?.exists() || sampleClassSnap?.exists());
  } catch {
    return false;
  }
}

/** Menghapus hanya dokumen dengan ID data demo lama; profil sekolah dan data asli tidak disentuh. */
export async function clearDemoData(adminUid: string): Promise<number> {
  try {
    const batch = writeBatch(db);
    let count = 0;

    for (const [colName, ids] of Object.entries(DEMO_DOC_IDS)) {
      for (const id of ids) {
        batch.delete(doc(db, colName, id));
        count += 1;
      }
    }

    const sentinelRef = doc(db, 'system', 'demo_seeded');
    const sentinelSnap = await getDoc(sentinelRef).catch(() => null);
    if (sentinelSnap?.exists()) {
      batch.update(sentinelRef, {
        seeded: false,
        updatedAt: serverTimestamp(),
        updatedBy: adminUid,
      });
    }

    const logId = `log_clear_demo_${Date.now()}`;
    batch.set(doc(db, 'activity_logs', logId), {
      id: logId,
      action: 'Hapus Data Demo Lama',
      module: 'system',
      description: 'Admin membersihkan dokumen data demo lama agar siap diisi data asli sekolah.',
      actorUid: adminUid,
      actorName: 'Administrator',
      actorRole: 'admin',
      targetId: 'demo_cleanup',
      status: 'recorded',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: adminUid,
    });

    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'demo_cleanup');
  }
}
