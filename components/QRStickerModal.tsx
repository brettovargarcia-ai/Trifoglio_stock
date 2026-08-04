'use client';

import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import jsPDF from 'jspdf';
import {
  QrCode,
  Printer,
  Download,
  X,
  Copy,
  Check,
  Package,
  Calendar,
  Layers,
  Sparkles,
  Tag,
  ShieldCheck,
  Box,
  FileText
} from 'lucide-react';

export interface QRStickerData {
  sku: string;
  lote?: string;
  descripcion?: string;
  unidades?: number;
  paquetes?: number;
  fechaIngreso?: string;
  documento?: string;
}

interface QRStickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: QRStickerData | null;
  listaSkus?: string[];
  unPqMap?: Record<string, number>;
  onRegisterAudit?: (
    accion: 'Ticket Impreso' | 'Entrada Registrada' | 'Despacho Generado' | 'Escaneo QR' | 'Reversión' | 'Reporte Exportado' | 'Inicio de Sesión',
    detalle: string,
    badgeColor?: 'blue' | 'emerald' | 'amber' | 'purple' | 'cyan' | 'red'
  ) => void;
}

export default function QRStickerModal({
  isOpen,
  onClose,
  initialData,
  listaSkus = [],
  unPqMap = {},
  onRegisterAudit
}: QRStickerModalProps) {
  const [sku, setSku] = useState(initialData?.sku || listaSkus[0] || '40002249');
  const [lote, setLote] = useState(initialData?.lote || '');
  const [descripcion, setDescripcion] = useState(initialData?.descripcion || '');
  const [unidades, setUnidades] = useState<number>(initialData?.unidades || unPqMap[initialData?.sku || ''] || 50);
  const [paquetes, setPaquetes] = useState<number>(initialData?.paquetes || 1);
  const [fecha, setFecha] = useState(initialData?.fechaIngreso || new Date().toISOString().split('T')[0]);
  const [documento, setDocumento] = useState(initialData?.documento || '');

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [copiarPayloadStr, setCopiarPayloadStr] = useState('');
  const [numEtiquetasPDF, setNumEtiquetasPDF] = useState<number>(1);
  const printRef = useRef<HTMLDivElement>(null);

  // Sincronizar campos cuando cambia initialData o isOpen
  useEffect(() => {
    if (isOpen) {
      const selectedSku = initialData?.sku || listaSkus[0] || '40002249';
      const defUn = initialData?.unidades || unPqMap[selectedSku] || 50;
      const initialLote = initialData?.lote || `L-${new Date().toISOString().slice(2,7).replace('-','')}`;
      const initialDesc = initialData?.descripcion || `Empaque Plástico SKU ${selectedSku}`;
      const initialPaq = initialData?.paquetes || 1;
      const initialFecha = initialData?.fechaIngreso || new Date().toISOString().split('T')[0];
      const initialDoc = initialData?.documento || '';

      const timer = setTimeout(() => {
        setSku(selectedSku);
        setLote(initialLote);
        setDescripcion(initialDesc);
        setUnidades(defUn);
        setPaquetes(initialPaq);
        setFecha(initialFecha);
        setDocumento(initialDoc);
      }, 0);

      return () => clearTimeout(timer);
    }
  }, [isOpen, initialData, listaSkus, unPqMap]);

  // Autocompletar unidades cuando se cambia el SKU si no fueron editadas manualmente
  const handleSkuChange = (newSku: string) => {
    setSku(newSku);
    if (unPqMap[newSku]) {
      setUnidades(unPqMap[newSku]);
    }
  };

  // Generar Código QR en base a los datos
  useEffect(() => {
    if (!isOpen) return;

    const payloadObj = {
      sku: sku.trim().toUpperCase(),
      lote: lote.trim().toUpperCase() || undefined,
      cant: unidades > 0 ? unidades : undefined,
      paq: paquetes > 0 ? paquetes : undefined,
      doc: documento.trim() || undefined,
      fecha,
      planta: 'TRIFOGLIO_EC'
    };

    const jsonPayload = JSON.stringify(payloadObj);

    QRCode.toDataURL(jsonPayload, {
      width: 280,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      },
      errorCorrectionLevel: 'M'
    })
      .then(url => {
        setQrDataUrl(url);
        setCopiarPayloadStr(jsonPayload);
      })
      .catch(err => {
        console.error("Error al generar QR:", err);
      });
  }, [isOpen, sku, lote, unidades, paquetes, fecha, documento]);

  const handleCopiarPayload = () => {
    navigator.clipboard.writeText(copiarPayloadStr);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Exportar etiqueta en PDF térmico de 80mm x 50mm (formato estándar de stickers de almacén)
  const handleDescargarStickerPDF = () => {
    if (!qrDataUrl) return;

    // Crear PDF personalizado de 80mm (ancho) x 50mm (alto)
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: [80, 50]
    });

    const stickerWidth = 80;

    for (let page = 1; page <= numEtiquetasPDF; page++) {
      if (page > 1) {
        doc.addPage([80, 50], 'landscape');
      }

      // Encabezado con color slate-900
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, stickerWidth, 9, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(255, 255, 255);
      doc.text('TRIFOGLIO EC — ETIQUETA BODEGA', 4, 6);

      // Línea divisoria decorativa verde
      doc.setFillColor(16, 185, 129);
      doc.rect(0, 9, stickerWidth, 1, 'F');

      // Imagen del código QR (lado izquierdo)
      doc.addImage(qrDataUrl, 'PNG', 3, 12, 32, 32);

      // Texto informativo (lado derecho)
      doc.setTextColor(15, 23, 42);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text('CÓDIGO SKU / EMPAQUE:', 38, 14);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(sku.toUpperCase(), 38, 19);

      if (lote) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text('NÚMERO DE LOTE:', 38, 24);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(217, 119, 6); // amber
        doc.text(`#${lote.toUpperCase()}`, 38, 28);
      }

      // Detalle de Unidades y Paquetes
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(37, 31, 39, 10, 1, 1, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59);
      doc.text(`${unidades.toLocaleString()} un`, 39, 36);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`(${paquetes} paq)`, 39, 39.5);

      // Pie de etiqueta
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.5);
      doc.setTextColor(148, 163, 184);
      doc.text(`F.Ing: ${fecha} ${documento ? `| Doc: ${documento}` : ''}`, 4, 47);
      doc.text(`Etiqueta #${page}`, 65, 47);

      // Marcas de corte o borde exterior
      doc.setDrawColor(226, 232, 240);
      doc.rect(0.5, 0.5, 79, 49, 'S');
    }

    if (onRegisterAudit) {
      onRegisterAudit(
        'Ticket Impreso',
        `Sticker QR Impreso/Descargado para SKU ${sku} (${numEtiquetasPDF} etiqueta${numEtiquetasPDF > 1 ? 's' : ''})`,
        'purple'
      );
    }

    doc.save(`sticker_qr_trifoglio_${sku}_${lote || 'std'}.pdf`);
  };

  // Impresión Directa del Navegador (Ventana de impresión emergente)
  const handleImprimirDirecto = () => {
    if (!printRef.current) return;

    const printWindow = window.open('', '_blank', 'width=600,height=600');
    if (!printWindow) {
      alert("Por favor permite las ventanas emergentes para imprimir la etiqueta.");
      return;
    }

    const content = printRef.current.innerHTML;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Imprimir Sticker QR - SKU ${sku}</title>
          <style>
            @page {
              size: 80mm 50mm;
              margin: 0;
            }
            body {
              font-family: Arial, sans-serif;
              margin: 0;
              padding: 0;
              background: #fff;
              color: #000;
              display: flex;
              align-items: center;
              justify-content: center;
              height: 100vh;
            }
            .sticker-card {
              width: 78mm;
              height: 48mm;
              border: 1px dashed #ccc;
              box-sizing: border-box;
              padding: 4px 6px;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
            }
            .header {
              background: #0f172a;
              color: #fff;
              padding: 2px 4px;
              font-size: 10px;
              font-weight: bold;
              text-align: center;
              border-radius: 3px;
            }
            .body {
              display: flex;
              align-items: center;
              gap: 8px;
            }
            .qr-img {
              width: 32mm;
              height: 32mm;
            }
            .info {
              flex: 1;
            }
            .sku {
              font-size: 14px;
              font-weight: bold;
              margin: 0;
            }
            .lote {
              font-size: 11px;
              color: #d97706;
              font-weight: bold;
              margin: 2px 0;
            }
            .qty-badge {
              background: #f1f5f9;
              padding: 3px 6px;
              border-radius: 4px;
              font-size: 10px;
              font-weight: bold;
              margin-top: 4px;
            }
            .footer {
              font-size: 8px;
              color: #64748b;
              display: flex;
              justify-content: space-between;
              border-top: 1px solid #eee;
              padding-top: 2px;
            }
          </style>
        </head>
        <body>
          <div className="sticker-card">
            ${content}
          </div>
          <script>
            setTimeout(() => {
              window.print();
              window.close();
            }, 300);
          </script>
        </body>
      </html>
    `);

    printWindow.document.close();

    if (onRegisterAudit) {
      onRegisterAudit('Ticket Impreso', `Impresión Directa de Sticker QR para SKU ${sku}`, 'purple');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Cabecera */}
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                Generador de Stickers & Etiquetas QR
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                  Trifoglio EC
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Crea, previsualiza e imprime etiquetas con código QR para escaneo rápido en bodega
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

        {/* Cuerpo */}
        <div className="p-5 overflow-y-auto space-y-6 flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Formulario de parámetros del Sticker */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-800 pb-2">
                <Tag className="w-4 h-4 text-emerald-400" />
                <span>Parámetros de la Etiqueta</span>
              </h4>

              <div className="space-y-3">
                {/* SKU */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    SKU / Código Empaque
                  </label>
                  {listaSkus.length > 0 ? (
                    <select
                      value={sku}
                      onChange={e => handleSkuChange(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-100 focus:outline-none focus:border-emerald-500"
                    >
                      {listaSkus.map(s => (
                        <option key={s} value={s}>
                          {s} {unPqMap[s] ? `(${unPqMap[s]} un/paq)` : ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={sku}
                      onChange={e => setSku(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-100 focus:outline-none focus:border-emerald-500 uppercase"
                    />
                  )}
                </div>

                {/* Lote */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Número de Lote / Batch
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: L2608A"
                    value={lote}
                    onChange={e => setLote(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-amber-400 font-bold focus:outline-none focus:border-emerald-500 uppercase"
                  />
                </div>

                {/* Unidades y Paquetes */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Unidades
                    </label>
                    <input
                      type="number"
                      value={unidades || ''}
                      onChange={e => setUnidades(parseInt(e.target.value, 10) || 0)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Paquetes
                    </label>
                    <input
                      type="number"
                      value={paquetes || ''}
                      onChange={e => setPaquetes(parseInt(e.target.value, 10) || 0)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Fecha y Documento */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Fecha Ingreso
                    </label>
                    <input
                      type="date"
                      value={fecha}
                      onChange={e => setFecha(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Doc / Guía (Opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: G-8891"
                      value={documento}
                      onChange={e => setDocumento(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Cantidad de etiquetas a imprimir */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Cantidad de Etiquetas a Generar (Copias)
                  </label>
                  <div className="flex items-center gap-2">
                    {[1, 2, 5, 10].map(n => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setNumEtiquetasPDF(n)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition border ${
                          numEtiquetasPDF === n
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {n} {n === 1 ? 'copia' : 'copias'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Vista Previa del Sticker */}
            <div className="space-y-4 flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>Vista Previa de Sticker Térmico</span>
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">80mm x 50mm</span>
                </h4>

                {/* Tarjeta Visual Estilo Sticker */}
                <div
                  ref={printRef}
                  className="bg-white text-slate-900 rounded-xl p-3.5 shadow-2xl border-2 border-slate-200 select-none relative overflow-hidden font-sans"
                >
                  <div className="bg-slate-900 text-white px-3 py-1.5 rounded-md flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs">☘️</span>
                      <span className="text-[10px] font-extrabold tracking-tight">TRIFOGLIO EC</span>
                    </div>
                    <span className="text-[9px] font-mono text-emerald-400 font-bold uppercase">
                      CONTROL STOCK
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Código QR Generado */}
                    <div className="bg-white p-1 rounded-lg border border-slate-300 shadow-inner flex-shrink-0">
                      {qrDataUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={qrDataUrl} alt="Código QR Sticker" className="w-24 h-24 object-contain" />
                      ) : (
                        <div className="w-24 h-24 bg-slate-100 flex items-center justify-center text-slate-400">
                          Generando...
                        </div>
                      )}
                    </div>

                    {/* Información legible */}
                    <div className="flex-1 space-y-1 min-w-0">
                      <div>
                        <span className="text-[9px] font-bold text-slate-500 block uppercase tracking-wider">
                          SKU / EMPAQUE:
                        </span>
                        <span className="text-base font-extrabold text-slate-900 font-mono tracking-tight block truncate">
                          {sku}
                        </span>
                      </div>

                      {lote && (
                        <div>
                          <span className="text-[9px] font-bold text-slate-500 block uppercase tracking-wider">
                            NÚMERO DE LOTE:
                          </span>
                          <span className="text-xs font-bold text-amber-700 font-mono block">
                            #{lote}
                          </span>
                        </div>
                      )}

                      <div className="bg-slate-100 p-1.5 rounded-md border border-slate-200 flex items-center justify-between text-xs">
                        <span className="font-extrabold text-slate-900 font-mono">
                          {unidades.toLocaleString()} <span className="text-[10px] font-normal text-slate-600">un</span>
                        </span>
                        <span className="text-[10px] font-semibold text-slate-600">
                          ({paquetes} paq)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-1.5 border-t border-slate-200 flex items-center justify-between text-[9px] text-slate-500">
                    <span className="truncate">Fecha: {fecha} {documento ? `| Doc: ${documento}` : ''}</span>
                    <span className="font-mono font-bold text-slate-400">ID: {sku}-{lote || 'A1'}</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 mt-2 text-center italic">
                  * Diseñado para impresión en impresoras térmicas (Zebra, TSC, Xprinter) o papel adhesivo estándar.
                </p>
              </div>

              {/* Botón de Copiar Payload JSON */}
              <button
                type="button"
                onClick={handleCopiarPayload}
                className="w-full bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs py-2 px-3 rounded-xl border border-slate-800 transition flex items-center justify-center gap-2"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? '¡Payload QR Copiado!' : 'Copiar Código QR en Texto / JSON'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Pie del Modal con Botones de Impresión */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Listo para escaneo automático con cámara o pistola lectora</span>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleImprimirDirecto}
              className="flex-1 sm:flex-none bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-xs px-4 py-2.5 rounded-xl transition flex items-center justify-center gap-2 border border-slate-700"
            >
              <Printer className="w-4 h-4 text-purple-400" />
              <span>Imprimir Directo</span>
            </button>

            <button
              type="button"
              onClick={handleDescargarStickerPDF}
              className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>Descargar PDF Sticker ({numEtiquetasPDF})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
