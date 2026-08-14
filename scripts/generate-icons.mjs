import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const SVG_PATH = path.resolve('tmp/logo.svg');
const PUBLIC_DIR = path.resolve('public');

async function createIco(pngBuffers) {
  // pngBuffers: array of { width, height, buffer }
  const count = pngBuffers.length;
  const headerSize = 6;
  const entrySize = 16;
  let offset = headerSize + count * entrySize;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(count, 4); // count

  const entries = [];
  const imageBuffers = [];

  for (const img of pngBuffers) {
    const entry = Buffer.alloc(entrySize);
    const widthByte = img.width >= 256 ? 0 : img.width;
    const heightByte = img.height >= 256 ? 0 : img.height;

    entry.writeUInt8(widthByte, 0);
    entry.writeUInt8(heightByte, 1);
    entry.writeUInt8(0, 2); // color palette count (0 if >=8bpp)
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(img.buffer.length, 8); // image size in bytes
    entry.writeUInt32LE(offset, 12); // image offset

    entries.push(entry);
    imageBuffers.push(img.buffer);
    offset += img.buffer.length;
  }

  return Buffer.concat([header, ...entries, ...imageBuffers]);
}

async function main() {
  console.log('--- Iniziando la generación de iconos PNG/ICO desde tmp/logo.svg ---');
  
  if (!fs.existsSync(SVG_PATH)) {
    throw new Error(`No se encontró el archivo SVG en: ${SVG_PATH}`);
  }

  const svgBuffer = fs.readFileSync(SVG_PATH);
  console.log(`SVG original leído: ${svgBuffer.length} bytes`);

  const targets = [
    { filename: 'icon-512x512.png', size: 512 },
    { filename: 'icon-192x192.png', size: 192 },
    { filename: 'apple-touch-icon.png', size: 180 },
    { filename: 'apple-touch-icon-precomposed.png', size: 180 },
    { filename: 'icon.png', size: 512 },
    { filename: 'favicon-32x32.png', size: 32 },
    { filename: 'favicon-16x16.png', size: 16 },
  ];

  const generatedPngs = {};

  for (const target of targets) {
    const outPath = path.join(PUBLIC_DIR, target.filename);
    const pngBuffer = await sharp(svgBuffer, { density: 300 })
      .resize(target.size, target.size, { fit: 'contain', background: { r: 15, g: 23, b: 42, alpha: 1 } })
      .png({ compressionLevel: 9, adaptiveFiltering: true })
      .toBuffer();

    fs.writeFileSync(outPath, pngBuffer);
    generatedPngs[target.filename] = { size: target.size, buffer: pngBuffer, outPath };
    console.log(`Generado: public/${target.filename} (${target.size}x${target.size} px, ${pngBuffer.length} bytes)`);
  }

  // Generar favicon.ico con múltiples resoluciones (16, 32, 48)
  const ico48Buffer = await sharp(svgBuffer, { density: 300 })
    .resize(48, 48, { fit: 'contain', background: { r: 15, g: 23, b: 42, alpha: 1 } })
    .png()
    .toBuffer();

  const icoBuffer = await createIco([
    { width: 16, height: 16, buffer: generatedPngs['favicon-16x16.png'].buffer },
    { width: 32, height: 32, buffer: generatedPngs['favicon-32x32.png'].buffer },
    { width: 48, height: 48, buffer: ico48Buffer },
  ]);

  const icoPath = path.join(PUBLIC_DIR, 'favicon.ico');
  fs.writeFileSync(icoPath, icoBuffer);
  console.log(`Generado: public/favicon.ico (${icoBuffer.length} bytes)`);

  // Validación de integridad y decodificación
  console.log('\n--- Validación de archivos generados ---');
  let allValid = true;

  const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  for (const target of targets) {
    const filePath = path.join(PUBLIC_DIR, target.filename);
    const fileBuf = fs.readFileSync(filePath);

    if (fileBuf.length === 0) {
      console.error(`ERROR: ${target.filename} está vacío`);
      allValid = false;
      continue;
    }

    // Comprobar cabecera mágica PNG
    if (!fileBuf.subarray(0, 8).equals(PNG_HEADER)) {
      console.error(`ERROR: ${target.filename} no tiene la cabecera mágica PNG correcta`);
      allValid = false;
      continue;
    }

    // Decodificar con sharp para comprobar que la imagen es 100% válida
    try {
      const meta = await sharp(filePath).metadata();
      if (meta.width !== target.size || meta.height !== target.size || meta.format !== 'png') {
        console.error(`ERROR: Metadatos incorrectos para ${target.filename}:`, meta);
        allValid = false;
      } else {
        console.log(`✓ Verificado OK: public/${target.filename} (${meta.width}x${meta.height}, formato: ${meta.format}, canales: ${meta.channels}, espacio: ${meta.space})`);
      }
    } catch (err) {
      console.error(`ERROR decodificando ${target.filename}:`, err);
      allValid = false;
    }
  }

  // Validar favicon.ico
  const icoCheckBuf = fs.readFileSync(icoPath);
  if (icoCheckBuf.length > 0 && icoCheckBuf.readUInt16LE(0) === 0 && icoCheckBuf.readUInt16LE(2) === 1) {
    console.log(`✓ Verificado OK: public/favicon.ico (${icoCheckBuf.length} bytes, tipo ICO válido con ${icoCheckBuf.readUInt16LE(4)} resoluciones)`);
  } else {
    console.error('ERROR: favicon.ico no tiene cabecera válida');
    allValid = false;
  }

  if (!allValid) {
    throw new Error('La validación de algunos iconos falló');
  }

  console.log('\n¡Todos los iconos y favicon fueron generados y verificados con éxito!');
}

main().catch((err) => {
  console.error('Error durante la ejecución:', err);
  process.exit(1);
});
