'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { QrCode, Camera, X, Check, AlertCircle, RefreshCw, Scan, Keyboard } from 'lucide-react';

export interface ParsedQRData {
  sku: string;
  lote?: string;
  descripcion?: string;
  cantidad?: number;
  documento?: string;
  rawText: string;
}

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (data: ParsedQRData) => void;
  title?: string;
  listaSkus?: string[];
  modoTab?: 'entradas' | 'salidas';
}

export function parseQRText(rawText: string): ParsedQRData {
  const trimmed = rawText.trim();

  // 1. Probar si es JSON válido
  try {
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      const obj = JSON.parse(trimmed);
      const sku = String(obj.sku || obj.SKU || obj.code || obj.codigo || obj.id || '').trim().toUpperCase();
      if (sku) {
        return {
          sku,
          lote: obj.lote || obj.LOTE || obj.batch,
          descripcion: obj.descripcion || obj.desc || obj.nombre,
          cantidad: obj.cantidad || obj.qty || obj.cant ? Number(obj.cantidad || obj.qty || obj.cant) : undefined,
          documento: obj.documento || obj.doc || obj.guia,
          rawText: trimmed
        };
      }
    }
  } catch {
    // Continuar a otros métodos
  }

  // 2. Probar pares clave-valor tipo: "SKU: 40002249; LOTE: LOTE-12; QTY: 100"
  if (trimmed.includes(':') || trimmed.includes('=')) {
    const skuMatch = trimmed.match(/(?:SKU|CODIGO|CODE)\s*[:=]\s*([A-Za-z0-9_-]+)/i);
    const loteMatch = trimmed.match(/(?:LOTE|BATCH)\s*[:=]\s*([A-Za-z0-9_-]+)/i);
    const cantMatch = trimmed.match(/(?:CANT|CANTIDAD|QTY|UNIDADES)\s*[:=]\s*(\d+)/i);
    const docMatch = trimmed.match(/(?:DOC|GUIA|DOCUMENTO)\s*[:=]\s*([A-Za-z0-9_-]+)/i);

    if (skuMatch && skuMatch[1]) {
      return {
        sku: skuMatch[1].toUpperCase(),
        lote: loteMatch ? loteMatch[1] : undefined,
        cantidad: cantMatch ? parseInt(cantMatch[1], 10) : undefined,
        documento: docMatch ? docMatch[1] : undefined,
        rawText: trimmed
      };
    }
  }

  // 3. Cadena simple (ej: "40002249" o "LOTE-1234")
  const skuLimpio = trimmed.replace(/^SKU[-:_]/i, '').toUpperCase();
  return {
    sku: skuLimpio,
    rawText: trimmed
  };
}

export default function QRScannerModal({
  isOpen,
  onClose,
  onScanSuccess,
  title = "Escáner de Código QR / Barras",
  listaSkus = [],
  modoTab = 'entradas'
}: QRScannerModalProps) {
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scannedFeedback, setScannedFeedback] = useState<ParsedQRData | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [activeTab, setActiveTab] = useState<'camera' | 'manual'>('camera');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const regionId = 'qr-reader-region';

  const detenerEscaner = useCallback(async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // Ignorar
      } finally {
        scannerRef.current = null;
      }
    }
    setTimeout(() => setIsScanning(false), 0);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      detenerEscaner();
      return;
    }

    let isMounted = true;

    const iniciarEscaner = async () => {
      try {
        await detenerEscaner();

        const html5Qrcode = new Html5Qrcode(regionId);
        scannerRef.current = html5Qrcode;

        const config = {
          fps: 15,
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            const edgeSize = Math.floor(minEdge * 0.75);
            return { width: Math.max(200, edgeSize), height: Math.max(160, Math.floor(edgeSize * 0.8)) };
          },
          aspectRatio: 1.3333
        };

        await html5Qrcode.start(
          { facingMode },
          config,
          (decodedText) => {
            if (!isMounted) return;
            const parsed = parseQRText(decodedText);
            setScannedFeedback(parsed);
            
            detenerEscaner();

            setTimeout(() => {
              onScanSuccess(parsed);
              onClose();
            }, 600);
          },
          () => {
            // Frame sin código
          }
        );

        if (isMounted) {
          setIsScanning(true);
        }
      } catch (err: any) {
        if (!isMounted) return;
        console.warn("Camera access warning:", err);
        setCameraError(
          "No se pudo acceder a la cámara. Por favor permite el acceso en tu navegador o selecciona/ingresa el código manualmente a continuación."
        );
        setIsScanning(false);
        setActiveTab('manual');
      }
    };

    const timer = setTimeout(() => {
      if (activeTab === 'camera') {
        iniciarEscaner();
      }
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      detenerEscaner();
    };
  }, [isOpen, facingMode, activeTab, detenerEscaner, onClose, onScanSuccess]);

  const toggleCamara = () => {
    setFacingMode(prev => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleProcesarManual = (codeToProcess?: string) => {
    const raw = codeToProcess || manualCode;
    if (!raw.trim()) return;
    const parsed = parseQRText(raw);
    setScannedFeedback(parsed);
    detenerEscaner();
    setTimeout(() => {
      onScanSuccess(parsed);
      onClose();
    }, 400);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Cabecera del Modal */}
        <div className="p-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">{title}</h3>
              <p className="text-[11px] text-slate-400">
                Apunta la cámara al código QR / Barras para autocompletar el SKU
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pestañas de modo */}
        <div className="flex border-b border-slate-800 bg-slate-950/40 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('camera')}
            className={`flex-1 py-2.5 text-center flex items-center justify-center gap-2 border-b-2 transition ${
              activeTab === 'camera'
                ? 'border-blue-500 text-blue-400 bg-blue-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Cámara en Vivo</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`flex-1 py-2.5 text-center flex items-center justify-center gap-2 border-b-2 transition ${
              activeTab === 'manual'
                ? 'border-blue-500 text-blue-400 bg-blue-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Keyboard className="w-4 h-4" />
            <span>Selección / Entrada Manual</span>
          </button>
        </div>

        {/* Cuerpo del Modal */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {/* MODO CÁMARA */}
          {activeTab === 'camera' && (
            <div className="space-y-3">
              <div className="relative bg-slate-950 rounded-xl border border-slate-800 overflow-hidden min-h-[260px] flex items-center justify-center">
                <div id={regionId} className="w-full h-full min-h-[250px]" />

                {isScanning && !scannedFeedback && (
                  <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                    <div className="w-56 h-56 border-2 border-blue-400/80 rounded-2xl relative shadow-[0_0_20px_rgba(59,130,246,0.3)] animate-pulse">
                      <div className="absolute -top-1 -left-1 w-5 h-5 border-t-4 border-l-4 border-blue-400 rounded-tl-md" />
                      <div className="absolute -top-1 -right-1 w-5 h-5 border-t-4 border-r-4 border-blue-400 rounded-tr-md" />
                      <div className="absolute -bottom-1 -left-1 w-5 h-5 border-b-4 border-l-4 border-blue-400 rounded-bl-md" />
                      <div className="absolute -bottom-1 -right-1 w-5 h-5 border-b-4 border-r-4 border-blue-400 rounded-br-md" />
                      <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-red-500 to-transparent absolute top-1/2 -translate-y-1/2 animate-bounce" />
                    </div>
                    <span className="mt-3 text-[11px] font-medium text-blue-300 bg-slate-950/90 px-3 py-1 rounded-full border border-blue-500/30">
                      Buscando código QR / Barras...
                    </span>
                  </div>
                )}

                {scannedFeedback && (
                  <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center p-4 text-center z-20">
                    <div className="w-12 h-12 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center border border-emerald-500/40 mb-2 animate-bounce">
                      <Check className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                      ¡Código Detectado!
                    </span>
                    <p className="text-lg font-mono font-extrabold text-white mt-1">
                      {scannedFeedback.sku}
                    </p>
                    {scannedFeedback.lote && (
                      <p className="text-xs text-slate-300 font-mono mt-0.5">
                        Lote: {scannedFeedback.lote}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {cameraError ? (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-start gap-2.5 text-amber-200 text-xs">
                  <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-amber-300">Aviso de Cámara</p>
                    <p className="text-slate-300 leading-relaxed">{cameraError}</p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Scan className="w-3.5 h-3.5 text-blue-400" />
                    Formatos soportados: QR, EAN-13, Code 128
                  </span>
                  <button
                    type="button"
                    onClick={toggleCamara}
                    className="flex items-center gap-1 text-blue-400 hover:text-blue-300 transition font-medium bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Cambiar Cámara</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* MODO SELECCIÓN MANUAL */}
          <div className="space-y-3 pt-1">
            <label className="block text-xs font-semibold text-slate-300 uppercase">
              Ingresar o pegar código manualmente
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Ej: 40002249 o SKU: 40002249; LOTE: 12"
                value={manualCode}
                onChange={e => setManualCode(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleProcesarManual();
                  }
                }}
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 text-xs font-mono focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={() => handleProcesarManual()}
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-3.5 py-2 rounded-xl text-xs transition flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Aplicar</span>
              </button>
            </div>

            {listaSkus.length > 0 && (
              <div className="pt-2">
                <span className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  ⚡ SKUs Frecuentes en Bodega (Prueba Rápida):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {listaSkus.slice(0, 8).map(sku => (
                    <button
                      key={sku}
                      type="button"
                      onClick={() => handleProcesarManual(sku)}
                      className="bg-slate-800 hover:bg-blue-600/30 hover:border-blue-500 border border-slate-700/80 text-slate-200 hover:text-blue-300 text-[11px] font-mono px-2.5 py-1 rounded-lg transition"
                    >
                      {sku}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Pie del Modal */}
        <div className="p-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs">
          <span className="text-slate-400 text-[11px]">
            Modo activo: <strong className="text-blue-400 capitalize">{modoTab}</strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition font-medium"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
