import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4">
      <h2 className="text-2xl font-bold mb-2">Página no encontrada</h2>
      <p className="text-slate-400 text-sm mb-4">No pudimos encontrar el recurso solicitado.</p>
      <Link href="/" className="px-4 py-2 bg-blue-600 text-white font-medium rounded-lg text-sm">
        Volver al Inicio
      </Link>
    </div>
  );
}
