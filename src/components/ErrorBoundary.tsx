import React from 'react';
import { Link } from 'react-router-dom';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'Terjadi gangguan pada aplikasi.' };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      let readable = this.state.errorMessage;
      if (readable.includes('Missing or insufficient permissions')) {
        readable = 'Akses data dibatasi oleh aturan keamanan Firestore. Pastikan akun Anda aktif dan sesuai peran.';
      } else if (readable.includes('Quota exceeded')) {
        readable = 'Kuota harian gratis Firestore tercapai. Silakan coba kembali besok setelah reset.';
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f7faf8] px-4 py-12">
          <div className="max-w-lg w-full bg-white border border-[#dde6e1] p-8">
            <h1 className="font-serif text-2xl font-semibold text-[#111c16] mb-3">
              Terjadi Kendala Akses
            </h1>
            <p className="text-sm text-[#4a5d52] leading-relaxed mb-6">{readable}</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-[#0f5132] text-white text-sm font-medium hover:bg-[#0a3a23] transition-colors"
              >
                Muat Ulang
              </button>
              <Link
                to="/"
                className="px-4 py-2 border border-[#dde6e1] text-[#111c16] text-sm font-medium hover:bg-[#f7faf8] transition-colors"
              >
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
