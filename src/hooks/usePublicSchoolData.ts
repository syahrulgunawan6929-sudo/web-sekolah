import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  FALLBACK_ALBUMS,
  FALLBACK_ANNOUNCEMENTS,
  FALLBACK_BOOKS,
  FALLBACK_GALLERY_ITEMS,
  FALLBACK_NEWS,
  FALLBACK_SETTINGS,
  FALLBACK_TEACHERS,
} from '../data/fallbackPublicData';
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
    settings: FALLBACK_SETTINGS,
    teachers: FALLBACK_TEACHERS,
    news: FALLBACK_NEWS,
    announcements: FALLBACK_ANNOUNCEMENTS,
    books: FALLBACK_BOOKS,
    albums: FALLBACK_ALBUMS,
    galleryItems: FALLBACK_GALLERY_ITEMS,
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
          ? (newsSnap.docs.map((d) => d.data() as NewsArticle).filter((n) => n.status === 'published'))
          : [];
        fetchedNews.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));

        setState({
          settings: setSnap?.exists() ? (setSnap.data() as SchoolSetting) : FALLBACK_SETTINGS,
          teachers: tchSnap && !tchSnap.empty ? tchSnap.docs.map((d) => d.data() as Teacher) : FALLBACK_TEACHERS,
          news: fetchedNews.length > 0 ? fetchedNews : FALLBACK_NEWS,
          announcements:
            annSnap && !annSnap.empty
              ? annSnap.docs.map((d) => d.data() as Announcement)
              : FALLBACK_ANNOUNCEMENTS,
          books: bookSnap && !bookSnap.empty ? bookSnap.docs.map((d) => d.data() as Book) : FALLBACK_BOOKS,
          albums: albSnap && !albSnap.empty ? albSnap.docs.map((d) => d.data() as Album) : FALLBACK_ALBUMS,
          galleryItems:
            galSnap && !galSnap.empty
              ? galSnap.docs.map((d) => d.data() as GalleryItem)
              : FALLBACK_GALLERY_ITEMS,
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
