import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendly = 'Terjadi gangguan sinkronisasi data. Silakan muat ulang halaman.';
    if (error.message.includes('Quota exceeded')) {
      friendly = 'Batas kuota harian database tercapai. Silakan coba lagi besok.';
    } else if (error.message.includes('permission') || error.message.includes('PERMISSION_DENIED')) {
      friendly = 'Akses data memerlukan akun Google terverifikasi atau izin yang sesuai.';
    }
    return {
      hasError: true,
      message: friendly,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Money Show ErrorBoundary caught:', error.message, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-[#070709] text-zinc-100 flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl bg-[#111319] border border-white/10 p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#F5C451]/15 border border-[#F5C451]/30 flex items-center justify-center mx-auto">
              <AlertTriangle size={22} className="text-[#F5C451]" />
            </div>
            <h1 className="font-display text-lg font-bold text-white">
              Kendala Koneksi Aplikasi
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[46px] rounded-xl bg-[#22FF88] text-[#070709] text-sm font-bold flex items-center justify-center gap-2 hover:brightness-105"
            >
              <RotateCcw size={16} />
              <span>Muat Ulang Money Show</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
