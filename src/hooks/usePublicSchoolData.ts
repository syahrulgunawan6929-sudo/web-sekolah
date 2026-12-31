import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_SETTINGS } from '../data/fallbackPublicData';
import type {
  Album,
  Announcement,
  Book,
  GalleryItem,
  NewsArticle,
  SchoolSetting,
  Teacher,
} from '../types/school';

interface PublicDataState {
  settings: SchoolSetting;
  teachers: Teacher[];
  news: NewsArticle[];
  announcements: Announcement[];
  books: Book[];
  albums: Album[];
  galleryItems: GalleryItem[];
  loading: boolean;
}

export function usePublicSchoolData(): PublicDataState {
  const [state, setState] = useState<PublicDataState>({
    settings: DEFAULT_SETTINGS,
    teachers: [],
    news: [],
    announcements: [],
    books: [],
    albums: [],
    galleryItems: [],
    loading: true,
  });

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [setSnap, tchSnap, newsSnap, annSnap, bookSnap, albSnap, galSnap] =
          await Promise.all([
            getDoc(doc(db, 'settings', 'school_profile')).catch(() => null),
            getDocs(
              query(
                collection(db, 'teachers'),
                where('isPublic', '==', true),
                where('status', '==', 'active'),
                limit(30),
              ),
            ).catch(() => null),
            getDocs(
              query(
                collection(db, 'news'),
                where('status', '==', 'published'),
                limit(20),
              ),
            ).catch(() => null),
            getDocs(
              query(
                collection(db, 'announcements'),
                where('audience', '==', 'public'),
                where('status', '==', 'active'),
                limit(12),
              ),
            ).catch(() => null),
            getDocs(
              query(
                collection(db, 'books'),
                where('isPublic', '==', true),
                where('status', '==', 'active'),
                limit(40),
              ),
            ).catch(() => null),
            getDocs(
              query(
                collection(db, 'albums'),
                where('visibility', '==', 'public'),
                where('status', '==', 'active'),
                limit(20),
              ),
            ).catch(() => null),
            getDocs(
              query(
                collection(db, 'gallery_items'),
                where('visibility', '==', 'public'),
                where('status', '==', 'active'),
                limit(40),
              ),
            ).catch(() => null),
          ]);

        if (!active) return;

        const fetchedNews = newsSnap
          ? newsSnap.docs.map((d) => d.data() as NewsArticle).filter((n) => n.status === 'published')
          : [];
        fetchedNews.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));

        setState({
          settings: setSnap?.exists()
            ? { ...DEFAULT_SETTINGS, ...(setSnap.data() as SchoolSetting) }
            : DEFAULT_SETTINGS,
          teachers: tchSnap && !tchSnap.empty ? tchSnap.docs.map((d) => d.data() as Teacher) : [],
          news: fetchedNews,
          announcements:
            annSnap && !annSnap.empty
              ? annSnap.docs.map((d) => d.data() as Announcement)
              : [],
          books: bookSnap && !bookSnap.empty ? bookSnap.docs.map((d) => d.data() as Book) : [],
          albums: albSnap && !albSnap.empty ? albSnap.docs.map((d) => d.data() as Album) : [],
          galleryItems:
            galSnap && !galSnap.empty
              ? galSnap.docs.map((d) => d.data() as GalleryItem)
              : [],
          loading: false,
        });
      } catch {
        if (active) setState((prev) => ({ ...prev, loading: false }));
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  return state;
}
