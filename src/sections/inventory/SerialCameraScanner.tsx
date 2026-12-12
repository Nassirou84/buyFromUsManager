'use client';

import React, { useEffect, useRef } from 'react';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';

// Minimal typings for the browser BarcodeDetector API (not yet in the TS DOM lib).
interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorInstance {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}
declare global {
  interface Window {
    BarcodeDetector?: {
      new (options?: { formats?: string[] }): BarcodeDetectorInstance;
    };
  }
}

// Serial labels are usually 1D barcodes on the box or unit, with QR as a fallback.
const SERIAL_FORMATS = ['code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf', 'codabar', 'qr_code'];

export const isCameraScanSupported = (): boolean => typeof window !== 'undefined' && 'BarcodeDetector' in window;

interface SerialCameraScannerProps {
  /** Called once with the first code read; the camera then stops. */
  onDetected: (value: string) => void;
  /** No camera access, or the browser cannot decode barcodes. */
  onError: (messageKey: string) => void;
  onCancel: () => void;
}

/** Device camera decoding the serial number barcode with the native BarcodeDetector. Mounted only while scanning. */
export const SerialCameraScanner: React.FC<SerialCameraScannerProps> = ({ onDetected, onError, onCancel }) => {
  const { t } = useLocales();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  // Keep the latest callbacks without restarting the camera when they change.
  const callbacks = useRef({ onDetected, onError });
  useEffect(() => {
    callbacks.current = { onDetected, onError };
  }, [onDetected, onError]);

  useEffect(() => {
    let cancelled = false;
    let handled = false;
    let intervalId: number | undefined;
    let stream: MediaStream | null = null;

    const start = async (): Promise<void> => {
      const BarcodeDetector = window.BarcodeDetector;
      if (!BarcodeDetector) {
        callbacks.current.onError('inventory_scan_unsupported');
        return;
      }
      try {
        const detector = new BarcodeDetector({ formats: SERIAL_FORMATS });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        intervalId = window.setInterval(async () => {
          const video = videoRef.current;
          if (!video || handled) return;
          try {
            const value = (await detector.detect(video))[0]?.rawValue?.trim();
            if (value && !handled) {
              handled = true;
              callbacks.current.onDetected(value);
            }
          } catch {
            // Ignore transient per-frame detection errors.
          }
        }, 300);
      } catch {
        if (!cancelled) callbacks.current.onError('inventory_scan_camera_error');
      }
    };

    void start();

    return () => {
      cancelled = true;
      if (intervalId) window.clearInterval(intervalId);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return (
    <div className="flex flex-col gap-2">
      <div className="relative rounded-lg overflow-hidden bg-black aspect-video">
        <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-3/4 h-20 border-2 border-white/80 rounded-lg shadow-[0_0_0_9999px_rgba(0,0,0,0.25)]" />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-[12px] text-[#565e74] dark:text-slate-400 min-w-0">
          <Icon name="qr_code_scanner" className="text-[16px] animate-pulse shrink-0" />
          <span className="truncate">{t('inventory_scan_scanning')}</span>
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="px-3 h-9 bg-[#eff4ff] dark:bg-slate-800 text-[#0b1c30] dark:text-white hover:bg-[#dae2fd] dark:hover:bg-slate-700 text-[12.5px] rounded-lg transition-colors font-medium shrink-0"
        >
          {t('cancel')}
        </button>
      </div>
    </div>
  );
};
