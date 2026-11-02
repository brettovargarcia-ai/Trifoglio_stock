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
  Tag,
  ShieldCheck,
  Sparkles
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
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  // Sincronizar campos cuando cambia initialData o isOpen
  useEffect(() => {
    if (isOpen) {
      const selectedSku = initialData?.sku || listaSkus[0] || '40002249';
      const defUn = initialData?.unidades || unPqMap[selectedSku] || 50;
      const initialLote = initialData?.lote || `L-${new Date().toISOString().slice(2, 7).replace('-', '')}`;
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
      width: 320,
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

  // 1. Configurar jsPDF en formato 'landscape', unidad 'mm', dimensiones [80, 50]
  const handleDescargarStickerPDF = () => {
    if (!qrDataUrl) return;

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

      // 2. Encabezado corporativo 'TRIFOGLIO EC'
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, stickerWidth, 9, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(255, 255, 255);
      doc.text('TRIFOGLIO EC — ETIQUETA BODEGA', 4, 6);

      // Línea divisoria esmeralda
      doc.setFillColor(16, 185, 129);
      doc.rect(0, 9, stickerWidth, 1, 'F');

      // 2. Código QR (lado izquierdo)
      doc.addImage(qrDataUrl, 'PNG', 3, 12, 31, 31);

      // 2. SKU, Lote, Unidades y Paquetes (lado derecho)
      doc.setTextColor(15, 23, 42);

      // SKU
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text('SKU / EMPAQUE:', 37, 14);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(sku.toUpperCase(), 37, 19);

      // Lote
      if (lote) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text('LOTE:', 37, 24);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(217, 119, 6); // amber-600
        doc.text(`#${lote.toUpperCase()}`, 37, 28);
      }

      // Unidades y Paquetes Box
      doc.setFillColor(241, 245, 249); // slate-100
      doc.roundedRect(36, 31, 40, 10, 1, 1, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59);
      doc.text(`UNIDADES: ${unidades.toLocaleString()}`, 38, 35.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(71, 85, 105);
      doc.text(`PAQUETES: ${paquetes}`, 38, 39);

      // Pie de etiqueta
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.5);
      doc.setTextColor(148, 163, 184);
      doc.text(`F.Ing: ${fecha} ${documento ? `| Doc: ${documento}` : ''}`, 4, 47);
      doc.text(`Copia #${page}`, 65, 47);

      // Borde exterior guía
      doc.setDrawColor(226, 232, 240);
      doc.rect(0.5, 0.5, 79, 49, 'S');
    }

    // 4. Disparar callback onRegisterAudit con la acción 'Ticket Impreso'
    if (onRegisterAudit) {
      onRegisterAudit(
        'Ticket Impreso',
        `Sticker QR PDF Impreso para SKU ${sku} (Lote: ${lote || 'S/L'}, Copias: ${numEtiquetasPDF})`,
        'purple'
      );
    }

    doc.save(`sticker_qr_trifoglio_${sku}_${lote || 'std'}.pdf`);
  };

  // 3. handleImprimirDirecto mediante iframe oculto compatible con sandbox (sin window.open ni alert)
  const handleImprimirDirecto = () => {
    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (!doc) {
        document.body.removeChild(iframe);
        handleDescargarStickerPDF();
        setPrintNotice('Etiqueta generada en PDF listo para impresión térmica (80mm x 50mm).');
        setTimeout(() => setPrintNotice(null), 4000);
        return;
      }

      doc.open();
      doc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Imprimir Sticker QR - TRIFOGLIO EC - ${sku}</title>
            <style>
              @page {
                size: 80mm 50mm;
                margin: 0;
              }
              * {
                box-sizing: border-box;
              }
              html, body {
                width: 80mm;
                height: 50mm;
                margin: 0;
                padding: 0;
                font-family: Arial, Helvetica, sans-serif;
                background: #ffffff;
                color: #0f172a;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
              .sticker {
                width: 80mm;
                height: 50mm;
                padding: 2.5mm 3.5mm;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                overflow: hidden;
              }
              .header {
                background: #0f172a;
                color: #ffffff;
                padding: 1.5mm 3mm;
                font-size: 9px;
                font-weight: bold;
                letter-spacing: 0.5px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                border-radius: 2px;
              }
              .header-tag {
                color: #10b981;
                font-size: 8px;
              }
              .content {
                display: flex;
                align-items: center;
                gap: 3mm;
                margin-top: 1.5mm;
                flex: 1;
              }
              .qr-container {
                width: 30mm;
                height: 30mm;
                flex-shrink: 0;
              }
              .qr-container img {
                width: 100%;
                height: 100%;
                object-fit: contain;
              }
              .info-container {
                flex: 1;
                display: flex;
                flex-direction: column;
                justify-content: center;
              }
              .label-title {
                font-size: 7px;
                font-weight: bold;
                color: #64748b;
                text-transform: uppercase;
                margin-bottom: 0.5mm;
              }
              .sku-code {
                font-size: 13px;
                font-weight: 800;
                color: #0f172a;
                line-height: 1.1;
              }
              .lote-code {
                font-size: 10px;
                font-weight: bold;
                color: #d97706;
                margin-top: 0.8mm;
              }
              .qty-box {
                background: #f1f5f9;
                padding: 1.2mm 2mm;
                border-radius: 3px;
                margin-top: 1.2mm;
                border: 1px solid #e2e8f0;
              }
              .qty-text {
                font-size: 9.5px;
                font-weight: 800;
                color: #0f172a;
              }
              .paq-text {
                font-size: 8px;
                font-weight: bold;
                color: #475569;
                margin-left: 1mm;
              }
              .footer {
                font-size: 7px;
                color: #64748b;
                display: flex;
                justify-content: space-between;
                border-top: 0.5px solid #cbd5e1;
                padding-top: 1mm;
                margin-top: 1mm;
              }
            </style>
          </head>
          <body>
            <div class="sticker">
              <div class="header">
                <span>TRIFOGLIO EC</span>
                <span class="header-tag">ETIQUETA BODEGA</span>
              </div>
              <div class="content">
                <div class="qr-container">
                  <img src="${qrDataUrl}" alt="QR Code" />
                </div>
                <div class="info-container">
                  <div class="label-title">SKU / EMPAQUE</div>
                  <div class="sku-code">${sku.toUpperCase()}</div>
                  ${lote ? `<div class="lote-code">LOTE: #${lote.toUpperCase()}</div>` : ''}
                  <div class="qty-box">
                    <span class="qty-text">UNIDADES: ${unidades.toLocaleString()}</span>
                    <span class="paq-text">(${paquetes} paq)</span>
                  </div>
                </div>
              </div>
              <div class="footer">
                <span>F.Ing: ${fecha} ${documento ? `| Doc: ${documento}` : ''}</span>
                <span>PLANTA EC</span>
              </div>
            </div>
          </body>
        </html>
      `);
      doc.close();

      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          setPrintNotice('Diálogo de impresión térmica iniciado (80mm x 50mm).');
        } catch {
          handleDescargarStickerPDF();
          setPrintNotice('Se descargó el PDF térmico (80mm x 50mm) para impresión directa.');
        } finally {
          setTimeout(() => {
            if (document.body.contains(iframe)) {
              document.body.removeChild(iframe);
            }
          }, 1500);
          setTimeout(() => setPrintNotice(null), 4000);
        }
      }, 300);

      if (onRegisterAudit) {
        onRegisterAudit(
          'Ticket Impreso',
          `Sticker QR Impresión Directa Térmica para SKU ${sku} (Lote: ${lote || 'S/L'})`,
          'purple'
        );
      }
    } catch {
      handleDescargarStickerPDF();
      setPrintNotice('Etiqueta descargada en formato PDF térmico (80mm x 50mm).');
      setTimeout(() => setPrintNotice(null), 4000);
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
                Crea, previsualiza e imprime etiquetas estándar de bodega (80mm x 50mm)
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
                      ETIQUETA BODEGA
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
                          UNIDADES: {unidades.toLocaleString()}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-600">
                          ({paquetes} paq)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-1.5 border-t border-slate-200 flex items-center justify-between text-[9px] text-slate-500">
                    <span className="truncate">Fecha: {fecha} {documento ? `| Doc: ${documento}` : ''}</span>
                    <span className="font-mono font-bold text-slate-400">PLANTA EC</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 mt-2 text-center italic">
                  * Diseñado para impresión en impresoras térmicas (Zebra, TSC, Xprinter) o papel adhesivo 80mm x 50mm.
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
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{printNotice || 'Listo para escaneo automático en bodega'}</span>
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
