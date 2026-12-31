import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { UserAccount } from '../types/school';

const app = initializeApp(firebaseConfig);
const databaseId = firebaseConfig.firestoreDatabaseId;
export const db =
  !databaseId || databaseId === '(default)' ? getFirestore(app) : getFirestore(app, databaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
  };
  console.error('Firestore Error:', errInfo.operationType, errInfo.path, errInfo.error);
  throw new Error(errInfo.error);
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Koneksi Firestore sedang offline. Periksa konfigurasi Firebase.');
    }
  }
}

void testConnection();

export async function logActivity(
  actor: UserAccount | null,
  action: string,
  moduleName: string,
  description: string,
  targetId?: string,
) {
  if (!auth.currentUser || !actor) return;
  const id = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `activity_logs/${id}`;
  try {
    await setDoc(doc(db, 'activity_logs', id), {
      id,
      action: action.slice(0, 120),
      module: moduleName.slice(0, 64),
      description: description.slice(0, 500),
      actorUid: auth.currentUser.uid,
      actorName: actor.displayName.slice(0, 120),
      actorRole: actor.role,
      targetId: targetId || '',
      status: 'recorded',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: auth.currentUser.uid,
    });
  } catch (err) {
    // Do not break user flow if audit logging hits transient error, but report cleanly
    console.warn('Gagal mencatat log aktivitas:', path, err);
  }
}
