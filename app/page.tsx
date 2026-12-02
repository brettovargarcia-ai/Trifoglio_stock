'use client';

// Sanitizador global de console para evitar errores de referencia circular al serializar logs en el iFrame sandbox
if (typeof window !== 'undefined') {
  const originalLog = console.log;
  const originalWarn = console.warn;
  const originalError = console.error;

  const safeArg = (arg: any): any => {
    if (arg === null || arg === undefined) return arg;
    if (typeof arg !== 'object') return arg;
    if (arg instanceof Error) {
      return {
        name: arg.name,
        message: arg.message,
        stack: arg.stack,
      };
    }
    try {
      const seen = new WeakSet();
      return JSON.parse(
        JSON.stringify(arg, (key, value) => {
          if (typeof value === 'object' && value !== null) {
            if (seen.has(value)) {
              return '[Circular]';
            }
            seen.add(value);
          }
          return value;
        })
      );
    } catch {
      return '[Unserializable Object]';
    }
  };

  console.log = (...args: any[]) => {
    originalLog(...args.map(safeArg));
  };
  console.warn = (...args: any[]) => {
    originalWarn(...args.map(safeArg));
  };
  console.error = (...args: any[]) => {
    originalError(...args.map(safeArg));
  };
}


import React, { useState, useEffect, useMemo } from 'react';
import { doc, onSnapshot, setDoc, getDoc, getDocFromServer, runTransaction, collection, addDoc, query, orderBy, limit, where } from 'firebase/firestore';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import { db, auth } from '../lib/firebase';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? (error as Error).message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  return errInfo;
}
import { motion, AnimatePresence } from 'motion/react';
import {
  Truck,
  PlusCircle,
  BarChart2,
  ListFilter,
  Search,
  Download,
  FileSpreadsheet,
  FileText,
  AlertTriangle,
  CheckCircle2,
  ArrowDownRight,
  RotateCcw,
  Calendar,
  Box,
  TrendingUp,
  Layers,
  Info,
  ChevronDown,
  ChevronUp,
  Printer,
  History,
  User,
  Lock,
  LogOut,
  ShieldCheck,
  ShieldAlert,
  Eye,
  EyeOff,
  UserPlus,
  ArrowRight,
  Mail,
  Clock,
  Zap,
  QrCode,
  Tag,
  PieChart as PieChartIcon
} from 'lucide-react';
import QRScannerModal, { ParsedQRData } from '@/components/QRScannerModal';
import QRStickerModal, { QRStickerData } from '@/components/QRStickerModal';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// ─── MASTER DATA & CONSTANTS ──────────────────────────────────────────────────
const MAX_MOVIMIENTOS_HISTORIAL = 500;
const ADMIN_EMAIL = 'brettovargarcia@gmail.com';
const ALLOWED_OPERATOR_ROLES = [
  'Operador de Bodega',
  'Supervisor de Operaciones',
  'Coordinador de Despachos'
];

const EMPAQUES_BASE = [
  '40002249', '40002252', '40002438', '40002483', '40002522', '40002543',
  '40002548', '40002968', '40002974', '40002975', '40002978', '40002982',
  '40003172', '40002969', '40002579', '40003399', '40003286'
];

const COLORS_PIE = [
  '#10b981', // emerald-500
  '#3b82f6', // blue-500
  '#f59e0b', // amber-500
  '#8b5cf6', // purple-500
  '#ec4899', // pink-500
  '#06b6d4', // cyan-500
  '#f97316', // orange-500
  '#64748b'  // slate-500
];

const PIE_TOOLTIP_STYLES = [
  { text: 'text-emerald-400', border: 'border-emerald-500/60' },
  { text: 'text-blue-400', border: 'border-blue-500/60' },
  { text: 'text-amber-400', border: 'border-amber-500/60' },
  { text: 'text-purple-400', border: 'border-purple-500/60' },
  { text: 'text-pink-400', border: 'border-pink-500/60' },
  { text: 'text-cyan-400', border: 'border-cyan-500/60' },
  { text: 'text-orange-400', border: 'border-orange-500/60' },
  { text: 'text-slate-300', border: 'border-slate-500/60' }
];

const UN_PQ: Record<string, number> = {
  '40002249': 100,
  '40002252': 50,
  '40002438': 50,
  '40002483': 50,
  '40002522': 50,
  '40002543': 50,
  '40002548': 50,
  '40002968': 50,
  '40002974': 50,
  '40002975': 50,
  '40002978': 50,
  '40002982': 50,
  '40003172': 50,
  '40002969': 50,
  '40002579': 50,
  '40003399': 50,
  '40003286': 50,
};

const DESTINOS_POPULARES = [
  'Chaide Chaide',
  'Planta Principal',
  'Bodega Central',
  'Cliente Directo',
  'Distribuidor Zona Norte',
  'Distribuidor Zona Sur'
];

interface UserSession {
  uid: string;
  usuario: string;
  nombre: string;
  rol: string;
  role: string;
  avatar: string;
  metodo?: 'google' | 'email';
  emailVerified?: boolean;
}

interface AppToast {
  id: number;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => void;
}

interface Movimiento {
  id: number;
  fecha: string;
  hora: string;
  tipo: 'entrada' | 'salida';
  sku: string;
  lote?: string | null;
  descripcion?: string | null;
  cantidad: number; // unidades
  paquetes?: number | null;
  destinoONota: string;
  documento?: string | null;
  usuarioEmail?: string | null;
  usuarioNombre?: string | null;
}

interface AccionAuditoria {
  id: string;
  usuarioEmail: string;
  usuarioNombre: string;
  usuarioAvatar?: string;
  tipoAccion: 'Entrada Registrada' | 'Despacho Generado' | 'Escaneo QR' | 'Ticket Impreso' | 'Reversión' | 'Reporte Exportado' | 'Inicio de Sesión' | 'Meta Quincenal Actualizada';
  detalle: string;
  fecha: string;
  hora: string;
  badgeColor: 'amber' | 'blue' | 'emerald' | 'purple' | 'cyan' | 'red' | 'indigo';
  createdAt?: string;
}

// ── COMPONENTE DE LOGO VECTORIAL PROFESIONAL DE TRIFOGLIO EC ────────────────
const TrifoglioLogo = ({ className = "w-8 h-8", size = 32 }: { className?: string; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
  >
    <defs>
      <linearGradient id="cloverGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#10B981" />
        <stop offset="100%" stopColor="#059669" />
      </linearGradient>
      <linearGradient id="cloverGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="100%" stopColor="#1D4ED8" />
      </linearGradient>
      <linearGradient id="cloverGrad3" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#34D399" />
        <stop offset="100%" stopColor="#10B981" />
      </linearGradient>
      <linearGradient id="cloverGrad4" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#60A5FA" />
        <stop offset="100%" stopColor="#2563EB" />
      </linearGradient>
    </defs>
    
    {/* Base Contenedora de Bodega */}
    <rect x="6" y="6" width="88" height="88" rx="22" fill="#0F172A" stroke="#1E293B" strokeWidth="3" />
    
    {/* Trébol de 4 Hojas (Trifoglio) */}
    <path
      d="M50 50 C38 28 26 26 36 14 C46 2 54 2 64 14 C74 26 62 28 50 50 Z"
      fill="url(#cloverGrad1)"
    />
    <path
      d="M50 50 C72 38 74 26 86 36 C98 46 98 54 86 64 C74 74 72 62 50 50 Z"
      fill="url(#cloverGrad2)"
    />
    <path
      d="M50 50 C62 72 74 74 64 86 C54 98 46 98 36 86 C26 74 38 72 50 50 Z"
      fill="url(#cloverGrad3)"
    />
    <path
      d="M50 50 C28 62 26 74 14 64 C2 54 2 46 14 36 C26 26 28 38 50 50 Z"
      fill="url(#cloverGrad4)"
    />
    
    {/* Tallo del Trébol */}
    <path
      d="M50 50 Q48 76 38 90"
      stroke="#10B981"
      strokeWidth="5"
      strokeLinecap="round"
      fill="none"
    />
    
    {/* Núcleo de Caja Iso de Inventario */}
    <path d="M50 38 L62 44 L50 50 L38 44 Z" fill="#FFFFFF" opacity="0.95" />
    <path d="M38 44 L50 50 L50 62 L38 56 Z" fill="#CBD5E1" opacity="0.85" />
    <path d="M50 50 L62 44 L62 56 L50 62 Z" fill="#94A3B8" opacity="0.95" />
  </svg>
);

const getTimestampId = () => Date.now();
const getRandomSuffix = () => Math.floor(Math.random() * 900 + 100).toString();
const getLoteTimestamp = () => Date.now().toString().slice(-4);

export default function App() {
  const [isMounted, setIsMounted] = useState(false);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  // ── SISTEMA DE NOTIFICACIONES Y CONFIRMACIÓN EN INTERFAZ (SIN ALERT/CONFIRM NATIVO) ──
  const [appToast, setAppToast] = useState<AppToast | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

  const showNotice = (
    type: AppToast['type'],
    title: string,
    message: string,
    durationMs: number = 5000
  ) => {
    const id = Date.now();
    setAppToast({ id, type, title, message });
    setTimeout(() => {
      setAppToast(prev => (prev?.id === id ? null : prev));
    }, durationMs);
  };

  // ── ESTADO DE SESIÓN / AUTENTICACIÓN Y REGISTRO (Sincronizado con Firebase Auth) ──
  const [userSession, setUserSession] = useState<UserSession | null>(null);

  // Verificación de Administrador: requiere sesión activa en Firebase Auth y correo maestro o rol admin
  const isAdminUser = Boolean(
    userSession &&
    (
      userSession.usuario.toLowerCase() === ADMIN_EMAIL ||
      auth.currentUser?.email?.toLowerCase() === ADMIN_EMAIL ||
      userSession.role === 'admin' ||
      userSession.rol === 'Administrador General'
    )
  );

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Login Estado
  const [loginUsuario, setLoginUsuario] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Google Registration / Login Modal
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [customGoogleEmail, setCustomGoogleEmail] = useState('');

  // Email Registration State
  const [regNombreEmail, setRegNombreEmail] = useState('');
  const [regEmailInput, setRegEmailInput] = useState('');
  const [regPasswordInput, setRegPasswordInput] = useState('');
  const [regRolEmail, setRegRolEmail] = useState('Operador de Bodega');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    const userClean = loginUsuario.trim().toLowerCase();
    const passClean = loginPassword.trim();

    if (!userClean || !passClean) {
      setLoginError('Por favor ingresa tu correo electrónico y contraseña.');
      return;
    }

    if (userClean === 'bodega@trifoglio.ec') {
      setLoginError('El correo de prueba bodega@trifoglio.ec ha sido deshabilitado. Por favor ingresa con tu cuenta corporativa.');
      return;
    }

    setIsLoggingIn(true);

    try {
      const userCred = await signInWithEmailAndPassword(auth, userClean, passClean);
      const authUid = userCred.user.uid;
      const authEmail = (userCred.user.email || userClean).toLowerCase();

      // Verificación obligatoria en Firestore ('doc(db, "users", authUid)')
      const userDocRef = doc(db, 'users', authUid);
      let userDocSnap = await getDoc(userDocRef);

      // Si es el administrador maestro y aún no tiene su perfil creado en /users/{uid}, inicializarlo
      if (!userDocSnap.exists() && authEmail === ADMIN_EMAIL) {
        const adminPayload = {
          uid: authUid,
          usuario: authEmail,
          email: authEmail,
          nombre: (userCred.user.displayName || 'Administrador General').slice(0, 120),
          rol: 'Administrador General',
          role: 'admin',
          metodo: 'email' as const,
          activo: true,
          createdAt: new Date().toISOString()
        };
        await setDoc(userDocRef, adminPayload);
        userDocSnap = await getDoc(userDocRef);
      }

      if (!userDocSnap.exists()) {
        try { await signOut(auth); } catch {}
        localStorage.removeItem('tf_user_session');
        setUserSession(null);
        setLoginError('Acceso denegado: El perfil de usuario no se encuentra registrado en Firestore. Regístrate primero.');
        setIsLoggingIn(false);
        return;
      }

      const userData = userDocSnap.data();

      if (userData?.activo === false || userData?.estado === 'inactivo' || userData?.bloqueado === true) {
        try { await signOut(auth); } catch {}
        localStorage.removeItem('tf_user_session');
        setUserSession(null);
        setLoginError('Acceso denegado: Tu cuenta de usuario se encuentra inactiva o deshabilitada.');
        setIsLoggingIn(false);
        return;
      }

      const namePart = (userData?.nombre || userCred.user.displayName || authEmail.split('@')[0]).slice(0, 120);
      const userRolLabel = authEmail === ADMIN_EMAIL ? 'Administrador General' : (userData?.rol || userData?.role || 'Operador de Bodega');
      const userRoleInternal = authEmail === ADMIN_EMAIL ? 'admin' : (userData?.role || 'Operador de Bodega');
      const initials = namePart.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'US';

      const sessionObj: UserSession = {
        uid: authUid,
        usuario: authEmail,
        nombre: namePart,
        rol: userRolLabel,
        role: userRoleInternal,
        avatar: initials,
        metodo: 'email',
        emailVerified: userCred.user.emailVerified
      };

      setUserSession(sessionObj);
      registrarAccionAuditoria('Inicio de Sesión', `Acceso autenticado como ${sessionObj.nombre} (${sessionObj.rol})`, 'emerald', sessionObj);
    } catch (err: unknown) {
      console.warn('Error durante el login con Firebase Auth:', (err as Error)?.message || err);
      try { await signOut(auth); } catch {}
      localStorage.removeItem('tf_user_session');
      setUserSession(null);
      setLoginError('Credenciales incorrectas o cuenta no registrada en Firebase Authentication.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleAuth = async (selectedEmail?: string, selectedName?: string, isRegisteringParam?: boolean) => {
    const isRegistering = isRegisteringParam ?? (authMode === 'register');
    setLoginError('');
    setIsLoggingIn(true);

    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      const uid = user.uid;
      const email = (user.email || selectedEmail?.trim() || customGoogleEmail.trim() || '').toLowerCase();

      if (!email) {
        try { await signOut(auth); } catch {}
        localStorage.removeItem('tf_user_session');
        setUserSession(null);
        setLoginError('No se pudo obtener la dirección de correo electrónico de la cuenta de Google.');
        setIsLoggingIn(false);
        return;
      }

      if (email === 'bodega@trifoglio.ec') {
        try { await signOut(auth); } catch {}
        localStorage.removeItem('tf_user_session');
        setUserSession(null);
        setLoginError('El correo bodega@trifoglio.ec está deshabilitado.');
        setIsLoggingIn(false);
        return;
      }

      const userDocRef = doc(db, 'users', uid);
      let userDocSnap = null;
      try {
        userDocSnap = await getDoc(userDocRef);
      } catch (fsErr: unknown) {
        console.warn('Error consultando Firestore por UID (Google):', fsErr);
      }

      let userData = userDocSnap && userDocSnap.exists() ? userDocSnap.data() : null;
      let isNewAccount = false;

      if (!userData) {
        const isMasterAdmin = email === ADMIN_EMAIL && user.emailVerified;
        const assignedRole = isMasterAdmin ? 'admin' : 'Operador de Bodega';
        const assignedRolLabel = isMasterAdmin ? 'Administrador General' : 'Operador de Bodega';
        const safeName = (user.displayName || selectedName?.trim() || email.split('@')[0]).slice(0, 120);

        const newUserPayload = {
          uid,
          usuario: email,
          email,
          nombre: safeName,
          rol: assignedRolLabel,
          role: assignedRole,
          metodo: 'google' as const,
          activo: true,
          createdAt: new Date().toISOString()
        };

        try {
          await setDoc(userDocRef, newUserPayload);
          userData = newUserPayload;
          isNewAccount = true;
        } catch (fsErr: unknown) {
          handleFirestoreError(fsErr, OperationType.WRITE, `users/${uid}`);
          setLoginError('Error al inicializar el perfil de usuario en Firestore.');
          setIsLoggingIn(false);
          return;
        }
      }

      if (userData?.activo === false) {
        try { await signOut(auth); } catch {}
        localStorage.removeItem('tf_user_session');
        setUserSession(null);
        setShowGoogleModal(false);
        setLoginError('Acceso denegado: Tu cuenta de usuario se encuentra inactiva o deshabilitada.');
        setIsLoggingIn(false);
        return;
      }

      const name = (userData?.nombre || user.displayName || selectedName?.trim() || email.split('@')[0]).slice(0, 120);
      const isMasterAdmin = email === ADMIN_EMAIL && user.emailVerified;
      const rol = userData?.rol || (isMasterAdmin ? 'Administrador General' : 'Operador de Bodega');
      const role = isMasterAdmin ? 'admin' : (userData?.role || 'Operador de Bodega');
      const initials = name.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'G';

      const sessionObj: UserSession = {
        uid,
        usuario: email,
        nombre: name,
        rol,
        role,
        avatar: initials,
        metodo: 'google',
        emailVerified: user.emailVerified
      };

      setUserSession(sessionObj);
      registrarAccionAuditoria(
        'Inicio de Sesión',
        isRegistering || isNewAccount
          ? `Usuario autenticado y verificado con Google: ${sessionObj.nombre}`
          : `Acceso autenticado con Google como ${sessionObj.nombre}`,
        'emerald',
        sessionObj
      );
      setShowGoogleModal(false);
    } catch (err: unknown) {
      console.warn('Google Popup SignIn error/fallback:', (err as Error)?.message || err);
      try { await signOut(auth); } catch {}
      localStorage.removeItem('tf_user_session');
      setUserSession(null);
      setLoginError('Acceso cancelado o fallo en la autenticación con Google.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleEmailRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    const nameClean = regNombreEmail.trim().slice(0, 120);
    const emailClean = regEmailInput.trim().toLowerCase();
    const passClean = regPasswordInput.trim();

    if (!nameClean || !emailClean || !passClean) {
      setLoginError('Por favor completa todos los campos requeridos.');
      return;
    }

    if (emailClean === 'bodega@trifoglio.ec') {
      setLoginError('El correo bodega@trifoglio.ec no se puede utilizar para registrar una cuenta.');
      return;
    }

    if (passClean.length < 6) {
      setLoginError('La contraseña debe contener al menos 6 caracteres por seguridad.');
      return;
    }

    // Impedir auto-asignación de rol de administrador desde el formulario de registro
    const safeRol = ALLOWED_OPERATOR_ROLES.includes(regRolEmail)
      ? regRolEmail
      : 'Operador de Bodega';

    setIsLoggingIn(true);

    let uid: string | null = null;

    try {
      const userCred = await createUserWithEmailAndPassword(auth, emailClean, passClean);
      uid = userCred.user.uid;
    } catch (authErr: unknown) {
      console.warn('Firebase Auth user creation info:', (authErr as Error)?.message || authErr);
      setLoginError('No se pudo crear la cuenta: ' + ((authErr as Error)?.message || 'verifica que el correo sea válido y no esté registrado.'));
      setIsLoggingIn(false);
      return;
    }

    if (!uid) {
      setLoginError('No se obtuvo UID de Firebase Auth. Intenta nuevamente.');
      setIsLoggingIn(false);
      return;
    }

    const docRef = doc(db, 'users', uid);
    try {
      await setDoc(docRef, {
        uid,
        usuario: emailClean,
        email: emailClean,
        nombre: nameClean,
        rol: safeRol,
        role: safeRol,
        metodo: 'email',
        activo: true,
        createdAt: new Date().toISOString()
      });
    } catch (fsErr: unknown) {
      handleFirestoreError(fsErr, OperationType.CREATE, `users/${uid}`);
      setLoginError('Error al crear el perfil de usuario en Firestore.');
      setIsLoggingIn(false);
      return;
    }

    const initials = nameClean.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'US';
    const sessionObj: UserSession = {
      uid,
      usuario: emailClean,
      nombre: nameClean,
      rol: safeRol,
      role: safeRol,
      avatar: initials,
      metodo: 'email',
      emailVerified: false
    };

    setUserSession(sessionObj);
    registrarAccionAuditoria('Inicio de Sesión', `Nuevo operador registrado: ${sessionObj.nombre} (${sessionObj.rol})`, 'emerald', sessionObj);
    setIsLoggingIn(false);
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch {}
    setUserSession(null);
    localStorage.removeItem('tf_user_session');
  };

  // ── ESTADOS PRINCIPALES DE BODEGA & AUDITORÍA (Fuente de la Verdad Global: Firestore) ──
  const [stock, setStock] = useState<Record<string, number>>({});
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [accionesAuditoria, setAccionesAuditoria] = useState<AccionAuditoria[]>([]);
  const [isAuditExpanded, setIsAuditExpanded] = useState<boolean>(false);
  const [dashboardBoxes, setDashboardBoxes] = useState<{
    kpis: boolean;
    inventarioSku: boolean;
    topStockChart: boolean;
    pieStockChart: boolean;
    entregasSkuChart: boolean;
    eficiencia: boolean;
    tendencia: boolean;
  }>({
    kpis: false,
    inventarioSku: false,
    topStockChart: false,
    pieStockChart: false,
    entregasSkuChart: false,
    eficiencia: false,
    tendencia: false,
  });

  const toggleDashboardBox = (key: keyof typeof dashboardBoxes) => {
    setDashboardBoxes(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const setAllDashboardBoxes = (expanded: boolean) => {
    setDashboardBoxes({
      kpis: expanded,
      inventarioSku: expanded,
      topStockChart: expanded,
      pieStockChart: expanded,
      entregasSkuChart: expanded,
      eficiencia: expanded,
      tendencia: expanded,
    });
    setIsAuditExpanded(expanded);
  };

  const registrarAccionAuditoria = async (
    tipoAccion: AccionAuditoria['tipoAccion'],
    detalle: string,
    badgeColor: AccionAuditoria['badgeColor'] = 'blue',
    sessionOverriding?: UserSession
  ) => {
    const session = sessionOverriding || userSession;
    const currentEmail = (auth.currentUser?.email || session?.usuario || '').toLowerCase();
    if (!session || !auth.currentUser || !currentEmail) return;

    const nowIso = new Date().toISOString();
    const safeName = (session.nombre || currentEmail.split('@')[0] || 'Operador').slice(0, 120);
    const initials = (session.avatar || safeName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'US').slice(0, 10);

    try {
      await addDoc(collection(db, 'auditoria'), {
        usuarioEmail: currentEmail,
        usuarioNombre: safeName,
        usuarioAvatar: initials,
        tipoAccion,
        detalle: detalle.slice(0, 500),
        fecha: hoy(),
        hora: horaActual(),
        badgeColor,
        createdAt: nowIso
      });
    } catch (err: unknown) {
      handleFirestoreError(err, OperationType.CREATE, 'auditoria');
    }
  };

  const ultimasAccionesUsuario = useMemo(() => {
    if (!userSession) return [];
    return accionesAuditoria
      .filter(a => a.usuarioEmail === userSession.usuario || a.usuarioNombre === userSession.nombre)
      .slice(0, 5);
  }, [accionesAuditoria, userSession]);

  const [activeTab, setActiveTab] = useState<'dashboard' | 'inventario' | 'entradas' | 'salidas' | 'historial' | 'auditoria'>('dashboard');
  const [filtroPeriodoAuditoria, setFiltroPeriodoAuditoria] = useState<string>('quincena_actual');
  const [ordenAuditoria, setOrdenAuditoria] = useState<'desc' | 'asc'>('desc');

  // Protección de Ruta/Pestaña y Filtro Automático al acceder a 'auditoria':
  // Al entrar a la pestaña de auditoría se filtra y ordena automáticamente por la quincena actual de manera predeterminada
  useEffect(() => {
    if (activeTab === 'auditoria') {
      if (!isAdminUser) {
        setActiveTab('dashboard');
      } else {
        setFiltroPeriodoAuditoria('quincena_actual');
        setOrdenAuditoria('desc');
      }
    }
  }, [activeTab, isAdminUser]);
  const [expandedMovs, setExpandedMovs] = useState<Record<number, boolean>>({});
  const [expandedSkus, setExpandedSkus] = useState<Record<string, boolean>>({});
  const [ultimoDespachoBanner, setUltimoDespachoBanner] = useState<{
    mov: Movimiento;
    stockRestante: number;
  } | null>(null);

  // ── ESTADOS Y CALLBACKS PARA ESCÁNER DE CÓDIGOS QR / BARRAS ────────────────
  const [qrScannerModalOpen, setQrScannerModalOpen] = useState(false);
  const [qrScannerTargetTab, setQrScannerTargetTab] = useState<'entradas' | 'salidas'>('entradas');
  const [scanToast, setScanToast] = useState<string | null>(null);

  // ── ESTADOS Y MÉTODOS PARA GENERACIÓN DE STICKERS / ETIQUETAS QR ───────────
  const [qrStickerModalOpen, setQrStickerModalOpen] = useState(false);
  const [selectedStickerData, setSelectedStickerData] = useState<QRStickerData | null>(null);

  const abrirGeneradorSticker = (
    sku: string,
    lote?: string | null,
    unidades?: number | null,
    paquetes?: number | null,
    descripcion?: string | null,
    documento?: string | null
  ) => {
    const unPqVal = UN_PQ[sku] || 50;
    const finalUnits = (unidades !== undefined && unidades !== null) ? unidades : unPqVal;
    const finalPaqs = (paquetes !== undefined && paquetes !== null) ? paquetes : Math.max(1, Math.floor(finalUnits / unPqVal));

    setSelectedStickerData({
      sku,
      lote: lote || generarLoteQuincena(hoy()),
      unidades: finalUnits,
      paquetes: finalPaqs,
      descripcion: descripcion || `Empaque ${sku}`,
      documento: documento || undefined,
      fechaIngreso: hoy()
    });
    setQrStickerModalOpen(true);
  };

  const handleScanSuccess = (data: ParsedQRData) => {
    const scannedSku = data.sku;
    if (!scannedSku) return;

    if (qrScannerTargetTab === 'entradas') {
      const matchSku = listaSkus.find(s => s.toLowerCase() === scannedSku.toLowerCase());
      if (matchSku) {
        setEntSku(matchSku);
      } else {
        setEntSku('OTRO');
        setEntSkuCustom(scannedSku);
      }

      if (data.lote) setEntLote(data.lote);
      if (data.descripcion) setEntDescripcion(data.descripcion);
      if (data.cantidad && !isNaN(data.cantidad)) setEntCant(String(data.cantidad));

      setActiveTab('entradas');
      setScanToast(`Código QR / Barras detectado: SKU ${scannedSku} cargado en Inventario`);
      registrarAccionAuditoria('Escaneo QR', `SKU escaneado: ${scannedSku} para Carga de Stock`, 'emerald');
      setTimeout(() => setScanToast(null), 5000);
    } else if (qrScannerTargetTab === 'salidas') {
      const matchSku = listaSkus.find(s => s.toLowerCase() === scannedSku.toLowerCase());
      if (matchSku) {
        setSalSku(matchSku);
      } else {
        showNotice(
          'warning',
          'SKU no registrado en bodega',
          `El SKU escaneado "${scannedSku}" no se encuentra en el listado de productos disponibles para despacho.`
        );
        return;
      }

      if (data.cantidad && !isNaN(data.cantidad)) setSalCant(String(data.cantidad));
      if (data.documento) setSalDoc(data.documento);

      setActiveTab('salidas');
      setScanToast(`Código QR / Barras detectado: SKU ${scannedSku} cargado para Entrega`);
      registrarAccionAuditoria('Escaneo QR', `SKU escaneado: ${scannedSku} para Registro de Entrega`, 'emerald');
      setTimeout(() => setScanToast(null), 5000);
    }
  };

  const toggleExpandMov = (id: number) => {
    setExpandedMovs(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleExpandSku = (sku: string) => {
    setExpandedSkus(prev => ({ ...prev, [sku]: !prev[sku] }));
  };

  // ── ESTADO Y LÓGICA PARA LIMPIAR DATOS DE PRUEBA ───────────────────────────
  
  
  // ── IMPRIMIR TICKET DE DESPACHO PARA TRANSPORTISTA (PDF) ────────────────────
  const imprimirTicketTransportista = (mov: Movimiento, stockRestanteForzado?: number) => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [80, 160] // Tamaño comprobante / recibo térmico (80mm x 160mm)
    });

    const unPq = UN_PQ[mov.sku] || 50;
    const paqDesp = Math.floor(mov.cantidad / unPq);
    const restoDesp = mov.cantidad % unPq;

    const stockActual = stockRestanteForzado !== undefined ? stockRestanteForzado : (stock[mov.sku] || 0);
    const paqStock = Math.floor(stockActual / unPq);
    const restoStock = stockActual % unPq;

    // Encabezado del Ticket
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(11);
    doc.text("TRIFOGLIO EC", 40, 10, { align: "center" });

    doc.setFontSize(8);
    doc.setFont("Helvetica", "bold");
    doc.text("COMPROBANTE DE DESPACHO", 40, 14.5, { align: "center" });
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text("TICKET PARA TRANSPORTISTA", 40, 18.5, { align: "center" });

    doc.setLineWidth(0.3);
    doc.line(5, 21, 75, 21);

    let y = 26;
    doc.setFontSize(8);

    // Folio y Fecha
    doc.setFont("Helvetica", "bold");
    doc.text(`Folio: #DESP-${mov.id.toString().slice(-6)}`, 5, y);
    y += 4.5;
    doc.setFont("Helvetica", "normal");
    doc.text(`Fecha: ${mov.fecha}   Hora: ${mov.hora}`, 5, y);
    y += 5;

    doc.line(5, y, 75, y);
    y += 5;

    // Datos de Destino y Guía
    doc.setFont("Helvetica", "bold");
    doc.text("DESTINO / CLIENTE:", 5, y);
    y += 4;

    doc.setFont("Helvetica", "normal");
    doc.text(`${mov.destinoONota}`, 5, y);
    y += 4.5;

    if (mov.documento) {
      doc.setFont("Helvetica", "bold");
      doc.text("GUÍA / DOC:", 5, y);
      doc.setFont("Helvetica", "normal");
      doc.text(`${mov.documento}`, 26, y);
      y += 4.5;
    }

    doc.line(5, y, 75, y);
    y += 5;

    // Detalle de Mercancía Despachada
    doc.setFont("Helvetica", "bold");
    doc.text("MERCANCÍA DESPACHADA:", 5, y);
    y += 4.5;

    doc.setFont("Helvetica", "normal");
    doc.text(`SKU / Empaque:`, 5, y);
    doc.setFont("Helvetica", "bold");
    doc.text(`${mov.sku}`, 38, y);
    y += 4;

    doc.setFont("Helvetica", "normal");
    doc.text(`Presentación:`, 5, y);
    doc.text(`${unPq} un/paquete`, 38, y);
    y += 4;

    doc.setFont("Helvetica", "bold");
    doc.text(`Paquetes:`, 5, y);
    doc.text(`${paqDesp} paq ${restoDesp > 0 ? `(+${restoDesp} un)` : ''}`, 38, y);
    y += 4.5;

    doc.setFont("Helvetica", "bold");
    doc.text(`TOTAL UNIDADES:`, 5, y);
    doc.setFontSize(9);
    doc.text(`${mov.cantidad.toLocaleString()} un`, 38, y);
    doc.setFontSize(8);
    y += 5.5;

    doc.line(5, y, 75, y);
    y += 5;

    // Constancia de Stock Restante
    doc.setFont("Helvetica", "bold");
    doc.text("CONSTANCIA EN BODEGA:", 5, y);
    y += 4.5;

    doc.setFont("Helvetica", "normal");
    doc.text(`Stock Restante (Paq):`, 5, y);
    doc.text(`${paqStock} paq ${restoStock > 0 ? `(+${restoStock} un)` : ''}`, 38, y);
    y += 4;

    doc.setFont("Helvetica", "normal");
    doc.text(`Stock Total Restante:`, 5, y);
    doc.setFont("Helvetica", "bold");
    doc.text(`${stockActual.toLocaleString()} un`, 38, y);
    y += 6;

    doc.line(5, y, 75, y);
    y += 7;

    // Recibido Conforme / Firma Transportista
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text("FIRMA Y RECIBIDO TRANSPORTISTA:", 5, y);
    y += 11;

    doc.setLineWidth(0.2);
    doc.line(15, y, 65, y);
    y += 3.5;
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(7);
    doc.text("Nombre / Firma Transportista", 40, y, { align: "center" });

    y += 8;
    doc.text("Planta Trifoglio EC - Control de Salidas", 40, y, { align: "center" });

    registrarAccionAuditoria('Ticket Impreso', `Guía Transportista SKU ${mov.sku} (${mov.cantidad.toLocaleString()} un)`, 'purple');

    doc.save(`Ticket_Despacho_${mov.sku}_${mov.fecha}.pdf`);
  };

  // Cargar estado inicial desde localStorage al montar en el cliente (evita hydration mismatch)
  useEffect(() => {
    const timer = setTimeout(() => setIsMounted(true), 0);
    try {
      // Purga automática de datos de prueba previos (stickers, ingresos, movimientos)
      const wasPurged = localStorage.getItem('tf_app_purged_clean_v10');
      if (!wasPurged) {
        localStorage.removeItem('tf_stock');
        localStorage.removeItem('tf_movimientos');
        localStorage.removeItem('tf_despachos');
        localStorage.removeItem('tf_acciones_auditoria');
        localStorage.setItem('tf_app_purged_clean_v10', 'true');
      }
      localStorage.removeItem('tf_dashboard_boxes_v1');
      localStorage.removeItem('tf_dashboard_audit_v1');
    } catch {
      // Ignorar errores de localStorage
    }
    return () => clearTimeout(timer);
  }, []);

  // Validar conexión con Firestore una vez autenticado el usuario
  useEffect(() => {
    if (!userSession?.uid || !auth.currentUser) return;
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'wms_data', 'general'));
      } catch (error: unknown) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.warn('Conexión Firestore: El cliente está en modo fuera de línea.');
        }
      }
    }
    testConnection();
  }, [userSession?.uid]);

  // Observador de estado de autenticación de Firebase Auth ( Única Fuente de Verdad de Sesión )
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser || !firebaseUser.email) {
        setUserSession(null);
        try {
          localStorage.removeItem('tf_user_session');
        } catch {}
        setIsAuthChecking(false);
        return;
      }

      const email = firebaseUser.email.toLowerCase();
      if (email === 'bodega@trifoglio.ec') {
        try { await signOut(auth); } catch {}
        setUserSession(null);
        try { localStorage.removeItem('tf_user_session'); } catch {}
        setIsAuthChecking(false);
        return;
      }

      try {
        const uid = firebaseUser.uid;
        const userDocRef = doc(db, 'users', uid);
        const userDocSnap = await getDoc(userDocRef);
        let userData = userDocSnap.exists() ? userDocSnap.data() : null;

        if (!userData) {
          const isMasterAdmin = email === ADMIN_EMAIL;
          const fallbackName = (firebaseUser.displayName || email.split('@')[0] || 'Operador').slice(0, 120);
          const defaultRol = isMasterAdmin ? 'Administrador General' : 'Operador de Bodega';
          const defaultRole = isMasterAdmin ? 'admin' : 'Operador de Bodega';
          const providerMethod: 'google' | 'email' = firebaseUser.providerData.some(p => p.providerId === 'google.com')
            ? 'google'
            : 'email';

          const newProfile = {
            uid,
            usuario: email,
            email,
            nombre: fallbackName,
            rol: defaultRol,
            role: defaultRole,
            metodo: providerMethod,
            activo: true,
            createdAt: new Date().toISOString()
          };
          await setDoc(userDocRef, newProfile);
          userData = newProfile;
        }

        if (userData.activo === false) {
          try { await signOut(auth); } catch {}
          setUserSession(null);
          try { localStorage.removeItem('tf_user_session'); } catch {}
          setLoginError('Acceso denegado: Tu cuenta de usuario se encuentra deshabilitada.');
          setIsAuthChecking(false);
          return;
        }

        const isMasterAdmin = email === ADMIN_EMAIL;
        const namePart = (userData.nombre || firebaseUser.displayName || email.split('@')[0]).slice(0, 120);
        const initials = namePart.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'US';
        const resolvedRole = isMasterAdmin ? 'admin' : (userData.role || 'Operador de Bodega');
        const resolvedRol = isMasterAdmin ? 'Administrador General' : (userData.rol || 'Operador de Bodega');

        const sessionObj: UserSession = {
          uid,
          usuario: email,
          nombre: namePart,
          rol: resolvedRol,
          role: resolvedRole,
          avatar: initials,
          metodo: userData.metodo === 'google' ? 'google' : 'email',
          emailVerified: firebaseUser.emailVerified
        };
        setUserSession(sessionObj);
      } catch (err: unknown) {
        handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
      } finally {
        setIsAuthChecking(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Sincronización en tiempo real con Firebase Firestore (Source of Truth Global)
  useEffect(() => {
    if (!userSession?.uid || !auth.currentUser) return;

    let unsubscribe: (() => void) | undefined;
    try {
      const docRef = doc(db, 'wms_data', 'general');
      unsubscribe = onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.stock) setStock(data.stock);
          if (data.movimientos) setMovimientos(data.movimientos);
          if (data.metasQuincenales) setMetasQuincenales(data.metasQuincenales);
        }
      }, (err) => {
        handleFirestoreError(err, OperationType.GET, 'wms_data/general');
      });
    } catch (err: unknown) {
      console.warn('Error con el listener de Firestore:', err);
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [userSession?.uid]);

  // Sincronización en tiempo real con la colección 'auditoria' de Firestore
  // Sin orderBy en servidor para no excluir documentos previos sin campo 'createdAt'
  useEffect(() => {
    if (!userSession?.uid || !auth.currentUser) {
      setAccionesAuditoria([]);
      return;
    }

    let unsubscribe: (() => void) | undefined;
    try {
      const q = isAdminUser
        ? query(
            collection(db, 'auditoria'),
            limit(250)
          )
        : query(
            collection(db, 'auditoria'),
            where('usuarioEmail', '==', userSession.usuario),
            limit(25)
          );

      unsubscribe = onSnapshot(q, (snapshot) => {
        const items: AccionAuditoria[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          items.push({
            id: docSnap.id,
            usuarioEmail: data.usuarioEmail || 'usuario@trifoglio.ec',
            usuarioNombre: data.usuarioNombre || 'Usuario',
            usuarioAvatar: data.usuarioAvatar || data.usuarioNombre?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'US',
            tipoAccion: data.tipoAccion || 'Inicio de Sesión',
            detalle: data.detalle || '',
            fecha: data.fecha || '',
            hora: data.hora || '',
            badgeColor: data.badgeColor || 'blue',
            createdAt: data.createdAt || `${data.fecha || ''}T${data.hora || '00:00'}`
          });
        });
        items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setAccionesAuditoria(items);
      }, (err) => {
        handleFirestoreError(err, OperationType.LIST, 'auditoria');
      });
    } catch (err: unknown) {
      console.warn('Error al configurar query de auditoría:', err);
    }

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isAdminUser, userSession?.uid, userSession?.usuario]);

  // Helpers de fecha y hora
  const hoy = () => new Date().toISOString().split('T')[0];
  const horaActual = () => new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

  // Helper para generar el número de lote automático según la quincena del mes (01-15 = Q1, 16-fin de mes = Q2)
  const generarLoteQuincena = (fechaStr: string) => {
    if (!fechaStr) return '';
    const parts = fechaStr.split('-');
    if (parts.length < 3) return '';
    const year = parts[0];
    const monthInt = parseInt(parts[1], 10);
    const dayInt = parseInt(parts[2], 10);

    if (isNaN(dayInt) || isNaN(monthInt)) return '';

    const quincena = dayInt <= 15 ? 'Q1' : 'Q2';
    const meses = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
    const mesNombre = meses[monthInt - 1] || parts[1];

    return `LOTE-${quincena}-${mesNombre}-${year}`;
  };

  const getQuincenaKey = (fechaStr: string = hoy()) => {
    if (!fechaStr) return '';
    const parts = fechaStr.split('-');
    if (parts.length < 3) return '';
    const y = parts[0];
    const m = parts[1];
    const d = parseInt(parts[2], 10);
    const q = d <= 15 ? 'Q1' : 'Q2';
    return `${y}-${m}-${q}`;
  };

  const getQuincenaLabel = (quincenaKey: string) => {
    const parts = quincenaKey.split('-');
    if (parts.length === 3) {
      const [y, m, q] = parts;
      const meses = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
      const mesNombre = meses[parseInt(m, 10)] || m;
      const qLabel = q === 'Q1' ? 'Quincena 1 (1 - 15)' : 'Quincena 2 (16 - Fin de Mes)';
      return `${mesNombre} ${y} - ${qLabel}`;
    }
    return quincenaKey;
  };

  const getQuincenaRangoFechas = (quincenaKey: string) => {
    const parts = quincenaKey.split('-');
    if (parts.length === 3) {
      const [y, m, q] = parts;
      const year = parseInt(y, 10);
      const month = parseInt(m, 10);
      if (q === 'Q1') {
        return { inicio: `${y}-${m}-01`, fin: `${y}-${m}-15` };
      } else {
        const lastDay = new Date(year, month, 0).getDate();
        return { inicio: `${y}-${m}-16`, fin: `${y}-${m}-${lastDay}` };
      }
    }
    return { inicio: '', fin: '' };
  };

  const [metasQuincenales, setMetasQuincenales] = useState<Record<string, number>>({});
  const quincenaActualKey = getQuincenaKey(hoy());
  const [selectedQuincenaReporte, setSelectedQuincenaReporte] = useState(quincenaActualKey);

  // Filtro mensual para la gráfica de Mayores Entregas por SKU (Mes actual por defecto, con opción 'TODOS' para Total Histórico)
  const mesActualKey = hoy().slice(0, 7);
  const [mesFiltroEntregas, setMesFiltroEntregas] = useState<string>(mesActualKey);

  const formatMesLabel = (mesKey: string) => {
    if (mesKey === 'TODOS') return 'Total Histórico';
    const parts = mesKey.split('-');
    if (parts.length === 2) {
      const [y, m] = parts;
      const meses = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
      const mesNombre = meses[parseInt(m, 10)] || m;
      return `${mesNombre} ${y}`;
    }
    return mesKey;
  };

  const metaQuincenaActual = metasQuincenales[selectedQuincenaReporte] || 50000;
  const [inputMetaQuincena, setInputMetaQuincena] = useState(String(metaQuincenaActual));

  useEffect(() => {
    setInputMetaQuincena(String(metasQuincenales[selectedQuincenaReporte] || 50000));
  }, [selectedQuincenaReporte, metasQuincenales]);

  const quincenaRango = getQuincenaRangoFechas(selectedQuincenaReporte);
  const totalProducidoQuincena = useMemo(() => {
    if (!quincenaRango.inicio || !quincenaRango.fin) return 0;
    return movimientos
      .filter(m => m.tipo === 'entrada' && m.fecha >= quincenaRango.inicio && m.fecha <= quincenaRango.fin)
      .reduce((acc, m) => acc + m.cantidad, 0);
  }, [movimientos, quincenaRango]);

  const porcentajeProgresoQuincena = metaQuincenaActual > 0 ? Math.min(100, Math.round((totalProducidoQuincena / metaQuincenaActual) * 100)) : 0;
  const porcentajeRealQuincena = metaQuincenaActual > 0 ? ((totalProducidoQuincena / metaQuincenaActual) * 100).toFixed(1) : '0';

  const handleGuardarMetaQuincena = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminUser) {
      showNotice('error', 'Acceso Restringido', 'Solo el administrador autorizado puede definir o modificar metas quincenales.');
      return;
    }
    const nuevaMeta = parseInt(inputMetaQuincena, 10);
    if (isNaN(nuevaMeta) || nuevaMeta < 0) {
      showNotice('warning', 'Meta Inválida', 'Ingresa una cantidad numérica válida mayor o igual a cero.');
      return;
    }

    try {
      await runTransaction(db, async (transaction) => {
        const docRef = doc(db, 'wms_data', 'general');
        const docSnap = await transaction.get(docRef);
        let currentMetas: Record<string, number> = {};
        if (docSnap.exists() && docSnap.data().metasQuincenales) {
          currentMetas = docSnap.data().metasQuincenales;
        }
        const updatedMetas = {
          ...currentMetas,
          [selectedQuincenaReporte]: nuevaMeta
        };
        transaction.set(docRef, {
          metasQuincenales: updatedMetas,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      });

      registrarAccionAuditoria('Meta Quincenal Actualizada', `Meta para ${selectedQuincenaReporte} fijada en ${nuevaMeta.toLocaleString()} unidades`, 'indigo');
      showNotice(
        'success',
        'Meta Quincenal Actualizada',
        `Meta para ${getQuincenaLabel(selectedQuincenaReporte)} fijada en ${nuevaMeta.toLocaleString()} unidades.`
      );
    } catch (error: unknown) {
      console.error('Error al guardar meta quincenal:', error);
      handleFirestoreError(error, OperationType.UPDATE, 'wms_data/general');
      showNotice('error', 'Error al guardar meta', (error as Error).message || 'Sin conexión con Firestore');
    }
  };

  // Lista combinada de SKUs (Maestros + con stock o registrados)
  const setSkus = new Set<string>();
  EMPAQUES_BASE.forEach(s => setSkus.add(s));
  Object.keys(stock).forEach(s => setSkus.add(s));
  movimientos.forEach(m => setSkus.add(m.sku));
  const listaSkus = Array.from(setSkus).sort();

  // ── FORMULARIO: ENTRADA / INVENTARIO ─────────────────────────────────────────
  const [entFecha, setEntFecha] = useState(hoy());
  const [entSku, setEntSku] = useState('');
  const [entSkuCustom, setEntSkuCustom] = useState('');
  const [entLote, setEntLote] = useState(() => generarLoteQuincena(new Date().toISOString().split('T')[0]));
  const [entDescripcion, setEntDescripcion] = useState('');
  const [entModo, setEntModo] = useState<'paquetes' | 'unidades'>('unidades');
  const [entCant, setEntCant] = useState('');
  const [entNota, setEntNota] = useState('');

  // Actualizar el número de lote quincenal automáticamente al cambiar la fecha de ingreso
  useEffect(() => {
    if (!entFecha) return;
    setEntLote(prev => {
      if (!prev || prev.startsWith('LOTE-Q1-') || prev.startsWith('LOTE-Q2-')) {
        return generarLoteQuincena(entFecha);
      }
      return prev;
    });
  }, [entFecha]);

  // Estado para el modal de resolución de duplicados (Lote / Descripción)
  const [dupModalData, setDupModalData] = useState<{
    sku: string;
    lote: string;
    descripcion: string;
    unidadesTotales: number;
    paquetesCalc: number;
    entFecha: string;
    entNota: string;
    matchingMov?: Movimiento;
    criterioMatch: 'lote' | 'descripcion' | 'lote_y_descripcion' | 'sku_existente';
  } | null>(null);

  const skuEntradaFinal = entSku === 'OTRO' ? entSkuCustom.trim().toUpperCase() : entSku;

  const handleAgregarEntrada = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skuEntradaFinal) {
      showNotice('warning', 'SKU Requerido', 'Por favor selecciona o ingresa un código SKU válido.');
      return;
    }
    const val = parseInt(entCant, 10);
    if (isNaN(val) || val <= 0) {
      showNotice('warning', 'Cantidad Inválida', 'Ingresa una cantidad numérica válida mayor a 0.');
      return;
    }

    const unidadesPorPq = UN_PQ[skuEntradaFinal] || 50;
    const unidadesTotales = entModo === 'paquetes' ? val * unidadesPorPq : val;
    const paquetesCalc = entModo === 'paquetes' ? val : Math.floor(unidadesTotales / unidadesPorPq);

    const loteClean = entLote.trim();
    const descClean = entDescripcion.trim();

    // Buscar si existe un movimiento previo con el mismo SKU y el mismo Lote o la misma Descripción
    const matchingMov = movimientos.find(m => {
      if (m.sku !== skuEntradaFinal) return false;
      
      const matchLote = loteClean !== '' && m.lote && m.lote.toLowerCase() === loteClean.toLowerCase();
      const matchDesc = descClean !== '' && (
        (m.descripcion && m.descripcion.toLowerCase() === descClean.toLowerCase()) ||
        (m.destinoONota && m.destinoONota.toLowerCase() === descClean.toLowerCase())
      );
      
      return matchLote || matchDesc;
    });

    const hasExistingStock = (stock[skuEntradaFinal] || 0) > 0;

    // Si se detecta coincidencia por lote, por descripción o si el SKU ya tiene stock registrado y se especificó lote/descripción
    if (matchingMov || (hasExistingStock && (loteClean !== '' || descClean !== ''))) {
      let criterio: 'lote' | 'descripcion' | 'lote_y_descripcion' | 'sku_existente' = 'sku_existente';
      if (matchingMov) {
        const matchLote = loteClean !== '' && matchingMov.lote?.toLowerCase() === loteClean.toLowerCase();
        const matchDesc = descClean !== '' && matchingMov.descripcion?.toLowerCase() === descClean.toLowerCase();
        if (matchLote && matchDesc) criterio = 'lote_y_descripcion';
        else if (matchLote) criterio = 'lote';
        else if (matchDesc) criterio = 'descripcion';
      }

      setDupModalData({
        sku: skuEntradaFinal,
        lote: loteClean || matchingMov?.lote || 'LOTE-EXISTENTE',
        descripcion: descClean || matchingMov?.descripcion || 'Ingreso de Inventario',
        unidadesTotales,
        paquetesCalc,
        entFecha: entFecha || hoy(),
        entNota: entNota.trim(),
        matchingMov,
        criterioMatch: criterio
      });
      return; // Esperar decisión del usuario en el modal
    }

    // Si no hay duplicado, procesar normalmente
    ejecutarIngresoStock(
      skuEntradaFinal,
      unidadesTotales,
      paquetesCalc,
      loteClean || undefined,
      descClean || undefined,
      entFecha || hoy(),
      entNota.trim()
    );
  };

  const ejecutarIngresoStock = async (
    sku: string,
    unidades: number,
    paquetes: number,
    lote?: string,
    descripcion?: string,
    fecha?: string,
    nota?: string,
    mensajeSuccess?: string
  ) => {
    const nuevoMov: Movimiento = {
      id: getTimestampId(),
      fecha: fecha || hoy(),
      hora: horaActual(),
      tipo: 'entrada',
      sku,
      lote: lote ? lote.slice(0, 80) : null,
      descripcion: (descripcion || '').slice(0, 250),
      cantidad: unidades,
      paquetes: paquetes ?? null,
      destinoONota: (nota || (lote ? `Ingreso Lote #${lote}` : 'Ingreso de Inventario')).slice(0, 250),
      usuarioEmail: userSession?.usuario || auth.currentUser?.email || null,
      usuarioNombre: userSession?.nombre || null
    };

    try {
      await runTransaction(db, async (transaction) => {
        const docRef = doc(db, 'wms_data', 'general');
        const docSnap = await transaction.get(docRef);
        
        let currentStock: Record<string, number> = {};
        let currentMovs: Movimiento[] = [];
        
        if (docSnap.exists()) {
          currentStock = docSnap.data().stock || {};
          currentMovs = docSnap.data().movimientos || [];
        }
        
        const newStock = {
          ...currentStock,
          [sku]: (currentStock[sku] || 0) + unidades
        };
        const newMovs = [nuevoMov, ...currentMovs].slice(0, MAX_MOVIMIENTOS_HISTORIAL);
        
        transaction.set(docRef, {
          stock: newStock,
          movimientos: newMovs,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      });

      // Registrar en auditoría de acciones de usuario
      registrarAccionAuditoria('Entrada Registrada', `SKU ${sku}: +${unidades.toLocaleString()} un (${paquetes} paq)${lote ? ` - Lote #${lote}` : ''}`, 'amber');

      // Limpiar campos y fijar nuevamente el lote quincenal de la fecha de ingreso
      setEntCant('');
      setEntNota('');
      setEntLote(generarLoteQuincena(entFecha || hoy()));
      setEntDescripcion('');
      setEntSkuCustom('');

      showNotice(
        'success',
        'Ingreso de Stock Registrado',
        mensajeSuccess || `Entrada de ${unidades.toLocaleString()} unidades (${paquetes} paq) registrada para ${sku}${lote ? ` • Lote: ${lote}` : ''}.`
      );
    } catch (error: unknown) {
      console.error('Transaction failed:', error);
      handleFirestoreError(error, OperationType.UPDATE, 'wms_data/general');
      showNotice('error', 'Error al registrar ingreso', (error as Error).message || 'Sin conexión o permisos insuficientes');
    }
  };

  const handleConfirmarSumarLote = () => {
    if (!dupModalData) return;
    const { sku, unidadesTotales, paquetesCalc, lote, descripcion, entFecha, entNota } = dupModalData;
    
    ejecutarIngresoStock(
      sku,
      unidadesTotales,
      paquetesCalc,
      lote,
      descripcion,
      entFecha,
      `Sumado a lote existente #${lote}${entNota ? ` (${entNota})` : ''}`,
      `Se sumaron ${unidadesTotales.toLocaleString()} unidades al lote existente #${lote} del SKU ${sku}.`
    );
    setDupModalData(null);
  };

  const handleConfirmarCrearLoteNuevo = () => {
    if (!dupModalData) return;
    const { sku, unidadesTotales, paquetesCalc, lote, descripcion, entFecha, entNota } = dupModalData;
    
    // Generar un código distintivo para el nuevo lote
    const rndSuffix = getRandomSuffix();
    const nuevoLoteCode = lote ? `${lote}-NUEVO-${rndSuffix}` : `LOTE-${getLoteTimestamp()}`;

    ejecutarIngresoStock(
      sku,
      unidadesTotales,
      paquetesCalc,
      nuevoLoteCode,
      descripcion ? `${descripcion} (Nuevo Lote)` : 'Nuevo Lote Independiente',
      entFecha,
      `Nuevo lote registrado #${nuevoLoteCode}${entNota ? ` (${entNota})` : ''}`,
      `Se creó el nuevo lote #${nuevoLoteCode} con ${unidadesTotales.toLocaleString()} unidades para el SKU ${sku}.`
    );
    setDupModalData(null);
  };

  // ── FORMULARIO: SALIDA / ENTREGA ─────────────────────────────────────────────
  const [salFecha, setSalFecha] = useState(hoy());
  const [salSku, setSalSku] = useState('');
  const [salCant, setSalCant] = useState('');
  const [salDestino, setSalDestino] = useState('Chaide Chaide');
  const [salDestinoCustom, setSalDestinoCustom] = useState('');
  const [salDoc, setSalDoc] = useState('');

  const destinoFinal = salDestino === 'OTRO' ? salDestinoCustom.trim() : salDestino;
  const stockDisponible = salSku ? (stock[salSku] || 0) : 0;

  const handleRegistrarEntrega = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!salSku) {
      showNotice('warning', 'SKU Requerido', 'Selecciona un SKU disponible para despachar.');
      return;
    }

    const val = parseInt(salCant, 10);
    if (isNaN(val) || val <= 0) {
      showNotice('warning', 'Cantidad Inválida', 'Ingresa una cantidad válida mayor a 0.');
      return;
    }

    if (!destinoFinal) {
      showNotice('warning', 'Destino Requerido', 'Ingresa o selecciona un cliente o destino de entrega.');
      return;
    }

    const nuevoMov: Movimiento = {
      id: getTimestampId(),
      fecha: salFecha || hoy(),
      hora: horaActual(),
      tipo: 'salida',
      sku: salSku,
      cantidad: val,
      destinoONota: destinoFinal.slice(0, 250),
      documento: salDoc.trim() ? salDoc.trim().slice(0, 80) : null,
      usuarioEmail: userSession?.usuario || auth.currentUser?.email || null,
      usuarioNombre: userSession?.nombre || null
    };

    try {
      await runTransaction(db, async (transaction) => {
        const docRef = doc(db, 'wms_data', 'general');
        const docSnap = await transaction.get(docRef);
        
        let currentStock: Record<string, number> = {};
        let currentMovs: Movimiento[] = [];
        
        if (docSnap.exists()) {
          currentStock = docSnap.data().stock || {};
          currentMovs = docSnap.data().movimientos || [];
        }
        
        const stockActualNum = currentStock[salSku] || 0;
        if (val > stockActualNum) {
          throw new Error(`La cantidad solicitada (${val} un) supera el stock disponible (${stockActualNum} un).`);
        }
        
        const nuevoStockVal = Math.max(0, stockActualNum - val);
        const nuevoStockObj = {
          ...currentStock,
          [salSku]: nuevoStockVal
        };
        const nuevosMovs = [nuevoMov, ...currentMovs].slice(0, MAX_MOVIMIENTOS_HISTORIAL);
        
        transaction.set(docRef, {
          stock: nuevoStockObj,
          movimientos: nuevosMovs,
          updatedAt: new Date().toISOString()
        }, { merge: true });

        setUltimoDespachoBanner({
          mov: nuevoMov,
          stockRestante: nuevoStockVal
        });
      });

      registrarAccionAuditoria('Despacho Generado', `SKU ${salSku}: -${val.toLocaleString()} un para ${destinoFinal}${salDoc ? ` (Doc: ${salDoc})` : ''}`, 'blue');

      setSalCant('');
      setSalDoc('');
      setSalDestinoCustom('');
      showNotice('success', 'Despacho Registrado', `Se descontaron ${val.toLocaleString()} unidades del SKU ${salSku} con destino a ${destinoFinal}.`);
    } catch (error: unknown) {
      console.error('Transaction failed:', error);
      handleFirestoreError(error, OperationType.UPDATE, 'wms_data/general');
      showNotice('error', 'No se pudo procesar el despacho', (error as Error).message || 'Sin conexión con Firestore');
    }
  };

  // ── ELIMINAR / REVERTIR MOVIMIENTO ───────────────────────────────────────────
  const ejecutarEliminacionMovimiento = async (mov: Movimiento) => {
    try {
      await runTransaction(db, async (transaction) => {
        const docRef = doc(db, 'wms_data', 'general');
        const docSnap = await transaction.get(docRef);
        
        let currentStock: Record<string, number> = {};
        let currentMovs: Movimiento[] = [];
        
        if (docSnap.exists()) {
          currentStock = docSnap.data().stock || {};
          currentMovs = docSnap.data().movimientos || [];
        }
        
        const actual = currentStock[mov.sku] || 0;
        let nuevoVal = actual;

        if (mov.tipo === 'entrada') {
          nuevoVal = Math.max(0, actual - mov.cantidad);
        } else {
          nuevoVal = actual + mov.cantidad;
        }

        const nuevoStockObj = { ...currentStock, [mov.sku]: nuevoVal };
        const nuevosMovs = currentMovs.filter(m => m.id !== mov.id);
        
        transaction.set(docRef, {
          stock: nuevoStockObj,
          movimientos: nuevosMovs,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      });

      registrarAccionAuditoria('Reversión', `Revertido ${mov.tipo.toUpperCase()} de ${mov.cantidad.toLocaleString()} un (SKU ${mov.sku})`, 'red');
      showNotice('info', 'Movimiento Revertido', `Se revirtió el registro de ${mov.tipo.toUpperCase()} (${mov.cantidad.toLocaleString()} un de ${mov.sku}) y se ajustó el stock.`);
    } catch (error: unknown) {
      console.error('Transaction failed:', error);
      handleFirestoreError(error, OperationType.UPDATE, 'wms_data/general');
      showNotice('error', 'Error al revertir movimiento', (error as Error).message || 'Sin conexión con Firestore');
    }
  };

  const handleEliminarMovimiento = (mov: Movimiento) => {
    setConfirmDialog({
      title: 'Confirmar Reversión de Movimiento',
      message: `¿Estás seguro de que deseas revertir este movimiento de ${mov.tipo.toUpperCase()} por ${mov.cantidad.toLocaleString()} unidades del SKU ${mov.sku}? El stock en bodega se recalculará automáticamente.`,
      confirmLabel: 'Sí, Revertir Movimiento',
      variant: 'danger',
      onConfirm: () => {
        setConfirmDialog(null);
        ejecutarEliminacionMovimiento(mov);
      }
    });
  };

  // ── FILTROS Y HISTÓRICO ─────────────────────────────────────────────────────
  const [filtroSku, setFiltroSku] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<'todos' | 'entrada' | 'salida'>('todos');
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroFechaDesde, setFiltroFechaDesde] = useState('');
  const [filtroFechaHasta, setFiltroFechaHasta] = useState('');
  const [filtroEficienciaSku, setFiltroEficienciaSku] = useState('');

  const movimientosFiltrados = useMemo(() => {
    return movimientos.filter(m => {
      if (filtroSku && m.sku !== filtroSku) return false;
      if (filtroTipo !== 'todos' && m.tipo !== filtroTipo) return false;
      if (filtroFechaDesde && m.fecha < filtroFechaDesde) return false;
      if (filtroFechaHasta && m.fecha > filtroFechaHasta) return false;
      if (filtroBusqueda) {
        const q = filtroBusqueda.toLowerCase();
        const coincideSku = m.sku.toLowerCase().includes(q);
        const coincideDest = m.destinoONota.toLowerCase().includes(q);
        const coincideDoc = (m.documento || '').toLowerCase().includes(q);
        if (!coincideSku && !coincideDest && !coincideDoc) return false;
      }
      return true;
    });
  }, [movimientos, filtroSku, filtroTipo, filtroFechaDesde, filtroFechaHasta, filtroBusqueda]);

  // ── CÁLCULOS KPI & REPORTES ──────────────────────────────────────────────────
  const totalStockUnidades = useMemo(() => {
    return Object.values(stock).reduce((acc, val) => acc + (val > 0 ? val : 0), 0);
  }, [stock]);

  const totalDespachosHoy = useMemo(() => {
    const today = hoy();
    return movimientos
      .filter(m => m.tipo === 'salida' && m.fecha === today)
      .reduce((acc, m) => acc + m.cantidad, 0);
  }, [movimientos]);

  const totalEntradasHoy = useMemo(() => {
    const today = hoy();
    return movimientos
      .filter(m => m.tipo === 'entrada' && m.fecha === today)
      .reduce((acc, m) => acc + m.cantidad, 0);
  }, [movimientos]);

  const skusCriticos = useMemo(() => {
    return listaSkus.filter(s => (stock[s] || 0) < 50);
  }, [stock, listaSkus]);

  // Datos para gráficos de recharts
  const datosStockChart = useMemo(() => {
    return Object.entries(stock)
      .filter(([, cant]) => cant > 0)
      .map(([sku, cant]) => ({
        sku,
        cantidad: cant,
        paquetes: Math.floor(cant / (UN_PQ[sku] || 50))
      }))
      .sort((a, b) => b.cantidad - a.cantidad)
      .slice(0, 10);
  }, [stock]);

  // Datos para gráfico tipo Pie: Distribución de stock total por SKU
  const datosStockPieChart = useMemo(() => {
    const items = Object.entries(stock)
      .filter(([, cant]) => cant > 0)
      .map(([sku, cant]) => ({
        name: sku,
        sku,
        value: cant,
        cantidad: cant
      }))
      .sort((a, b) => b.value - a.value);

    const total = items.reduce((acc, item) => acc + item.value, 0);
    if (total === 0) return [];

    if (items.length > 7) {
      const topSkus = items.slice(0, 6);
      const otrosCant = items.slice(6).reduce((acc, item) => acc + item.value, 0);
      return [
        ...topSkus.map((item, idx) => ({
          ...item,
          porcentaje: Number(((item.value / total) * 100).toFixed(1)),
          colorIndex: idx % COLORS_PIE.length
        })),
        {
          name: 'Otros SKUs',
          sku: 'Otros',
          value: otrosCant,
          cantidad: otrosCant,
          porcentaje: Number(((otrosCant / total) * 100).toFixed(1)),
          colorIndex: 6 % COLORS_PIE.length
        }
      ];
    }

    return items.map((item, idx) => ({
      ...item,
      porcentaje: Number(((item.value / total) * 100).toFixed(1)),
      colorIndex: idx % COLORS_PIE.length
    }));
  }, [stock]);

  const mesesDisponiblesEntregas = useMemo(() => {
    const setMeses = new Set<string>();
    if (mesActualKey) setMeses.add(mesActualKey);
    movimientos.forEach(m => {
      if (m.tipo === 'salida' && typeof m.fecha === 'string' && /^\d{4}-\d{2}/.test(m.fecha)) {
        setMeses.add(m.fecha.slice(0, 7));
      }
    });
    return Array.from(setMeses).sort((a, b) => b.localeCompare(a));
  }, [movimientos, mesActualKey]);

  const resumenEntregasPorSku = useMemo(() => {
    const salidasFiltradas = movimientos.filter(m => {
      if (m.tipo !== 'salida') return false;
      if (mesFiltroEntregas === 'TODOS') return true;
      return typeof m.fecha === 'string' && m.fecha.startsWith(mesFiltroEntregas);
    });

    const map: Record<string, number> = {};
    let totalUnidades = 0;

    salidasFiltradas.forEach(m => {
      const qty = Number(m.cantidad) || 0;
      map[m.sku] = (map[m.sku] || 0) + qty;
      totalUnidades += qty;
    });

    const ranked = Object.entries(map)
      .map(([sku, cant]) => ({
        sku,
        cantidad: cant,
        porcentaje: totalUnidades > 0 ? Number(((cant / totalUnidades) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.cantidad - a.cantidad);

    return {
      topSkus: ranked.slice(0, 8).map((item, idx) => ({ ...item, esLider: idx === 0 })),
      referenciaLider: ranked.length > 0 ? ranked[0] : null,
      totalUnidades,
      totalDespachos: salidasFiltradas.length,
      totalReferencias: ranked.length
    };
  }, [movimientos, mesFiltroEntregas]);

  const datosEntregasPorSku = resumenEntregasPorSku.topSkus;

  const datosTendenciaFechas = useMemo(() => {
    const map: Record<string, { fecha: string; entregas: number; entradas: number }> = {};
    const ultimos14Dias = Array.from({ length: 14 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (13 - i));
      return d.toISOString().split('T')[0];
    });

    ultimos14Dias.forEach(f => {
      map[f] = { fecha: f.slice(5), entregas: 0, entradas: 0 };
    });

    movimientos.forEach(m => {
      if (map[m.fecha]) {
        if (m.tipo === 'salida') map[m.fecha].entregas += m.cantidad;
        else map[m.fecha].entradas += m.cantidad;
      }
    });

    return Object.values(map);
  }, [movimientos]);

  // Bitácora consolidada: une eventos en vivo de Firestore ('auditoria') con el historial de movimientos ('wms_data/general')
  const bitacoraAuditoriaCompleta = useMemo(() => {
    const combined: AccionAuditoria[] = [...accionesAuditoria];
    const existingDetails = new Set(accionesAuditoria.map(a => `${a.fecha}-${a.detalle}`));

    movimientos.forEach(m => {
      const tipoAccion: AccionAuditoria['tipoAccion'] = m.tipo === 'entrada' ? 'Entrada Registrada' : 'Despacho Generado';
      const detalle = m.tipo === 'entrada'
        ? `SKU ${m.sku}: +${m.cantidad.toLocaleString()} un${m.lote ? ` - Lote #${m.lote}` : ''} (${m.destinoONota})`
        : `SKU ${m.sku}: -${m.cantidad.toLocaleString()} un para ${m.destinoONota}${m.documento ? ` (Doc: ${m.documento})` : ''}`;

      const key = `${m.fecha}-${detalle}`;
      if (!existingDetails.has(key)) {
        const uEmail = m.usuarioEmail || userSession?.usuario || ADMIN_EMAIL;
        const uNombre = m.usuarioNombre || (uEmail === ADMIN_EMAIL ? 'Administrador General' : uEmail.split('@')[0]);
        const initials = uNombre.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'OP';

        combined.push({
          id: `mov-audit-${m.id}`,
          usuarioEmail: uEmail,
          usuarioNombre: uNombre,
          usuarioAvatar: initials,
          tipoAccion,
          detalle,
          fecha: m.fecha,
          hora: m.hora,
          badgeColor: m.tipo === 'entrada' ? 'amber' : 'blue',
          createdAt: `${m.fecha}T${m.hora || '00:00'}`
        });
      }
    });

    return combined.sort((a, b) => (b.createdAt || `${b.fecha}T${b.hora}`).localeCompare(a.createdAt || `${a.fecha}T${a.hora}`));
  }, [accionesAuditoria, movimientos, userSession?.usuario]);

  // Quincenas disponibles en la bitácora de auditoría
  const quincenasDisponiblesAuditoria = useMemo(() => {
    const setQ = new Set<string>();
    if (quincenaActualKey) setQ.add(quincenaActualKey);
    bitacoraAuditoriaCompleta.forEach(act => {
      const qKey = getQuincenaKey(act.fecha);
      if (qKey) setQ.add(qKey);
    });
    return Array.from(setQ).sort((a, b) => b.localeCompare(a));
  }, [bitacoraAuditoriaCompleta, quincenaActualKey]);

  // Contador rápido de acciones pertenecientes a la quincena actual
  const totalAccionesQuincenaActual = useMemo(() => {
    const rangoActual = getQuincenaRangoFechas(quincenaActualKey);
    return bitacoraAuditoriaCompleta.filter(act => {
      if (!act.fecha) return false;
      if (rangoActual.inicio && rangoActual.fin) {
        return act.fecha >= rangoActual.inicio && act.fecha <= rangoActual.fin;
      }
      return getQuincenaKey(act.fecha) === quincenaActualKey;
    }).length;
  }, [bitacoraAuditoriaCompleta, quincenaActualKey]);

  // Bitácora filtrada y ordenada según el selector de período (por defecto: Quincena Actual)
  const bitacoraAuditoriaFiltrada = useMemo(() => {
    const targetQuincenaKey =
      filtroPeriodoAuditoria === 'quincena_actual'
        ? quincenaActualKey
        : filtroPeriodoAuditoria;

    const filtered =
      filtroPeriodoAuditoria === 'historial_completo'
        ? [...bitacoraAuditoriaCompleta]
        : bitacoraAuditoriaCompleta.filter(act => {
            if (!act.fecha) return false;
            const rango = getQuincenaRangoFechas(targetQuincenaKey);
            if (rango.inicio && rango.fin) {
              return act.fecha >= rango.inicio && act.fecha <= rango.fin;
            }
            return getQuincenaKey(act.fecha) === targetQuincenaKey;
          });

    return filtered.sort((a, b) => {
      const keyA = a.createdAt || `${a.fecha || ''}T${a.hora || '00:00'}`;
      const keyB = b.createdAt || `${b.fecha || ''}T${b.hora || '00:00'}`;
      return ordenAuditoria === 'desc'
        ? keyB.localeCompare(keyA)
        : keyA.localeCompare(keyB);
    });
  }, [bitacoraAuditoriaCompleta, filtroPeriodoAuditoria, ordenAuditoria, quincenaActualKey]);

  // ── CÁLCULOS PARA EFICIENCIA DE DESPACHO Y PERMANENCIA EN BODEGA ────────────
  const datosEficienciaDespacho = useMemo(() => {
    const entradasMap: Record<string, Movimiento[]> = {};
    const salidasMap: Record<string, Movimiento[]> = {};
    const todayStr = new Date().toISOString().split('T')[0];

    movimientos.forEach(m => {
      if (m.tipo === 'entrada') {
        if (!entradasMap[m.sku]) entradasMap[m.sku] = [];
        entradasMap[m.sku].push(m);
      } else if (m.tipo === 'salida') {
        if (!salidasMap[m.sku]) salidasMap[m.sku] = [];
        salidasMap[m.sku].push(m);
      }
    });

    const skusConActividad = Array.from(
      new Set([
        ...Object.keys(entradasMap),
        ...Object.keys(salidasMap),
        ...Object.entries(stock).filter(([, cant]) => cant > 0).map(([s]) => s)
      ])
    );

    const detallesLotes: Array<{
      id: number | string;
      sku: string;
      lote: string;
      descripcion?: string;
      fechaEntrada: string;
      fechaSalida: string;
      diasTranscurridos: number;
      horasTranscurridas: number;
      cantidadDespachada: number;
      estadoEficiencia: 'Excelente' | 'Aceptable' | 'Lento';
      tipoCiclo?: 'Despachado' | 'En Bodega';
    }> = [];

    const skuStatsMap: Record<string, {
      sku: string;
      totalDespachado: number;
      sumDias: number;
      conteoOperaciones: number;
      diasMaximo: number;
      diasMinimo: number;
    }> = {};

    const addSkuStat = (sku: string, cantidad: number, diasRaw: number) => {
      if (!skuStatsMap[sku]) {
        skuStatsMap[sku] = {
          sku,
          totalDespachado: 0,
          sumDias: 0,
          conteoOperaciones: 0,
          diasMaximo: diasRaw,
          diasMinimo: diasRaw
        };
      }
      skuStatsMap[sku].totalDespachado += cantidad;
      skuStatsMap[sku].sumDias += diasRaw;
      skuStatsMap[sku].conteoOperaciones += 1;
      skuStatsMap[sku].diasMaximo = Math.max(skuStatsMap[sku].diasMaximo, diasRaw);
      skuStatsMap[sku].diasMinimo = Math.min(skuStatsMap[sku].diasMinimo, diasRaw);
    };

    skusConActividad.forEach(sku => {
      const entradasSKU = [...(entradasMap[sku] || [])].sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());
      const salidasSKU = [...(salidasMap[sku] || [])].sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());
      const usedEntradaIds = new Set<number>();

      // 1. Procesar todos los despachos realizados (con o sin entrada previa registrada)
      salidasSKU.forEach(salida => {
        let matchingEntrada = salida.lote
          ? entradasSKU.find(e => e.lote && e.lote.toLowerCase() === salida.lote?.toLowerCase())
          : undefined;

        if (!matchingEntrada) {
          matchingEntrada = entradasSKU.filter(e => new Date(e.fecha).getTime() <= new Date(salida.fecha).getTime()).pop()
            || entradasSKU[0];
        }

        if (matchingEntrada) {
          usedEntradaIds.add(matchingEntrada.id);
        }

        const fechaEntStr = matchingEntrada ? matchingEntrada.fecha : salida.fecha;
        const dateEntrada = new Date(fechaEntStr);
        const dateSalida = new Date(salida.fecha);

        let diffMs = dateSalida.getTime() - dateEntrada.getTime();
        if (isNaN(diffMs) || diffMs < 0) diffMs = 0;

        const diasRaw = Math.max(0.3, Math.round((diffMs / (1000 * 3600 * 24)) * 10) / 10);
        const horasRaw = Math.round(diasRaw * 24);

        let estadoEficiencia: 'Excelente' | 'Aceptable' | 'Lento' = 'Excelente';
        if (diasRaw > 7) estadoEficiencia = 'Lento';
        else if (diasRaw > 3) estadoEficiencia = 'Aceptable';

        detallesLotes.push({
          id: `sal-${salida.id}-${matchingEntrada?.id || 'direct'}`,
          sku,
          lote: salida.lote || matchingEntrada?.lote || generarLoteQuincena(salida.fecha) || 'LOTE-STD',
          descripcion: salida.descripcion || matchingEntrada?.descripcion || salida.destinoONota,
          fechaEntrada: fechaEntStr,
          fechaSalida: salida.fecha,
          diasTranscurridos: diasRaw,
          horasTranscurridas: horasRaw,
          cantidadDespachada: salida.cantidad,
          estadoEficiencia,
          tipoCiclo: 'Despachado'
        });

        addSkuStat(sku, salida.cantidad, diasRaw);
      });

      // 2. Procesar lotes ingresados que permanecen activos en bodega sin despacho aún
      entradasSKU.forEach(entrada => {
        if (usedEntradaIds.has(entrada.id)) return;

        const dateEntrada = new Date(entrada.fecha);
        const dateHoy = new Date(todayStr);
        let diffMs = dateHoy.getTime() - dateEntrada.getTime();
        if (isNaN(diffMs) || diffMs < 0) diffMs = 0;

        const diasRaw = Math.max(0.5, Math.round((diffMs / (1000 * 3600 * 24)) * 10) / 10);
        const horasRaw = Math.round(diasRaw * 24);

        let estadoEficiencia: 'Excelente' | 'Aceptable' | 'Lento' = 'Excelente';
        if (diasRaw > 7) estadoEficiencia = 'Lento';
        else if (diasRaw > 3) estadoEficiencia = 'Aceptable';

        detallesLotes.push({
          id: `ent-${entrada.id}`,
          sku,
          lote: entrada.lote || generarLoteQuincena(entrada.fecha) || 'LOTE-ACTIVO',
          descripcion: entrada.descripcion || entrada.destinoONota || 'Stock en Bodega',
          fechaEntrada: entrada.fecha,
          fechaSalida: `${todayStr} (En Bodega)`,
          diasTranscurridos: diasRaw,
          horasTranscurridas: horasRaw,
          cantidadDespachada: entrada.cantidad,
          estadoEficiencia,
          tipoCiclo: 'En Bodega'
        });

        addSkuStat(sku, entrada.cantidad, diasRaw);
      });

      // 3. Si el SKU tiene stock disponible pero aún no tiene movimientos individuales en historial
      if (entradasSKU.length === 0 && salidasSKU.length === 0 && (stock[sku] || 0) > 0) {
        const cantStock = stock[sku];
        const diasRaw = 1.0;
        detallesLotes.push({
          id: `stk-${sku}`,
          sku,
          lote: generarLoteQuincena(todayStr) || 'LOTE-INICIAL',
          descripcion: 'Inventario disponible en bodega',
          fechaEntrada: todayStr,
          fechaSalida: `${todayStr} (En Bodega)`,
          diasTranscurridos: diasRaw,
          horasTranscurridas: 24,
          cantidadDespachada: cantStock,
          estadoEficiencia: 'Excelente',
          tipoCiclo: 'En Bodega'
        });
        addSkuStat(sku, cantStock, diasRaw);
      }
    });

    const chartData = Object.values(skuStatsMap).map(item => {
      const diasPromedio = Math.round((item.sumDias / item.conteoOperaciones) * 10) / 10;
      return {
        sku: item.sku,
        diasPromedio,
        horasPromedio: Math.round(diasPromedio * 24),
        diasMaximo: item.diasMaximo,
        metaDias: 3.0,
        totalDespachado: item.totalDespachado,
        conteo: item.conteoOperaciones
      };
    }).sort((a, b) => a.diasPromedio - b.diasPromedio);

    const totalDiasSum = chartData.reduce((acc, c) => acc + c.diasPromedio, 0);
    const promedioGlobalDias = chartData.length > 0 ? Math.round((totalDiasSum / chartData.length) * 10) / 10 : 0;
    const masRapido = chartData.length > 0 ? chartData[0] : null;
    const masLento = chartData.length > 0 ? chartData[chartData.length - 1] : null;
    const dentroDeMeta = chartData.filter(c => c.diasPromedio <= 3.0).length;
    const pctEficiencia = chartData.length > 0 ? Math.round((dentroDeMeta / chartData.length) * 100) : 0;

    return {
      chartData,
      detallesLotes,
      promedioGlobalDias,
      promedioGlobalHoras: Math.round(promedioGlobalDias * 24),
      masRapido,
      masLento,
      pctEficiencia,
      totalAnalizados: detallesLotes.length
    };
  }, [movimientos, stock]);

  // ── EXPORTACIÓN DE RESUMEN COMPLETO DEL PANEL DE CONTROL EN PDF ───────────────
  const descargarResumenPDF = () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth(); // 210
    const pageHeight = doc.internal.pageSize.getHeight(); // 297
    const margin = 14;
    const contentWidth = pageWidth - margin * 2; // 182

    // Palette de colores corporativos
    const primaryDark = [15, 23, 42];    // #0f172a
    const accentBlue = [37, 99, 235];    // #2563eb
    const accentEmerald = [5, 150, 105]; // #059669
    const accentAmber = [217, 119, 6];   // #d97706
    const accentPurple = [147, 51, 234]; // #9333ea
    const lightBg = [248, 250, 252];     // #f8fafc
    const textDark = [30, 41, 59];       // #1e293b
    const textMuted = [100, 116, 139];   // #64748b

    // ENCABEZADO CORPORATIVO DEL REPORTE
    doc.setFillColor(primaryDark[0], primaryDark[1], primaryDark[2]);
    doc.rect(0, 0, pageWidth, 28, 'F');

    // Línea decorativa inferior
    doc.setFillColor(accentBlue[0], accentBlue[1], accentBlue[2]);
    doc.rect(0, 28, pageWidth, 2, 'F');

    // Texto del encabezado
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('RESUMEN EJECUTIVO - PANEL DE CONTROL WMS', margin, 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(191, 219, 254);
    doc.text('Sistema de Control de Inventario, Bodega & Eficiencia de Despacho', margin, 18);
    doc.text(`Emisión: ${hoy()}  |  Hora: ${horaActual()}`, pageWidth - margin, 18, { align: 'right' });

    let y = 36;

    // BANNER INFO DE SESIÓN Y OPERADOR
    doc.setFillColor(lightBg[0], lightBg[1], lightBg[2]);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(textDark[0], textDark[1], textDark[2]);
    doc.text('Operador / Usuario:', margin + 4, y + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`${userSession?.nombre || 'Usuario'} (@${userSession?.usuario || 'admin'})`, margin + 36, y + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.text('Rol / Cargo:', margin + 105, y + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`${userSession?.rol || 'Administrador de Bodega'}`, margin + 124, y + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.text('Estado de Bodega:', margin + 4, y + 10.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(accentEmerald[0], accentEmerald[1], accentEmerald[2]);
    doc.text('● Operación Normal / Sincronizado', margin + 36, y + 10.5);

    y += 19;

    // 1. INDICADORES CLAVE DE DESEMPEÑO (KPIS)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(primaryDark[0], primaryDark[1], primaryDark[2]);
    doc.text('1. Indicadores Clave de Desempeño (KPIs)', margin, y);
    y += 4;

    const kpiWidth = (contentWidth - 9) / 4;
    const kpiHeight = 18;

    const kpiList = [
      {
        label: 'STOCK TOTAL',
        val: `${totalStockUnidades.toLocaleString()} un`,
        sub: 'Unidades empacadas',
        color: accentEmerald
      },
      {
        label: 'DESPACHOS HOY',
        val: `${totalDespachosHoy.toLocaleString()} un`,
        sub: 'Entregados hoy',
        color: accentBlue
      },
      {
        label: 'ENTRADAS HOY',
        val: `${totalEntradasHoy.toLocaleString()} un`,
        sub: 'Ingresados hoy',
        color: accentAmber
      },
      {
        label: 'SKUS TOTALES',
        val: `${listaSkus.length} SKUs`,
        sub: `${skusCriticos.length} bajo stock (<50)`,
        color: accentPurple
      }
    ];

    kpiList.forEach((kpi, idx) => {
      const kX = margin + idx * (kpiWidth + 3);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(kX, y, kpiWidth, kpiHeight, 2, 2, 'FD');

      doc.setFillColor(kpi.color[0], kpi.color[1], kpi.color[2]);
      doc.rect(kX, y, kpiWidth, 1.5, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      doc.text(kpi.label, kX + 3, y + 5);

      doc.setFontSize(10.5);
      doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
      doc.text(kpi.val, kX + 3, y + 11);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      doc.text(kpi.sub, kX + 3, y + 15);
    });

    y += kpiHeight + 5;

    // Alerta de stock crítico si existe
    if (skusCriticos.length > 0) {
      doc.setFillColor(254, 243, 199);
      doc.setDrawColor(251, 191, 36);
      doc.roundedRect(margin, y, contentWidth, 7.5, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(180, 83, 9);
      doc.text(`⚠️ ALERTA - SKUs CON BAJO STOCK (<50 un): ${skusCriticos.join(', ')}`, margin + 3, y + 5);
      y += 10.5;
    }

    // 2. MÉTRICAS DE ROTACIÓN Y EFICIENCIA
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(primaryDark[0], primaryDark[1], primaryDark[2]);
    doc.text('2. Métricas de Rotación y Eficiencia de Bodega', margin, y);
    y += 4;

    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentWidth, 13, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(textDark[0], textDark[1], textDark[2]);
    doc.text('Tiempo Promedio de Despacho:', margin + 4, y + 5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(accentAmber[0], accentAmber[1], accentAmber[2]);
    doc.text(`${datosEficienciaDespacho.promedioGlobalDias} días (${datosEficienciaDespacho.promedioGlobalHoras} hrs en bodega)`, margin + 48, y + 5);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(textDark[0], textDark[1], textDark[2]);
    doc.text('Cumplimiento Meta (≤3 días):', margin + 110, y + 5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(accentBlue[0], accentBlue[1], accentBlue[2]);
    doc.text(`${datosEficienciaDespacho.pctEficiencia}% de despachos`, margin + 150, y + 5);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(textDark[0], textDark[1], textDark[2]);
    doc.text('SKU con Mayor Agilidad:', margin + 4, y + 9.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(accentEmerald[0], accentEmerald[1], accentEmerald[2]);
    doc.text(`${datosEficienciaDespacho.masRapido?.sku || 'N/A'} (${datosEficienciaDespacho.masRapido?.diasPromedio || 0} días promedio)`, margin + 48, y + 9.5);

    y += 18;

    // 3. TABLA DE INVENTARIO ACTUAL
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(primaryDark[0], primaryDark[1], primaryDark[2]);
    doc.text('3. Estado del Inventario por SKU', margin, y);
    y += 2;

    const filasInventario = listaSkus.map(sku => {
      const cant = stock[sku] || 0;
      const unPq = UN_PQ[sku] || 50;
      const paq = Math.floor(cant / unPq);
      const resto = cant % unPq;
      const est = cant === 0 ? 'Agotado' : cant < 50 ? 'Bajo Stock' : 'Disponible';
      const paqStr = `${paq} paq${resto > 0 ? ` (+${resto} un)` : ''}`;
      return [sku, `${unPq} un/pq`, paqStr, `${cant.toLocaleString()} un`, est];
    });

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['SKU / Empaque', 'Empaque Base', 'Paquetes Completos', 'Stock Unidades', 'Estado']],
      body: filasInventario,
      theme: 'grid',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
        halign: 'left'
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [30, 41, 59]
      },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 40 },
        1: { halign: 'center', cellWidth: 32 },
        2: { halign: 'right', cellWidth: 42 },
        3: { halign: 'right', fontStyle: 'bold', textColor: [5, 150, 105], cellWidth: 38 },
        4: { halign: 'center', cellWidth: 30 }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 4) {
          if (data.cell.raw === 'Agotado') {
            data.cell.styles.textColor = [220, 38, 38];
            data.cell.styles.fontStyle = 'bold';
          } else if (data.cell.raw === 'Bajo Stock') {
            data.cell.styles.textColor = [217, 119, 6];
            data.cell.styles.fontStyle = 'bold';
          } else {
            data.cell.styles.textColor = [5, 150, 105];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    });

    y = (doc as any).lastAutoTable.finalY + 7;

    if (y > pageHeight - 45) {
      doc.addPage();
      y = 18;
    }

    // 4. HISTÓRICO DE MOVIMIENTOS
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(primaryDark[0], primaryDark[1], primaryDark[2]);
    doc.text('4. Histórico de Movimientos de los Últimos 14 Días', margin, y);
    y += 2;

    const filasTendencia = datosTendenciaFechas.slice(-14).map(d => {
      const balance = d.entradas - d.entregas;
      const balStr = balance > 0 ? `+${balance.toLocaleString()}` : `${balance.toLocaleString()}`;
      return [d.fecha, `${d.entradas.toLocaleString()} un`, `${d.entregas.toLocaleString()} un`, `${balStr} un`];
    });

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Fecha', 'Entradas Registradas', 'Despachos Entregados', 'Balance Neto Diario']],
      body: filasTendencia,
      theme: 'striped',
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [30, 41, 59]
      },
      columnStyles: {
        0: { fontStyle: 'bold', halign: 'center' },
        1: { halign: 'right', textColor: [217, 119, 6] },
        2: { halign: 'right', textColor: [37, 99, 235] },
        3: { halign: 'right', fontStyle: 'bold' }
      }
    });

    y = (doc as any).lastAutoTable.finalY + 7;

    if (y > pageHeight - 45) {
      doc.addPage();
      y = 18;
    }

    // 5. AUDITORÍA DE ACTIVIDAD DE LA SESIÓN
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(primaryDark[0], primaryDark[1], primaryDark[2]);
    doc.text('5. Auditoría de Operaciones Recientes en Sesión', margin, y);
    y += 2;

    const filasAuditoria = ultimasAccionesUsuario.map((act, idx) => [
      `#${idx + 1}`,
      `${act.fecha} (${act.hora})`,
      act.tipoAccion,
      act.detalle
    ]);

    if (filasAuditoria.length === 0) {
      filasAuditoria.push(['-', hoy(), 'Sin actividad', 'No se registran operaciones previas en la sesión actual']);
    }

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['N°', 'Fecha / Hora', 'Tipo de Acción', 'Detalle de la Operación']],
      body: filasAuditoria,
      theme: 'grid',
      headStyles: {
        fillColor: [51, 65, 85],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [30, 41, 59]
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 12 },
        1: { halign: 'center', cellWidth: 35 },
        2: { fontStyle: 'bold', cellWidth: 38 },
        3: { cellWidth: 97 }
      }
    });

    // PIE DE PÁGINA PARA TODAS LAS PÁGINAS DEL PDF
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);

      doc.setDrawColor(226, 232, 240);
      doc.line(margin, pageHeight - 10, pageWidth - margin, pageHeight - 10);

      doc.text('Sistema WMS de Control de Inventario y Bodega - Informe Oficial Confidencial', margin, pageHeight - 5);
      doc.text(`Página ${i} de ${totalPages}`, pageWidth - margin, pageHeight - 5, { align: 'right' });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
    doc.save(`Resumen_Ejecutivo_Inventario_${timestamp}.pdf`);

    registrarAccionAuditoria(
      'Reporte Exportado',
      `Descargado Resumen Ejecutivo PDF del Panel de Control`,
      'cyan'
    );
  };

  // ── EXPORTACIÓN ─────────────────────────────────────────────────────────────
  const exportarCSV = () => {
    let csv = "Reporte de Inventario y Movimientos - Trifoglio EC\n";
    csv += `Fecha de Generacion: ${new Date().toLocaleDateString()}\n\n`;

    csv += "RESUMEN DE STOCK ACTUAL\n";
    csv += "SKU,Stock Unidades,Paquetes,Unidades por Paquete\n";
    Object.entries(stock).forEach(([sku, cant]) => {
      const unPq = UN_PQ[sku] || 50;
      const paq = Math.floor(cant / unPq);
      csv += `${sku},${cant},${paq},${unPq}\n`;
    });

    csv += "\nHISTORIAL DE MOVIMIENTOS\n";
    csv += "Fecha,Hora,Tipo,SKU,Cantidad Unidades,Destino/Nota,Documento\n";
    movimientosFiltrados.forEach(m => {
      csv += `${m.fecha},${m.hora},${m.tipo.toUpperCase()},${m.sku},${m.cantidad},"${m.destinoONota}","${m.documento || ''}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `inventario_entregas_trifoglio_${hoy()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportarPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Trifoglio EC - Reporte de Inventario y Entregas", 14, 15);
    doc.setFontSize(10);
    doc.text(`Fecha de emisión: ${new Date().toLocaleDateString()} ${horaActual()}`, 14, 22);

    doc.setFontSize(12);
    doc.text("Resumen General de Stock", 14, 32);

    const stockBody = Object.entries(stock)
      .filter(([, cant]) => cant > 0)
      .map(([sku, cant]) => {
        const unPq = UN_PQ[sku] || 50;
        const pq = Math.floor(cant / unPq);
        const res = cant % unPq;
        return [sku, `${cant} un`, `${pq} paq (${res} un s)`];
      });

    autoTable(doc, {
      startY: 36,
      head: [['SKU / Empaque', 'Stock Total', 'Detalle Paquetes']],
      body: stockBody.length > 0 ? stockBody : [['Sin stock', '0', '-']],
    });

    const finalY = (doc as any).lastAutoTable?.finalY || 100;
    doc.setFontSize(12);
    doc.text("Movimientos / Entregas Recientes", 14, finalY + 12);

    const movsBody = movimientosFiltrados.slice(0, 40).map(m => [
      m.fecha,
      m.tipo.toUpperCase(),
      m.sku,
      `${m.cantidad} un`,
      m.destinoONota
    ]);

    autoTable(doc, {
      startY: finalY + 16,
      head: [['Fecha', 'Tipo', 'SKU', 'Cantidad', 'Destino / Nota']],
      body: movsBody.length > 0 ? movsBody : [['-', '-', '-', '-', '-']],
    });

    registrarAccionAuditoria('Reporte Exportado', `Reporte General de Inventario PDF`, 'cyan');

    doc.save(`reporte_inventario_trifoglio_${hoy()}.pdf`);
  };

  // ── EXPORTACIÓN DE REPORTE DE EFICIENCIA DE DESPACHO EN PDF ───────────────
  const exportarReporteEficienciaPDF = () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const todayStr = new Date().toLocaleDateString('es-EC', { year: 'numeric', month: 'long', day: 'numeric' });
    const timeStr = horaActual();

    // ── BANNER CABECERA Y TÍTULO DE REPORTE ──
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(0, 0, pageWidth, 28, 'F');

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    doc.text("TRIFOGLIO EC — REPORTE DE EFICIENCIA DE DESPACHO", 14, 11);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225); // slate-300
    doc.text("Análisis de Permanencia en Bodega, Indicadores KPI y Tiempos por Lote", 14, 17);

    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text(`Fecha de Emisión: ${todayStr} a las ${timeStr} | Operador: ${userSession?.nombre || 'Usuario Registrado'} (${userSession?.rol || 'Sistema'})`, 14, 23);

    let currentY = 35;

    // ── SECCIÓN 1: INDICADORES KPI DE EFICIENCIA ──
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text("1. Resumen Ejecutivo de Indicadores Logísticos (KPIs)", 14, currentY);
    currentY += 4;

    const cardW = (pageWidth - 28 - 9) / 4; // ~42mm por tarjeta
    const cardH = 20;

    const kpiData = [
      {
        title: "PROMEDIO GLOBAL",
        val: `${datosEficienciaDespacho.promedioGlobalDias} Días`,
        sub: `~${datosEficienciaDespacho.promedioGlobalHoras} hrs en bodega`,
        color: [217, 119, 6]
      },
      {
        title: "DESPACHO MÁS RÁPIDO",
        val: datosEficienciaDespacho.masRapido ? `${datosEficienciaDespacho.masRapido.sku}` : 'N/A',
        sub: datosEficienciaDespacho.masRapido ? `🚀 ${datosEficienciaDespacho.masRapido.diasPromedio} días` : 'Sin datos',
        color: [16, 185, 129]
      },
      {
        title: "MAYOR PERMANENCIA",
        val: datosEficienciaDespacho.masLento ? `${datosEficienciaDespacho.masLento.sku}` : 'N/A',
        sub: datosEficienciaDespacho.masLento ? `⏳ ${datosEficienciaDespacho.masLento.diasPromedio} días` : 'Sin datos',
        color: [239, 68, 68]
      },
      {
        title: "CUMPLIMIENTO META",
        val: `${datosEficienciaDespacho.pctEficiencia}%`,
        sub: `${datosEficienciaDespacho.totalAnalizados} operaciones`,
        color: [59, 130, 246]
      }
    ];

    kpiData.forEach((k, idx) => {
      const x = 14 + idx * (cardW + 3);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.rect(x, currentY, cardW, cardH, 'FD');

      doc.setFillColor(k.color[0], k.color[1], k.color[2]);
      doc.rect(x, currentY, cardW, 1.5, 'F');

      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(k.title, x + 2.5, currentY + 5.5);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(k.val, x + 2.5, currentY + 11.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(71, 85, 105);
      doc.text(k.sub, x + 2.5, currentY + 16.5);
    });

    currentY += cardH + 8;

    // ── SECCIÓN 2: GRÁFICO / TABLA COMPARATIVA POR SKU ──
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text("2. Comparativo de Tiempos Promedio por SKU vs. Meta Estándar (3.0 Días) y Máximo", 14, currentY);
    currentY += 4;

    const chartTableBody = datosEficienciaDespacho.chartData.map(item => {
      let evalText = '🚀 Alta Eficiencia (<=3d)';
      if (item.diasPromedio > 7) evalText = '⏳ Permanencia Lenta (>7d)';
      else if (item.diasPromedio > 3) evalText = '⚖️ Rotación Moderada';

      return [
        item.sku,
        `${item.diasPromedio} días (~${item.horasPromedio}h)`,
        `3.0 días`,
        `${item.diasMaximo} días`,
        `${item.totalDespachado.toLocaleString()} un`,
        evalText
      ];
    });

    autoTable(doc, {
      startY: currentY,
      head: [['SKU / Empaque', 'Tiempo Promedio Real', 'Meta Recomendada', 'Permanencia Máxima', 'Total Despachado', 'Evaluación Rotación']],
      body: chartTableBody.length > 0 ? chartTableBody : [['Sin datos', '-', '-', '-', '-', '-']],
      theme: 'grid',
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontSize: 7.5,
        fontStyle: 'bold',
        halign: 'left'
      },
      bodyStyles: {
        fontSize: 7,
        textColor: [30, 41, 59]
      },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 32 },
        1: { halign: 'center', cellWidth: 34 },
        2: { halign: 'center', cellWidth: 28 },
        3: { halign: 'center', cellWidth: 28 },
        4: { halign: 'right', cellWidth: 28 },
        5: { halign: 'center', cellWidth: 32 }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5) {
          const val = String(data.cell.raw);
          if (val.includes('Alta Eficiencia')) {
            data.cell.styles.textColor = [16, 185, 129];
            data.cell.styles.fontStyle = 'bold';
          } else if (val.includes('Permanencia Lenta')) {
            data.cell.styles.textColor = [225, 29, 72];
            data.cell.styles.fontStyle = 'bold';
          } else if (val.includes('Rotación Moderada')) {
            data.cell.styles.textColor = [217, 119, 6];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    });

    currentY = (doc as any).lastAutoTable?.finalY + 8 || currentY + 45;

    if (currentY > 220) {
      doc.addPage();
      currentY = 20;
    }

    // ── SECCIÓN 3: TABLA DETALLADA DE TIEMPOS POR LOTE ──
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text("3. Detalle de Tiempos por Lote y Operación de Despacho (Entrada -> Salida)", 14, currentY);
    currentY += 4;

    const lotesFiltrados = datosEficienciaDespacho.detallesLotes.filter(d => {
      if (!filtroEficienciaSku) return true;
      const q = filtroEficienciaSku.toLowerCase();
      return (
        d.sku.toLowerCase().includes(q) ||
        d.lote.toLowerCase().includes(q) ||
        (d.descripcion && d.descripcion.toLowerCase().includes(q))
      );
    });

    const lotesTableBody = lotesFiltrados.map(d => [
      d.sku,
      `#${d.lote}`,
      d.fechaEntrada,
      d.fechaSalida,
      `${d.diasTranscurridos}d (~${d.horasTranscurridas}h)`,
      `${d.cantidadDespachada.toLocaleString()} un`,
      d.estadoEficiencia === 'Excelente' ? '🚀 Excelente (<=3d)' : d.estadoEficiencia === 'Aceptable' ? '⚖️ Moderada' : '⏳ Lenta (>7d)'
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [['SKU / Empaque', 'Número Lote', 'Fecha Entrada', 'Fecha Despacho', 'Tiempo Transcurrido', 'Cantidad Despachada', 'Evaluación Rotación']],
      body: lotesTableBody.length > 0 ? lotesTableBody : [['Sin registros', '-', '-', '-', '-', '-', '-']],
      theme: 'striped',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: 7.5,
        fontStyle: 'bold'
      },
      bodyStyles: {
        fontSize: 7,
        textColor: [30, 41, 59]
      },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 30 },
        1: { fontStyle: 'bold', textColor: [217, 119, 6], cellWidth: 26 },
        2: { cellWidth: 24 },
        3: { cellWidth: 24 },
        4: { halign: 'right', fontStyle: 'bold', cellWidth: 28 },
        5: { halign: 'right', fontStyle: 'bold', textColor: [37, 99, 235], cellWidth: 24 },
        6: { halign: 'center', cellWidth: 26 }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 6) {
          const val = String(data.cell.raw);
          if (val.includes('Excelente')) {
            data.cell.styles.textColor = [16, 185, 129];
            data.cell.styles.fontStyle = 'bold';
          } else if (val.includes('Lenta')) {
            data.cell.styles.textColor = [225, 29, 72];
            data.cell.styles.fontStyle = 'bold';
          } else if (val.includes('Moderada')) {
            data.cell.styles.textColor = [217, 119, 6];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    });

    // Pie de página
    const totalPages = (doc.internal as any).getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Trifoglio EC — Reporte Oficial de Eficiencia Logística | Página ${i} de ${totalPages}`,
        14,
        doc.internal.pageSize.getHeight() - 8
      );
    }

    registrarAccionAuditoria('Reporte Exportado', `Reporte de Eficiencia de Despacho PDF`, 'cyan');

    doc.save(`reporte_eficiencia_despacho_trifoglio_${hoy()}.pdf`);
  };

  // ── PANTALLA DE CARGA INICIAL Y LOGIN / REGISTRO SI NO HAY SESIÓN ACTIVA ──
  if (!isMounted || isAuthChecking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 font-sans flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
          <p className="text-xs text-slate-400 font-medium">Verificando sesión segura en Trifoglio Stock...</p>
        </div>
      </div>
    );
  }

  if (!userSession) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 font-sans flex items-center justify-center p-4 relative overflow-hidden selection:bg-blue-500 selection:text-white">
        {/* Luces de ambiente decorativas en fondo */}
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="w-full max-w-md bg-slate-900/90 border border-slate-800/80 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl relative z-10 space-y-5"
        >
          {/* Logo & Encabezado */}
          <div className="text-center space-y-1.5">
            <div className="inline-flex p-2 bg-slate-950 rounded-2xl border border-slate-800 shadow-xl shadow-emerald-900/20 mb-1">
              <TrifoglioLogo className="w-12 h-12" size={48} />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-100 tracking-tight flex items-center justify-center gap-2">
              Trifoglio Stock
            </h1>
            <p className="text-xs text-slate-400 max-w-xs mx-auto">
              Sistema de gestión, control e inventario en tiempo real para Trifoglio EC
            </p>
          </div>

          {/* Pestañas / Tabs: Iniciar Sesión vs Registrarse */}
          <div className="flex bg-slate-950/80 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setLoginError('');
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${
                authMode === 'login'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setLoginError('');
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${
                authMode === 'register'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Registrarse
            </button>
          </div>

          {/* MENSAJE DE ERROR GLOBAL */}
          {loginError && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-xs flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{loginError}</span>
            </motion.div>
          )}

          {/* ════════════════ MODE 1: INICIAR SESIÓN ════════════════ */}
          {authMode === 'login' && (
            <div className="space-y-4">
              {/* BOTÓN ESTÁNDAR REGISTRO / INICIO RÁPIDO CON GOOGLE */}
              <button
                type="button"
                onClick={() => {
                  if (customGoogleEmail.trim()) {
                    handleGoogleAuth(customGoogleEmail, undefined, false);
                  } else {
                    handleGoogleAuth(undefined, undefined, false);
                  }
                }}
                disabled={isLoggingIn}
                className="w-full bg-white hover:bg-slate-100 text-slate-900 font-bold py-2.5 px-4 rounded-xl shadow-md border border-slate-200 transition flex items-center justify-center gap-2.5 text-xs active:scale-[0.99] disabled:opacity-75"
              >
                <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Continuar con Google</span>
              </button>

              {/* DIVIDER */}
              <div className="relative flex items-center justify-center py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-800" />
                </div>
                <span className="relative bg-slate-900 px-3 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  o ingresa con tu correo
                </span>
              </div>

              {/* Formulario Estándar Login */}
              <form onSubmit={handleLogin} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Correo Electrónico
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      value={loginUsuario}
                      onChange={(e) => {
                        setLoginUsuario(e.target.value);
                        setLoginError('');
                      }}
                      placeholder="ej: operador@trifoglio.ec"
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2.5 text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition placeholder:text-slate-600"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Contraseña
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        setLoginError('');
                      }}
                      placeholder="••••••••"
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-9 py-2.5 text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition placeholder:text-slate-600"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300"
                      title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-blue-600/25 transition flex items-center justify-center gap-2 text-xs mt-2 active:scale-[0.99] disabled:opacity-75"
                >
                  {isLoggingIn ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Ingresando...
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4" />
                      Iniciar Sesión
                    </span>
                  )}
                </button>
              </form>

            </div>
          )}

          {/* ════════════════ MODE 2: REGISTRARSE / CREAR CUENTA ════════════════ */}
          {authMode === 'register' && (
            <div className="space-y-4">
              {/* BOTÓN ESTÁNDAR REGISTRO RÁPIDO GOOGLE */}
              <button
                type="button"
                onClick={() => {
                  if (customGoogleEmail.trim()) {
                    handleGoogleAuth(customGoogleEmail, undefined, true);
                  } else {
                    handleGoogleAuth(undefined, undefined, true);
                  }
                }}
                disabled={isLoggingIn}
                className="w-full bg-white hover:bg-slate-100 text-slate-900 font-bold py-2.5 px-4 rounded-xl shadow-md border border-slate-200 transition flex items-center justify-center gap-2.5 text-xs active:scale-[0.99] disabled:opacity-75"
              >
                <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Registrarse con Google</span>
              </button>

              {/* DIVIDER */}
              <div className="relative flex items-center justify-center py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-800" />
                </div>
                <span className="relative bg-slate-900 px-3 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  o regístrate con tu correo
                </span>
              </div>

              {/* REGISTRO POR CORREO Y CONTRASEÑA EN FIREBASE AUTH */}
              <form onSubmit={handleEmailRegisterSubmit} className="space-y-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Nombre Completo
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      value={regNombreEmail}
                      onChange={(e) => setRegNombreEmail(e.target.value)}
                      placeholder="ej: Valeria Paredes"
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition placeholder:text-slate-600"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Correo Electrónico
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      value={regEmailInput}
                      onChange={(e) => setRegEmailInput(e.target.value)}
                      placeholder="ej: vparedes@trifoglio.ec"
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition placeholder:text-slate-600"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Contraseña (mín. 6 caracteres)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type="password"
                      minLength={6}
                      value={regPasswordInput}
                      onChange={(e) => setRegPasswordInput(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition placeholder:text-slate-600"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Rol / Cargo Operativo
                  </label>
                  <select
                    value={regRolEmail}
                    onChange={(e) => setRegRolEmail(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-slate-100 text-xs focus:outline-none focus:border-blue-500"
                  >
                    <option value="Operador de Bodega">Operador de Bodega</option>
                    <option value="Supervisor de Operaciones">Supervisor de Operaciones</option>
                    <option value="Coordinador de Despachos">Coordinador de Despachos</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-blue-600/25 transition flex items-center justify-center gap-2 text-xs mt-1 active:scale-[0.99]"
                >
                  {isLoggingIn ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Creando Cuenta...
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <UserPlus className="w-4 h-4" />
                      Crear Cuenta Nueva
                    </span>
                  )}
                </button>
              </form>
            </div>
          )}

          <div className="pt-2 border-t border-slate-800 text-center">
            <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Acceso verificado con Firebase Auth • Planta Trifoglio EC
            </p>
          </div>
        </motion.div>

        {/* ════════════════ MODAL ESTÁNDAR DE GOOGLE SIGN-IN ════════════════ */}
        {showGoogleModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-slate-900 border border-slate-800 w-full max-w-sm rounded-2xl p-6 shadow-2xl space-y-5 text-left relative"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span className="text-sm font-bold text-slate-100">Iniciar sesión con Google</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGoogleModal(false)}
                  className="text-slate-400 hover:text-white text-xs font-bold px-2 py-1 bg-slate-800 rounded-lg"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-slate-300">
                Ingresa tu correo de Google para acceder directamente a tu cuenta en <strong className="text-white">Trifoglio EC</strong>:
              </p>

              {/* Formulario de ingreso de correo Google */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (customGoogleEmail.trim()) {
                    handleGoogleAuth(customGoogleEmail, undefined, authMode === 'register');
                  }
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Correo Electrónico de Google
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      value={customGoogleEmail}
                      onChange={(e) => setCustomGoogleEmail(e.target.value)}
                      placeholder="tu.correo@gmail.com"
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2.5 text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition placeholder:text-slate-600"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn || !customGoogleEmail.trim()}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-blue-600/25 transition flex items-center justify-center gap-2 text-xs active:scale-[0.99] disabled:opacity-50"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>Continuar con esta cuenta</span>
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans selection:bg-blue-500 selection:text-white">
      {/* HEADER PRINCIPAL */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-1 bg-slate-900 rounded-xl border border-slate-800 shadow-md flex items-center justify-center">
              <TrifoglioLogo className="w-9 h-9" size={36} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-100 tracking-tight flex flex-wrap items-center gap-2">
                Trifoglio Stock
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium flex items-center gap-1">
                  <span>☘️</span> Control de Stock & Producción
                </span>
              </h1>
              <p className="text-xs text-slate-400">Sistema de gestión, control e inventario en tiempo real para bodega y operaciones</p>
            </div>
          </div>

          {/* Quick Metrics Header & User Profile */}
          <div className="flex items-center gap-3 sm:gap-4 overflow-x-auto pb-1 md:pb-0">
            <div className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 flex items-center gap-3 min-w-max">
              <Box className="w-4 h-4 text-emerald-400" />
              <div>
                <p className="text-[10px] uppercase font-semibold text-slate-400">Stock Total</p>
                <p className="text-sm font-bold text-slate-100">{totalStockUnidades.toLocaleString()} un</p>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 flex items-center gap-3 min-w-max">
              <Truck className="w-4 h-4 text-blue-400" />
              <div>
                <p className="text-[10px] uppercase font-semibold text-slate-400">Entregas Hoy</p>
                <p className="text-sm font-bold text-blue-400">{totalDespachosHoy.toLocaleString()} un</p>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 flex items-center gap-3 min-w-max">
              <ArrowDownRight className="w-4 h-4 text-amber-400" />
              <div>
                <p className="text-[10px] uppercase font-semibold text-slate-400">Entradas Hoy</p>
                <p className="text-sm font-bold text-amber-400">{totalEntradasHoy.toLocaleString()} un</p>
              </div>
            </div>

            {/* Perfil de Usuario Sesión & Cerrar Sesión */}
            {userSession && (
              <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-slate-800 min-w-max">
                <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5">
                  <div className="w-7 h-7 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center border border-blue-400/30 shadow-sm flex-shrink-0">
                    {userSession.avatar}
                  </div>
                  <div className="hidden sm:block text-left pr-1">
                    <p className="text-xs font-bold text-slate-100 leading-tight">{userSession.nombre}</p>
                    <p className="text-[10px] text-blue-400 font-medium leading-tight">{userSession.rol}</p>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg border border-transparent hover:border-red-500/20 transition flex items-center gap-1.5 text-xs font-medium"
                  title="Cerrar Sesión"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden md:inline">Salir</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* NAVEGACIÓN SECUNDARIA (TABS) */}
      <nav className="bg-slate-950 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-1 sm:space-x-4 overflow-x-auto py-2">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm transition-all whitespace-nowrap ${
                activeTab === 'dashboard'
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <BarChart2 className="w-4 h-4" />
              <span>Monitoreo & Dashboard</span>
            </button>

            <button
              onClick={() => setActiveTab('entradas')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm transition-all whitespace-nowrap ${
                activeTab === 'entradas'
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              <span>Cargar Inventario</span>
            </button>

            <button
              onClick={() => setActiveTab('salidas')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm transition-all whitespace-nowrap ${
                activeTab === 'salidas'
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>Registrar Entrega</span>
            </button>

            <button
              onClick={() => setActiveTab('historial')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm transition-all whitespace-nowrap ${
                activeTab === 'historial'
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <ListFilter className="w-4 h-4" />
              <span>Histórico & Reportes</span>
            </button>

            {isAdminUser && (
              <button
                onClick={() => setActiveTab('auditoria')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm transition-all whitespace-nowrap ${
                  activeTab === 'auditoria'
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
                <span>Auditoría</span>
              </button>
            )}

            <button
              onClick={() => abrirGeneradorSticker(listaSkus[0] || '40002249')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-bold text-xs bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition-all whitespace-nowrap sm:ml-auto shadow-sm"
              title="Generar e imprimir sticker/etiqueta QR con SKU y Lote"
            >
              <Tag className="w-4 h-4 text-emerald-400" />
              <span>Imprimir Sticker QR 🏷️</span>
            </button>
          </div>
        </div>
      </nav>

      {/* CONTENIDO PRINCIPAL */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* ════════════════════════════════════════════════════════════════════
            TAB 1: MONITOREO Y DASHBOARD
           ════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* CAJA ÚNICA VISIBLE POR DEFECTO: PANEL DE CONTROL & RESUMEN EJECUTIVO */}
            <div className="bg-slate-800/85 border border-slate-700/80 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="p-3 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20 shadow-inner">
                    <BarChart2 className="w-6 h-6 text-blue-400" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-100 flex items-center gap-2">
                      Panel de Control & Resumen Ejecutivo
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Selecciona qué módulos o gráficos deseas visualizar en pantalla. Cada sección se desplegará con una animación suave y distintiva.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAllDashboardBoxes(true)}
                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                    title="Mostrar todas las secciones del Dashboard"
                  >
                    <ChevronDown className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Mostrar Todo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllDashboardBoxes(false)}
                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                    title="Ocultar todas las secciones y dejar solo este panel"
                  >
                    <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
                    <span>Ocultar Todo</span>
                  </button>
                  <button
                    type="button"
                    onClick={descargarResumenPDF}
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/25 border border-blue-400/30 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer min-w-max"
                    title="Exportar métricas KPI y toda la información a un resumen PDF imprimible"
                  >
                    <Download className="w-4 h-4" />
                    <FileText className="w-4 h-4 text-blue-200" />
                    <span>Descargar Resumen PDF</span>
                  </button>
                </div>
              </div>

              {/* BARRA DE SELECTORES INTERACTIVOS DE SECCIONES */}
              <div className="pt-4 border-t border-slate-700/60 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Selecciona qué deseas ver:
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {Object.values(dashboardBoxes).filter(Boolean).length + (isAdminUser && isAuditExpanded ? 1 : 0)} secciones activas
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleDashboardBox('kpis')}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      dashboardBoxes.kpis
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-md shadow-emerald-500/10 scale-[1.01]'
                        : 'bg-slate-900/70 text-slate-400 border-slate-700/80 hover:text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Box className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="truncate">KPIs & Alertas</span>
                    </span>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${dashboardBoxes.kpis ? 'bg-emerald-400' : 'bg-slate-700'}`} />
                  </button>

                  {isAdminUser && (
                    <button
                      type="button"
                      onClick={() => setIsAuditExpanded(prev => !prev)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                        isAuditExpanded
                          ? 'bg-blue-500/20 text-blue-300 border-blue-500/40 shadow-md shadow-blue-500/10 scale-[1.01]'
                          : 'bg-slate-900/70 text-slate-400 border-slate-700/80 hover:text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                        <span className="truncate">Auditoría en Vivo</span>
                      </span>
                      <span className={`w-2 h-2 rounded-full shrink-0 ${isAuditExpanded ? 'bg-blue-400' : 'bg-slate-700'}`} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleDashboardBox('inventarioSku')}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      dashboardBoxes.inventarioSku
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-md shadow-emerald-500/10 scale-[1.01]'
                        : 'bg-slate-900/70 text-slate-400 border-slate-700/80 hover:text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="truncate">Tabla Inventario SKU</span>
                    </span>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${dashboardBoxes.inventarioSku ? 'bg-emerald-400' : 'bg-slate-700'}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleDashboardBox('topStockChart')}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      dashboardBoxes.topStockChart
                        ? 'bg-blue-500/20 text-blue-300 border-blue-500/40 shadow-md shadow-blue-500/10 scale-[1.01]'
                        : 'bg-slate-900/70 text-slate-400 border-slate-700/80 hover:text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <TrendingUp className="w-4 h-4 text-blue-400 shrink-0" />
                      <span className="truncate">Top Stock</span>
                    </span>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${dashboardBoxes.topStockChart ? 'bg-blue-400' : 'bg-slate-700'}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleDashboardBox('pieStockChart')}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      dashboardBoxes.pieStockChart
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-md shadow-emerald-500/10 scale-[1.01]'
                        : 'bg-slate-900/70 text-slate-400 border-slate-700/80 hover:text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <PieChartIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="truncate">Distribución %</span>
                    </span>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${dashboardBoxes.pieStockChart ? 'bg-emerald-400' : 'bg-slate-700'}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleDashboardBox('entregasSkuChart')}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      dashboardBoxes.entregasSkuChart
                        ? 'bg-blue-500/20 text-blue-300 border-blue-500/40 shadow-md shadow-blue-500/10 scale-[1.01]'
                        : 'bg-slate-900/70 text-slate-400 border-slate-700/80 hover:text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Truck className="w-4 h-4 text-blue-400 shrink-0" />
                      <span className="truncate">Mayores Entregas</span>
                    </span>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${dashboardBoxes.entregasSkuChart ? 'bg-blue-400' : 'bg-slate-700'}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleDashboardBox('eficiencia')}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      dashboardBoxes.eficiencia
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-md shadow-amber-500/10 scale-[1.01]'
                        : 'bg-slate-900/70 text-slate-400 border-slate-700/80 hover:text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                      <span className="truncate">Rotación Bodega</span>
                    </span>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${dashboardBoxes.eficiencia ? 'bg-amber-400' : 'bg-slate-700'}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleDashboardBox('tendencia')}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      dashboardBoxes.tendencia
                        ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 shadow-md shadow-purple-500/10 scale-[1.01]'
                        : 'bg-slate-900/70 text-slate-400 border-slate-700/80 hover:text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Calendar className="w-4 h-4 text-purple-400 shrink-0" />
                      <span className="truncate">Tendencia 14 Días</span>
                    </span>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${dashboardBoxes.tendencia ? 'bg-purple-400' : 'bg-slate-700'}`} />
                  </button>
                </div>
              </div>
            </div>

            {/* OPCIÓN 1: KPIs & ALERTAS — Animación: Zoom Elástico & Elevación Superior */}
            <AnimatePresence mode="sync">
              {dashboardBoxes.kpis && (
                <motion.div
                  key="box-kpis-anim"
                  initial={{ opacity: 0, scale: 0.86, y: -28 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.88, y: -20 }}
                  transition={{ type: 'spring', stiffness: 250, damping: 22 }}
                  className="bg-slate-800/70 border border-slate-700/70 rounded-2xl shadow-lg overflow-hidden"
                >
                  <div className="p-4 sm:p-5 flex items-center justify-between gap-3 bg-slate-800/90 border-b border-slate-700/60">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20 flex items-center justify-center">
                        <Box className="w-5 h-5 text-emerald-400" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-sm sm:text-base font-bold text-slate-100">
                            Indicadores Clave (KPIs) & Alertas de Stock
                          </h2>
                          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold">
                            {totalStockUnidades.toLocaleString()} un en bodega
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Resumen de existencias totales, despachos de hoy, ingresos del día y alertas de reposición
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleDashboardBox('kpis')}
                      className="px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <span>Ocultar</span>
                      <ChevronUp className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-4 sm:p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <motion.div
                        key={`kpi-card-stock-${totalStockUnidades}`}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.05 }}
                        className="bg-slate-900/70 border border-slate-700/60 rounded-xl p-5 relative overflow-hidden"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-xs font-semibold uppercase text-slate-400">Total Stock Disponible</p>
                            <h3 className="text-3xl font-extrabold text-slate-100 mt-2">
                              {totalStockUnidades.toLocaleString()}
                            </h3>
                            <p className="text-xs text-slate-400 mt-1">unidades empacadas en bodega</p>
                          </div>
                          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-lg border border-emerald-500/20">
                            <Box className="w-6 h-6" />
                          </div>
                        </div>
                      </motion.div>

                      <motion.div
                        key={`kpi-card-despachos-${totalDespachosHoy}`}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.1 }}
                        className="bg-slate-900/70 border border-slate-700/60 rounded-xl p-5 relative overflow-hidden"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-xs font-semibold uppercase text-slate-400">Despachos del Día</p>
                            <h3 className="text-3xl font-extrabold text-blue-400 mt-2">
                              {totalDespachosHoy.toLocaleString()}
                            </h3>
                            <p className="text-xs text-slate-400 mt-1">unidades entregadas hoy</p>
                          </div>
                          <div className="p-3 bg-blue-500/10 text-blue-400 rounded-lg border border-blue-500/20">
                            <Truck className="w-6 h-6" />
                          </div>
                        </div>
                      </motion.div>

                      <motion.div
                        key={`kpi-card-entradas-${totalEntradasHoy}`}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.15 }}
                        className="bg-slate-900/70 border border-slate-700/60 rounded-xl p-5 relative overflow-hidden"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-xs font-semibold uppercase text-slate-400">Entradas del Día</p>
                            <h3 className="text-3xl font-extrabold text-amber-400 mt-2">
                              {totalEntradasHoy.toLocaleString()}
                            </h3>
                            <p className="text-xs text-slate-400 mt-1">unidades ingresadas hoy</p>
                          </div>
                          <div className="p-3 bg-amber-500/10 text-amber-400 rounded-lg border border-amber-500/20">
                            <ArrowDownRight className="w-6 h-6" />
                          </div>
                        </div>
                      </motion.div>

                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.2 }}
                        className="bg-slate-900/70 border border-slate-700/60 rounded-xl p-5 relative overflow-hidden"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-xs font-semibold uppercase text-slate-400">SKUs Registrados</p>
                            <h3 className="text-3xl font-extrabold text-purple-400 mt-2">{listaSkus.length}</h3>
                            <p className="text-xs text-slate-400 mt-1">{skusCriticos.length} SKUs con bajo stock (&lt;50 un)</p>
                          </div>
                          <div className="p-3 bg-purple-500/10 text-purple-400 rounded-lg border border-purple-500/20">
                            <Layers className="w-6 h-6" />
                          </div>
                        </div>
                      </motion.div>
                    </div>

                    {skusCriticos.length > 0 && (
                      <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3 text-amber-200">
                        <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                        <div className="flex-1 text-sm">
                          <span className="font-semibold text-amber-300">Alerta de Stock Bajo:</span> Los siguientes SKUs tienen menos de 50 unidades disponibles:{" "}
                          <span className="font-mono text-xs font-bold text-amber-100">{skusCriticos.join(', ')}</span>.
                        </div>
                        <button
                          onClick={() => setActiveTab('entradas')}
                          className="text-xs bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-3 py-1.5 rounded-lg transition cursor-pointer"
                        >
                          ➕ Reponer Stock
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* OPCIÓN 2: AUDITORÍA GLOBAL EN TIEMPO REAL — Animación: Deslizamiento Lateral Izquierdo con Desenfoque */}
            <AnimatePresence mode="sync">
              {isAdminUser && isAuditExpanded && (
                <motion.div
                  key="box-auditoria-anim"
                  initial={{ opacity: 0, x: -75, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, x: -55, filter: 'blur(6px)' }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="bg-slate-800/70 border border-slate-700/70 rounded-2xl shadow-lg overflow-hidden"
                >
                  <div className="p-4 sm:p-5 flex items-center justify-between gap-3 bg-slate-800/90 border-b border-slate-700/60">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20 flex items-center justify-center">
                        <ShieldCheck className="w-5 h-5 text-blue-400" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-sm sm:text-base font-bold text-slate-100">
                            Auditoría Global — Actividad en Tiempo Real
                          </h2>
                          <span className="inline-flex items-center gap-1.5 text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            En vivo ({bitacoraAuditoriaCompleta.length} registros)
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Centralización global de logins, movimientos y actividades de todos los operadores conectados
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsAuditExpanded(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <span>Ocultar</span>
                      <ChevronUp className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-4 sm:p-5">
                    {bitacoraAuditoriaCompleta.length === 0 ? (
                      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-8 text-center">
                        <Clock className="w-8 h-8 text-slate-600 mx-auto mb-2 animate-pulse" />
                        <p className="text-xs font-semibold text-slate-300">No hay actividad registrada aún en la plataforma</p>
                        <p className="text-[11px] text-slate-500 mt-1 max-w-md mx-auto">
                          Las operaciones de inventario, escaneos QR, inicios de sesión y reportes de todos los usuarios se transmiten instantáneamente en tiempo real.
                        </p>
                      </div>
                    ) : (
                      <div className="max-h-[400px] overflow-y-auto pr-1 space-y-2.5 custom-scrollbar">
                        {bitacoraAuditoriaCompleta.map((act, idx) => {
                          let badgeBg = 'bg-blue-500/10 text-blue-400 border-blue-500/20';
                          let icon = <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />;

                          if (act.badgeColor === 'amber') {
                            badgeBg = 'bg-amber-500/10 text-amber-400 border-amber-500/20';
                            icon = <ArrowDownRight className="w-3.5 h-3.5 text-amber-400" />;
                          } else if (act.badgeColor === 'emerald') {
                            badgeBg = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
                            icon = <QrCode className="w-3.5 h-3.5 text-emerald-400" />;
                          } else if (act.badgeColor === 'purple') {
                            badgeBg = 'bg-purple-500/10 text-purple-400 border-purple-500/20';
                            icon = <Printer className="w-3.5 h-3.5 text-purple-400" />;
                          } else if (act.badgeColor === 'cyan') {
                            badgeBg = 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20';
                            icon = <FileText className="w-3.5 h-3.5 text-cyan-400" />;
                          } else if (act.badgeColor === 'red') {
                            badgeBg = 'bg-red-500/10 text-red-400 border-red-500/20';
                            icon = <RotateCcw className="w-3.5 h-3.5 text-red-400" />;
                          } else {
                            icon = <Truck className="w-3.5 h-3.5 text-blue-400" />;
                          }

                          const avatarTxt = act.usuarioAvatar || act.usuarioNombre?.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'US';

                          return (
                            <motion.div
                              key={act.id || idx}
                              initial={{ opacity: 0, x: -12 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ duration: 0.25, delay: Math.min(idx * 0.025, 0.25) }}
                              className="bg-slate-900/80 border border-slate-700/60 hover:border-slate-600 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition shadow-sm"
                            >
                              <div className="flex items-center gap-3 min-w-[210px]">
                                <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 text-blue-400 text-xs font-bold flex items-center justify-center shrink-0 shadow-inner">
                                  {avatarTxt}
                                </div>
                                <div className="truncate">
                                  <p className="text-xs font-semibold text-slate-200 truncate">
                                    {act.usuarioNombre || 'Usuario'}
                                  </p>
                                  <p className="text-[10px] text-slate-400 font-mono truncate">
                                    {act.usuarioEmail}
                                  </p>
                                </div>
                              </div>

                              <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-2">
                                <span className={`inline-flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full font-bold border shrink-0 w-fit ${badgeBg}`}>
                                  {icon}
                                  {act.tipoAccion}
                                </span>
                                <p className="text-xs text-slate-300 font-medium truncate sm:whitespace-normal sm:line-clamp-1">
                                  {act.detalle}
                                </p>
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-3 text-[11px] text-slate-400 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/80">
                                <span className="inline-flex items-center gap-1 font-mono text-slate-300 font-medium">
                                  <Clock className="w-3 h-3 text-slate-500" />
                                  {act.hora}
                                </span>
                                <span className="text-slate-500 text-[10px] font-mono hidden lg:inline">{act.fecha}</span>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* OPCIÓN 3: TABLA DE INVENTARIO DISPONIBLE POR SKU — Animación: Despliegue Vertical de Cortina */}
            <AnimatePresence mode="sync">
              {dashboardBoxes.inventarioSku && (
                <motion.div
                  key="box-inventario-sku-anim"
                  initial={{ opacity: 0, y: 45, scaleY: 0.82 }}
                  animate={{ opacity: 1, y: 0, scaleY: 1 }}
                  exit={{ opacity: 0, y: 30, scaleY: 0.86 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 23 }}
                  style={{ transformOrigin: 'top center' }}
                  className="bg-slate-800/70 border border-slate-700/70 rounded-2xl shadow-lg overflow-hidden"
                >
                  <div className="p-4 sm:p-5 flex items-center justify-between gap-3 bg-slate-800/90 border-b border-slate-700/60">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20 flex items-center justify-center">
                        <Box className="w-5 h-5 text-emerald-400" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-sm sm:text-base font-bold text-slate-100">
                            Inventario Actual por SKU
                          </h2>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-900 text-slate-300 border border-slate-700">
                            {listaSkus.length} SKUs
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          Haz clic en cualquier SKU para desplegar sus últimos 3 movimientos registrados
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab('entradas')}
                        className="text-xs bg-blue-600 hover:bg-blue-500 text-white font-medium px-3 py-1.5 rounded-lg flex items-center gap-1 transition cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Cargar Stock</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleDashboardBox('inventarioSku')}
                        className="px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <span>Ocultar</span>
                        <ChevronUp className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs uppercase bg-slate-900/60 text-slate-400 border-b border-slate-700">
                        <tr>
                          <th className="py-3 px-3">SKU / Empaque</th>
                          <th className="py-3 px-3 text-center">Unidades/Paquete</th>
                          <th className="py-3 px-3 text-right">Paquetes Completo</th>
                          <th className="py-3 px-3 text-right">Total Unidades</th>
                          <th className="py-3 px-3 text-center">Estado</th>
                          <th className="py-3 px-3 text-center">Etiqueta QR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/50 text-slate-200">
                        {listaSkus.map(sku => {
                          const cant = stock[sku] || 0;
                          const unPq = UN_PQ[sku] || 50;
                          const paq = Math.floor(cant / unPq);
                          const resto = cant % unPq;
                          const isExpanded = !!expandedSkus[sku];
                          const ultimosMovs = movimientos.filter(m => m.sku === sku).slice(0, 3);

                          return (
                            <React.Fragment key={sku}>
                              <tr
                                onClick={() => toggleExpandSku(sku)}
                                className={`hover:bg-slate-700/40 cursor-pointer transition select-none ${
                                  isExpanded ? 'bg-slate-800/80' : ''
                                }`}
                              >
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-100 flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleExpandSku(sku);
                                    }}
                                    className="p-1 rounded text-slate-400 hover:text-blue-400 hover:bg-slate-700/60 transition"
                                    title={isExpanded ? "Ocultar mini-historial" : "Ver últimos movimientos"}
                                  >
                                    {isExpanded ? <ChevronUp className="w-4 h-4 text-blue-400" /> : <ChevronDown className="w-4 h-4" />}
                                  </button>
                                  <span className="hover:text-blue-400 transition">{sku}</span>
                                </td>
                                <td className="py-2.5 px-3 text-center text-slate-400 text-xs">{unPq} un/pq</td>
                                <td className="py-2.5 px-3 text-right font-medium text-slate-300">
                                  {paq} paq {resto > 0 && <span className="text-xs text-slate-400">(+{resto} un)</span>}
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold text-emerald-400 text-base">
                                  {cant.toLocaleString()}
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  {cant === 0 ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
                                      Agotado
                                    </span>
                                  ) : cant < 50 ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                      Bajo
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                      Disponible
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    type="button"
                                    onClick={() => abrirGeneradorSticker(sku, undefined, cant > 0 ? cant : unPq, paq > 0 ? paq : 1)}
                                    className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition text-xs inline-flex items-center gap-1 font-semibold"
                                    title="Generar e imprimir Sticker QR para este SKU"
                                  >
                                    <QrCode className="w-3.5 h-3.5" />
                                    <span>Sticker</span>
                                  </button>
                                </td>
                              </tr>

                              {isExpanded && (
                                <tr className="bg-slate-950/80">
                                  <td colSpan={6} className="p-3 sm:p-4 border-b border-slate-700/80">
                                    <div className="bg-slate-900/90 border border-slate-700/70 rounded-xl p-3.5 space-y-3 shadow-inner">
                                      <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                          <History className="w-4 h-4 text-blue-400" />
                                          <span className="text-xs font-bold text-slate-200">
                                            Últimos 3 Movimientos para <span className="font-mono text-blue-400">{sku}</span>
                                          </span>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setFiltroSku(sku);
                                            setActiveTab('historial');
                                          }}
                                          className="text-[11px] text-blue-400 hover:text-blue-300 hover:underline font-medium flex items-center gap-1"
                                        >
                                          Ver todos en Histórico ↗
                                        </button>
                                      </div>

                                      {ultimosMovs.length === 0 ? (
                                        <p className="text-xs text-slate-500 py-2 text-center italic">
                                          No se han registrado movimientos aún para este SKU.
                                        </p>
                                      ) : (
                                        <div className="space-y-2">
                                          {ultimosMovs.map(m => (
                                            <div
                                              key={m.id}
                                              className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:border-slate-700 transition"
                                            >
                                              <div className="flex items-center gap-2.5">
                                                {m.tipo === 'entrada' ? (
                                                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                                    <ArrowDownRight className="w-3 h-3" />
                                                    Entrada
                                                  </span>
                                                ) : (
                                                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                                    <Truck className="w-3 h-3" />
                                                    Entrega
                                                  </span>
                                                )}
                                                <span className="text-slate-400">{m.fecha} ({m.hora})</span>
                                                <span className="text-slate-200 font-medium truncate max-w-[200px]">
                                                  {m.destinoONota}
                                                </span>
                                              </div>

                                              <div className="flex items-center justify-between sm:justify-end gap-3 font-medium">
                                                {m.documento && (
                                                  <span className="text-[11px] text-slate-500 font-mono">
                                                    Doc: {m.documento}
                                                  </span>
                                                )}
                                                <span className={`font-bold text-xs ${m.tipo === 'entrada' ? 'text-amber-400' : 'text-blue-400'}`}>
                                                  {m.tipo === 'entrada' ? '+' : '-'}{m.cantidad.toLocaleString()} un
                                                </span>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* GRÁFICOS ANALÍTICOS (OPCIÓN 4, 5 Y 6 CON ANIMACIONES INDIVIDUALES DIFERENTES) */}
            {(dashboardBoxes.topStockChart || dashboardBoxes.pieStockChart || dashboardBoxes.entregasSkuChart) && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
                {/* OPCIÓN 4: TOP STOCK POR SKU — Animación: Entrada Lateral Derecha con Rebote */}
                <AnimatePresence mode="sync">
                  {dashboardBoxes.topStockChart && (
                    <motion.div
                      key="box-top-stock-anim"
                      initial={{ opacity: 0, x: 75, scale: 0.92 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: 60, scale: 0.92 }}
                      transition={{ type: 'spring', stiffness: 230, damping: 20 }}
                      className="bg-slate-800/70 border border-slate-700/70 rounded-2xl shadow-lg overflow-hidden"
                    >
                      <div className="p-4 flex items-center justify-between gap-2 bg-slate-800/90 border-b border-slate-700/60">
                        <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-blue-400" />
                          Top Stock por SKU (Unidades)
                        </h3>
                        <button
                          type="button"
                          onClick={() => toggleDashboardBox('topStockChart')}
                          className="px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                        >
                          <span>Ocultar</span>
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-4">
                        {datosStockChart.length > 0 ? (
                          <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={datosStockChart} layout="vertical" margin={{ left: -10, right: 10 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                                <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                                <YAxis dataKey="sku" type="category" tick={{ fill: '#94a3b8', fontSize: 10 }} width={70} />
                                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f1f5f9', borderRadius: '8px' }} />
                                <Bar dataKey="cantidad" fill="#10b981" radius={[0, 4, 4, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500 text-center py-10">Sin stock registrado</p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* OPCIÓN 5: DISTRIBUCIÓN DEL STOCK POR SKU — Animación: Giro Radial & Expansión Circular */}
                <AnimatePresence mode="sync">
                  {dashboardBoxes.pieStockChart && (
                    <motion.div
                      key="box-pie-stock-anim"
                      initial={{ opacity: 0, scale: 0.72, rotate: -7 }}
                      animate={{ opacity: 1, scale: 1, rotate: 0 }}
                      exit={{ opacity: 0, scale: 0.75, rotate: 7 }}
                      transition={{ type: 'spring', stiffness: 220, damping: 19 }}
                      className="bg-slate-800/70 border border-slate-700/70 rounded-2xl shadow-lg overflow-hidden"
                    >
                      <div className="p-4 flex items-center justify-between gap-2 bg-slate-800/90 border-b border-slate-700/60">
                        <div className="flex items-center gap-2 flex-wrap">
                          <PieChartIcon className="w-4 h-4 text-emerald-400" />
                          <h3 className="text-sm font-bold text-slate-100">
                            Distribución del Stock por SKU
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleDashboardBox('pieStockChart')}
                          className="px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                        >
                          <span>Ocultar</span>
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-4">
                        {datosStockPieChart.length > 0 ? (
                          <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                                <Pie
                                  data={datosStockPieChart}
                                  cx="50%"
                                  cy="45%"
                                  innerRadius={45}
                                  outerRadius={70}
                                  paddingAngle={3}
                                  dataKey="value"
                                  nameKey="name"
                                >
                                  {datosStockPieChart.map((entry, index) => (
                                    <Cell
                                      key={`cell-${entry.sku}-${index}`}
                                      fill={COLORS_PIE[index % COLORS_PIE.length]}
                                      stroke="#1e293b"
                                      strokeWidth={2}
                                    />
                                  ))}
                                </Pie>
                                <Tooltip
                                  content={({ active, payload }) => {
                                    if (!active || !payload || payload.length === 0) return null;
                                    const item = payload[0]?.payload as {
                                      name?: string;
                                      sku?: string;
                                      value?: number;
                                      porcentaje?: number;
                                      colorIndex?: number;
                                    } | undefined;
                                    if (!item) return null;
                                    const styleIdx = typeof item.colorIndex === 'number' ? item.colorIndex : 0;
                                    const sliceTheme = PIE_TOOLTIP_STYLES[styleIdx % PIE_TOOLTIP_STYLES.length];
                                    const titulo = item.sku === 'Otros' ? (item.name || 'Otros SKUs') : `SKU ${item.name || item.sku || ''}`;
                                    return (
                                      <div
                                        className={`rounded-lg border px-3 py-2 shadow-xl bg-slate-950/95 text-xs ${sliceTheme.border}`}
                                      >
                                        <p className="font-semibold text-slate-200 mb-1">
                                          {titulo}
                                        </p>
                                        <p className={`font-mono font-bold tabular-nums text-sm ${sliceTheme.text}`}>
                                          Stock: {Number(item.value || 0).toLocaleString()} un ({item.porcentaje ?? 0}%)
                                        </p>
                                      </div>
                                    );
                                  }}
                                />
                                <Legend
                                  verticalAlign="bottom"
                                  height={40}
                                  formatter={(value: string, entry: any) => (
                                    <span className="text-[11px] text-slate-300 font-medium">
                                      {value} {entry?.payload?.porcentaje ? `(${entry.payload.porcentaje}%)` : ''}
                                    </span>
                                  )}
                                />
                              </PieChart>
                            </ResponsiveContainer>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500 text-center py-10">Sin stock registrado</p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* OPCIÓN 6: MAYORES ENTREGAS POR SKU — Animación: Impulso Ascendente Dinámico */}
                <AnimatePresence mode="sync">
                  {dashboardBoxes.entregasSkuChart && (
                    <motion.div
                      key="box-entregas-sku-anim"
                      initial={{ opacity: 0, y: 65, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 45, scale: 0.92 }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      className="bg-slate-800/70 border border-slate-700/70 rounded-2xl shadow-lg overflow-hidden"
                    >
                      <div className="p-4 flex items-center justify-between gap-2 bg-slate-800/90 border-b border-slate-700/60">
                        <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2 min-w-0">
                          <Truck className="w-4 h-4 text-blue-400 flex-shrink-0" />
                          <span className="truncate">Mayores Entregas por SKU</span>
                        </h3>
                        <button
                          type="button"
                          onClick={() => toggleDashboardBox('entregasSkuChart')}
                          className="px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap transition cursor-pointer flex-shrink-0"
                        >
                          <span>Ocultar</span>
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Barra de selección de período mensual / total histórico */}
                      <div className="px-4 py-2.5 bg-slate-900/40 border-b border-slate-700/50 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                          <select
                            aria-label="Filtrar mayores entregas por mes"
                            value={mesFiltroEntregas}
                            onChange={(e) => setMesFiltroEntregas(e.target.value)}
                            className="w-full min-w-0 bg-slate-900 border border-slate-700 text-slate-200 text-xs font-medium rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500 transition cursor-pointer"
                          >
                            <option value={mesActualKey}>
                              Mes Actual — {formatMesLabel(mesActualKey)}
                            </option>
                            <option value="TODOS">Total Histórico (Todos los meses)</option>
                            {mesesDisponiblesEntregas
                              .filter(mes => mes !== mesActualKey)
                              .map(mes => (
                                <option key={mes} value={mes}>
                                  {formatMesLabel(mes)}
                                </option>
                              ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMesFiltroEntregas(mesFiltroEntregas === 'TODOS' ? mesActualKey : 'TODOS')}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700 hover:border-blue-500/60 text-slate-300 hover:text-blue-300 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer flex-shrink-0"
                        >
                          {mesFiltroEntregas === 'TODOS' ? 'Mes actual' : 'Histórico'}
                        </button>
                      </div>

                      <div className="p-4">
                        {datosEntregasPorSku.length > 0 ? (
                          <>
                            {/* Franja ejecutiva: Referencia líder y total del período */}
                            {resumenEntregasPorSku.referenciaLider && (
                              <div className="grid grid-cols-2 gap-3 pb-3 mb-3 border-b border-slate-700/50">
                                <div className="min-w-0">
                                  <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                                    Referencia líder
                                  </p>
                                  <p className="text-sm font-bold text-slate-100 font-mono tabular-nums truncate mt-0.5">
                                    {resumenEntregasPorSku.referenciaLider.sku}
                                  </p>
                                  <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                                    {resumenEntregasPorSku.referenciaLider.cantidad.toLocaleString()} un · {resumenEntregasPorSku.referenciaLider.porcentaje}%
                                  </p>
                                </div>
                                <div className="min-w-0 border-l border-slate-700/50 pl-3">
                                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                    {mesFiltroEntregas === 'TODOS' ? 'Total histórico' : 'Total del mes'}
                                  </p>
                                  <p className="text-sm font-bold text-blue-300 font-mono tabular-nums mt-0.5">
                                    {resumenEntregasPorSku.totalUnidades.toLocaleString()} un
                                  </p>
                                  <p className="text-[11px] text-slate-400 tabular-nums truncate">
                                    {resumenEntregasPorSku.totalDespachos} {resumenEntregasPorSku.totalDespachos === 1 ? 'despacho' : 'despachos'} · {resumenEntregasPorSku.totalReferencias} SKU
                                  </p>
                                </div>
                              </div>
                            )}

                            <div className="h-56 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={datosEntregasPorSku} margin={{ top: 6, right: 6, left: -10, bottom: 15 }}>
                                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                                  <XAxis dataKey="sku" tick={{ fill: '#94a3b8', fontSize: 9 }} angle={-30} textAnchor="end" />
                                  <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                                  <Tooltip
                                    cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                                    content={({ active, payload, label }) => {
                                      if (!active || !payload || payload.length === 0) return null;
                                      const item = payload[0]?.payload as { sku: string; cantidad: number; porcentaje: number; esLider?: boolean } | undefined;
                                      if (!item) return null;
                                      const isLeaderBar = Boolean(item.esLider);
                                      return (
                                        <div
                                          className={`rounded-lg border px-3 py-2 shadow-xl bg-slate-950/95 text-xs ${
                                            isLeaderBar ? 'border-emerald-500/60' : 'border-blue-500/60'
                                          }`}
                                        >
                                          <p className="font-semibold text-slate-200 mb-1">
                                            SKU {label} · {formatMesLabel(mesFiltroEntregas)}
                                          </p>
                                          <p
                                            className={`font-mono font-bold tabular-nums text-sm ${
                                              isLeaderBar ? 'text-emerald-400' : 'text-blue-400'
                                            }`}
                                          >
                                            Entregado: {Number(item.cantidad || 0).toLocaleString()} un ({item.porcentaje ?? 0}%)
                                          </p>
                                        </div>
                                      );
                                    }}
                                  />
                                  <Bar dataKey="cantidad" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                                    {datosEntregasPorSku.map((entry, idx) => (
                                      <Cell
                                        key={`entrega-bar-${entry.sku}`}
                                        fill={idx === 0 ? '#10b981' : '#3b82f6'}
                                      />
                                    ))}
                                  </Bar>
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          </>
                        ) : (
                          <div className="py-10 text-center space-y-3">
                            <p className="text-xs text-slate-400">
                              {mesFiltroEntregas === 'TODOS'
                                ? 'Sin despachos registrados en el historial'
                                : `Sin entregas registradas en ${formatMesLabel(mesFiltroEntregas)}`}
                            </p>
                            {mesFiltroEntregas !== 'TODOS' && (
                              <button
                                type="button"
                                onClick={() => setMesFiltroEntregas('TODOS')}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 hover:bg-blue-600/30 text-xs font-semibold transition cursor-pointer"
                              >
                                <History className="w-3.5 h-3.5" />
                                <span>Ver Total Histórico</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* OPCIÓN 7: RESUMEN DE EFICIENCIA DE DESPACHO — Animación: Apertura Panorámica Horizontal */}
            <AnimatePresence mode="sync">
              {dashboardBoxes.eficiencia && (
                <motion.div
                  key="box-eficiencia-anim"
                  initial={{ opacity: 0, scaleX: 0.78, y: 18, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, scaleX: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scaleX: 0.82, y: 12, filter: 'blur(4px)' }}
                  transition={{ duration: 0.42, ease: [0.25, 1, 0.5, 1] }}
                  className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border border-amber-500/30 rounded-2xl shadow-xl overflow-hidden"
                >
                  <div className="p-4 sm:p-5 flex items-center justify-between gap-3 border-b border-amber-500/20">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-amber-500/15 border border-amber-500/30 text-amber-400 rounded-xl flex-shrink-0">
                        <Clock className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm sm:text-base font-bold text-slate-100">
                            Análisis de Rotación de Bodega (Ciclo Entrada → Salida)
                          </h3>
                          <span className="text-[11px] font-mono font-bold text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                            Promedio: {datosEficienciaDespacho.promedioGlobalDias} días
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Velocidad de despacho por SKU y cumplimiento del estándar operativo ≤ 3 días
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleDashboardBox('eficiencia')}
                      className="px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <span>Ocultar</span>
                      <ChevronUp className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-5 flex flex-col md:flex-row items-center justify-between gap-6">
                    <div>
                      <h4 className="text-base font-extrabold text-slate-100">
                        Tiempo Promedio de Despacho: <span className="text-amber-400 font-mono text-lg">{datosEficienciaDespacho.promedioGlobalDias} días</span>
                        <span className="text-slate-400 text-xs font-normal ml-2">({datosEficienciaDespacho.promedioGlobalHoras} hrs en bodega)</span>
                      </h4>
                      <p className="text-xs text-slate-400 mt-1">
                        El SKU más ágil se despacha en <strong className="text-emerald-400 font-mono">{datosEficienciaDespacho.masRapido?.diasPromedio ?? 0} días</strong> ({datosEficienciaDespacho.masRapido?.sku ?? 'N/A'}). Cumplimiento de meta ≤3 días: <strong className="text-blue-400 font-mono">{datosEficienciaDespacho.pctEficiencia}%</strong>.
                      </p>
                    </div>

                    {isAdminUser && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('auditoria')}
                        className="w-full md:w-auto bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs transition flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 whitespace-nowrap cursor-pointer"
                      >
                        <Zap className="w-4 h-4 fill-slate-950" />
                        <span>Ver Análisis de Eficiencia Completo</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* OPCIÓN 8: TENDENCIA DE MOVIMIENTOS — Animación: Cascada Diagonal Suave */}
            <AnimatePresence mode="sync">
              {dashboardBoxes.tendencia && (
                <motion.div
                  key="box-tendencia-anim"
                  initial={{ opacity: 0, x: -45, y: 45, scale: 0.94, rotate: -1.5 }}
                  animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, x: 40, y: 30, scale: 0.94, rotate: 1.5 }}
                  transition={{ type: 'spring', stiffness: 210, damping: 22 }}
                  className="bg-slate-800/70 border border-slate-700/70 rounded-2xl shadow-lg overflow-hidden"
                >
                  <div className="p-4 sm:p-5 flex items-center justify-between gap-3 bg-slate-800/90 border-b border-slate-700/60">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-purple-500/10 text-purple-400 rounded-xl border border-purple-500/20 flex items-center justify-center">
                        <Calendar className="w-5 h-5 text-purple-400" />
                      </div>
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-slate-100">
                          Histórico de Entradas vs Entregas (Últimos 14 días)
                        </h3>
                        <p className="text-xs text-slate-400">
                          Comparativa diaria de unidades ingresadas a bodega frente a unidades despachadas
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleDashboardBox('tendencia')}
                      className="px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <span>Ocultar</span>
                      <ChevronUp className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-5">
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={datosTendenciaFechas}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                          <XAxis dataKey="fecha" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                          <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                          <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f1f5f9', borderRadius: '8px' }} />
                          <Line type="monotone" dataKey="entradas" name="Entradas Stock" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
                          <Line type="monotone" dataKey="entregas" name="Entregas/Despachos" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            TAB 2: CARGAR / AGREGAR INVENTARIO (ENTRADAS)
           ════════════════════════════════════════════════════════════════════ */}
        
        {activeTab === 'inventario' && (
          <div className="space-y-8">
            <div className="flex items-center gap-3 p-4 bg-blue-500/10 rounded-2xl border border-blue-500/20">
              <Box className="w-6 h-6 text-blue-400" />
              <h2 className="text-xl font-bold text-slate-100">Inventario Central</h2>
            </div>
            {/* You would move the inventory table here, for now keeping it simple as requested by integration */}
            <p className="text-slate-400 px-2">Navegando al módulo unificado de inventario. El panel se encuentra integrado en el Dashboard Principal o próximamente aquí.</p>
          </div>
        )}

        {activeTab === 'auditoria' && (
          isAdminUser ? (
            <div className="space-y-6">
              {/* CABECERA DE AUDITORÍA Y ANÁLISIS DE EFICIENCIA CON FILTRO AUTOMÁTICO DE QUINCENA */}
              <div className="p-5 bg-slate-800/80 rounded-2xl border border-indigo-500/30 shadow-xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="p-3 bg-indigo-500/15 text-indigo-400 rounded-xl border border-indigo-500/30">
                      <ShieldCheck className="w-6 h-6 text-indigo-400" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg font-extrabold text-slate-100">Auditoría Global & Análisis de Eficiencia de Despacho</h2>
                        <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-semibold">
                          Admin: {userSession?.usuario}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Al ingresar se cargan y ordenan automáticamente las acciones de la <strong className="text-emerald-400">Quincena Actual ({getQuincenaLabel(quincenaActualKey)})</strong>. Puedes cambiar al historial completo en cualquier momento.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={exportarReporteEficienciaPDF}
                      className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs transition flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 whitespace-nowrap cursor-pointer"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Exportar Reporte Eficiencia PDF</span>
                    </button>
                  </div>
                </div>

                {/* BARRA DE FILTRO DE PERÍODO (QUINCENA ACTUAL PREDETERMINADA VS HISTORIAL COMPLETO) */}
                <div className="pt-3 border-t border-slate-700/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mr-1">
                      <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                      Período de Auditoría:
                    </span>

                    <button
                      type="button"
                      onClick={() => setFiltroPeriodoAuditoria('quincena_actual')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                        filtroPeriodoAuditoria === 'quincena_actual'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm'
                          : 'bg-slate-900/70 text-slate-400 border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      <span>Quincena Actual ({quincenaActualKey})</span>
                      <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-slate-950/70 text-emerald-400 font-mono">
                        {totalAccionesQuincenaActual}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFiltroPeriodoAuditoria('historial_completo')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                        filtroPeriodoAuditoria === 'historial_completo'
                          ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40 shadow-sm'
                          : 'bg-slate-900/70 text-slate-400 border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      <span>Ver Historial Completo</span>
                      <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-slate-950/70 text-indigo-300 font-mono">
                        {bitacoraAuditoriaCompleta.length}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                        Selector de Período:
                      </label>
                      <select
                        value={filtroPeriodoAuditoria}
                        onChange={(e) => setFiltroPeriodoAuditoria(e.target.value)}
                        className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        <option value="quincena_actual">
                          Quincena Actual — {getQuincenaLabel(quincenaActualKey)} ({totalAccionesQuincenaActual} acciones)
                        </option>
                        <option value="historial_completo">
                          Historial Completo ({bitacoraAuditoriaCompleta.length} acciones)
                        </option>
                        {quincenasDisponiblesAuditoria
                          .filter(q => q !== quincenaActualKey)
                          .map(q => (
                            <option key={q} value={q}>
                              {getQuincenaLabel(q)} ({q})
                            </option>
                          ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => setOrdenAuditoria(prev => (prev === 'desc' ? 'asc' : 'desc'))}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                      title="Cambiar el orden cronológico de las acciones de auditoría"
                    >
                      <Clock className="w-3.5 h-3.5 text-indigo-400" />
                      <span>{ordenAuditoria === 'desc' ? 'Orden: Más recientes ↓' : 'Orden: Más antiguos ↑'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* KPIS DE EFICIENCIA LOGÍSTICA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
                  <p className="text-[11px] uppercase font-bold text-slate-400">Promedio Global Rotación</p>
                  <p className="text-2xl font-extrabold text-amber-400 mt-1 font-mono">
                    {datosEficienciaDespacho.promedioGlobalDias} días
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">~{datosEficienciaDespacho.promedioGlobalHoras} horas en bodega</p>
                </div>

                <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
                  <p className="text-[11px] uppercase font-bold text-slate-400">SKU Más Ágil</p>
                  <p className="text-2xl font-extrabold text-emerald-400 mt-1 font-mono">
                    {datosEficienciaDespacho.masRapido ? datosEficienciaDespacho.masRapido.sku : 'N/A'}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {datosEficienciaDespacho.masRapido ? `${datosEficienciaDespacho.masRapido.diasPromedio} días promedio` : 'Registra entradas o entregas'}
                  </p>
                </div>

                <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
                  <p className="text-[11px] uppercase font-bold text-slate-400">Mayor Permanencia</p>
                  <p className="text-2xl font-extrabold text-red-400 mt-1 font-mono">
                    {datosEficienciaDespacho.masLento ? datosEficienciaDespacho.masLento.sku : 'N/A'}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {datosEficienciaDespacho.masLento ? `${datosEficienciaDespacho.masLento.diasPromedio} días promedio` : 'Registra entradas o entregas'}
                  </p>
                </div>

                <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
                  <p className="text-[11px] uppercase font-bold text-slate-400">Cumplimiento Meta (≤3 días)</p>
                  <p className="text-2xl font-extrabold text-blue-400 mt-1 font-mono">
                    {datosEficienciaDespacho.pctEficiencia}%
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">{datosEficienciaDespacho.totalAnalizados} lotes / operaciones analizadas</p>
                </div>
              </div>

              {/* GRÁFICO Y TABLA COMPARATIVA DE ROTACIÓN POR SKU VS META (3.0 DÍAS) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                      <BarChart2 className="w-4 h-4 text-amber-400" />
                      Tiempo Promedio por SKU vs. Meta Recomendada (3.0 Días)
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 mb-4">
                      Comparativa de días promedio de rotación y permanencia máxima por empaque
                    </p>
                  </div>

                  {datosEficienciaDespacho.chartData.length > 0 ? (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={datosEficienciaDespacho.chartData} margin={{ top: 10, right: 15, left: 0, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                          <XAxis dataKey="sku" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                          <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} unit="d" />
                          <Tooltip
                            contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f1f5f9', borderRadius: '8px', fontSize: '12px' }}
                          />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Bar dataKey="diasPromedio" name="Promedio Real (Días)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="metaDias" name="Meta Estándar (3.0d)" fill="#10b981" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="diasMaximo" name="Máximo Registrado (Días)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="py-12 text-center text-slate-500 text-xs">
                      Registra entradas o entregas de inventario para visualizar la gráfica comparativa por SKU.
                    </div>
                  )}
                </div>

                <div className="lg:col-span-6 bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-emerald-400" />
                      Resumen Comparativo de Rotación por SKU
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Evaluación individual frente al estándar logístico de ≤ 3.0 días
                    </p>
                  </div>

                  <div className="overflow-x-auto max-h-[260px]">
                    <table className="w-full text-xs text-left">
                      <thead className="uppercase bg-slate-900/70 text-slate-400 border-b border-slate-700 sticky top-0">
                        <tr>
                          <th className="py-2 px-2.5">SKU</th>
                          <th className="py-2 px-2.5 text-center">Promedio</th>
                          <th className="py-2 px-2.5 text-center">Máximo</th>
                          <th className="py-2 px-2.5 text-right">Volumen</th>
                          <th className="py-2 px-2.5 text-center">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/50 text-slate-200">
                        {datosEficienciaDespacho.chartData.map(item => (
                          <tr key={item.sku} className="hover:bg-slate-700/30 transition">
                            <td className="py-2 px-2.5 font-mono font-bold text-slate-100">{item.sku}</td>
                            <td className="py-2 px-2.5 text-center font-mono font-bold text-amber-400">
                              {item.diasPromedio}d <span className="text-slate-500 font-normal">(~{item.horasPromedio}h)</span>
                            </td>
                            <td className="py-2 px-2.5 text-center font-mono text-slate-300">{item.diasMaximo}d</td>
                            <td className="py-2 px-2.5 text-right font-bold text-blue-400">{item.totalDespachado.toLocaleString()} un</td>
                            <td className="py-2 px-2.5 text-center">
                              {item.diasPromedio <= 3 ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">
                                  Óptimo
                                </span>
                              ) : item.diasPromedio <= 7 ? (
                                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 font-semibold">
                                  Moderado
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-red-500/15 text-red-400 border border-red-500/30 font-semibold">
                                  Lento
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {datosEficienciaDespacho.chartData.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-500">
                              Sin SKUs con movimientos registrados aún.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* TABLA DE EFICIENCIA POR LOTE Y SKU */}
              <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-700/60 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-400" />
                      Detalle de Ciclos de Permanencia por Lote (Entrada → Salida / En Bodega)
                    </h3>
                    <p className="text-xs text-slate-400">Trazabilidad completa de tiempo en bodega por cada lote despachado o activo</p>
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Filtrar por SKU o Lote..."
                      value={filtroEficienciaSku}
                      onChange={e => setFiltroEficienciaSku(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto max-h-[380px]">
                  <table className="w-full text-xs text-left">
                    <thead className="uppercase bg-slate-900/70 text-slate-400 border-b border-slate-700 sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3">SKU</th>
                        <th className="py-2.5 px-3">Lote</th>
                        <th className="py-2.5 px-3">Fecha Entrada</th>
                        <th className="py-2.5 px-3">Fecha Salida / Estado</th>
                        <th className="py-2.5 px-3 text-right">Permanencia</th>
                        <th className="py-2.5 px-3 text-right">Cantidad</th>
                        <th className="py-2.5 px-3 text-center">Evaluación</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/50 text-slate-200">
                      {datosEficienciaDespacho.detallesLotes
                        .filter(d => {
                          if (!filtroEficienciaSku) return true;
                          const q = filtroEficienciaSku.toLowerCase();
                          return (
                            d.sku.toLowerCase().includes(q) ||
                            d.lote.toLowerCase().includes(q) ||
                            (d.descripcion && d.descripcion.toLowerCase().includes(q))
                          );
                        })
                        .map(d => (
                          <tr key={d.id} className="hover:bg-slate-700/30 transition">
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-100">{d.sku}</td>
                            <td className="py-2.5 px-3 font-mono text-amber-300">#{d.lote}</td>
                            <td className="py-2.5 px-3 text-slate-300">{d.fechaEntrada}</td>
                            <td className="py-2.5 px-3 text-slate-300">
                              {d.tipoCiclo === 'En Bodega' ? (
                                <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                  Activo en Bodega
                                </span>
                              ) : (
                                d.fechaSalida
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-100">
                              {d.diasTranscurridos}d <span className="text-slate-500 font-normal">(~{d.horasTranscurridas}h)</span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-blue-400">
                              {d.cantidadDespachada.toLocaleString()} un
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {d.estadoEficiencia === 'Excelente' ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">
                                  Alta (≤3d)
                                </span>
                              ) : d.estadoEficiencia === 'Aceptable' ? (
                                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 font-semibold">
                                  Moderada
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-red-500/15 text-red-400 border border-red-500/30 font-semibold">
                                  Lenta (&gt;7d)
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      {datosEficienciaDespacho.detallesLotes.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-500">
                            No se encontraron lotes registrados con el filtro actual.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* REGISTRO INMUTABLE DE AUDITORÍA DE SEGURIDAD (FILTRADO POR QUINCENA ACTUAL POR DEFECTO) */}
              <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-700/60 pb-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-indigo-400" />
                        Bitácora Inmutable de Auditoría ({bitacoraAuditoriaFiltrada.length} {bitacoraAuditoriaFiltrada.length === 1 ? 'acción mostrada' : 'acciones mostradas'})
                      </h3>
                      <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold border ${
                        filtroPeriodoAuditoria === 'quincena_actual'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                      }`}>
                        {filtroPeriodoAuditoria === 'quincena_actual'
                          ? `Filtro Automático: Quincena Actual (${quincenaRango.inicio} al ${quincenaRango.fin})`
                          : filtroPeriodoAuditoria === 'historial_completo'
                          ? `Mostrando Historial Completo (${bitacoraAuditoriaCompleta.length} total)`
                          : `Período: ${getQuincenaLabel(filtroPeriodoAuditoria)}`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Registro consolidado de accesos, ingresos de stock, despachos, impresiones QR y reportes protegidos en Firestore
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <select
                      value={filtroPeriodoAuditoria}
                      onChange={(e) => setFiltroPeriodoAuditoria(e.target.value)}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                      <option value="quincena_actual">
                        Quincena Actual ({quincenaActualKey}) — {totalAccionesQuincenaActual} reg.
                      </option>
                      <option value="historial_completo">
                        Historial Completo — {bitacoraAuditoriaCompleta.length} reg.
                      </option>
                      {quincenasDisponiblesAuditoria
                        .filter(q => q !== quincenaActualKey)
                        .map(q => (
                          <option key={q} value={q}>
                            {getQuincenaLabel(q)}
                          </option>
                        ))}
                    </select>

                    {filtroPeriodoAuditoria !== 'historial_completo' && bitacoraAuditoriaCompleta.length > bitacoraAuditoriaFiltrada.length && (
                      <button
                        type="button"
                        onClick={() => setFiltroPeriodoAuditoria('historial_completo')}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-semibold transition cursor-pointer"
                      >
                        Ver Historial Completo ({bitacoraAuditoriaCompleta.length})
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2 max-h-[450px] overflow-y-auto pr-1">
                  {bitacoraAuditoriaFiltrada.map((act, idx) => (
                    <div
                      key={act.id || idx}
                      className="bg-slate-900/80 border border-slate-700/60 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 text-blue-400 font-bold flex items-center justify-center shrink-0">
                          {act.usuarioAvatar || 'US'}
                        </div>
                        <div className="truncate">
                          <p className="font-semibold text-slate-200 truncate">{act.usuarioNombre}</p>
                          <p className="text-[10px] text-slate-400 font-mono truncate">{act.usuarioEmail}</p>
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="font-bold text-indigo-300 mr-2">[{act.tipoAccion}]</span>
                        <span className="text-slate-300">{act.detalle}</span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 shrink-0">
                        {act.fecha} • {act.hora}
                      </div>
                    </div>
                  ))}
                  {bitacoraAuditoriaFiltrada.length === 0 && (
                    <div className="text-xs text-slate-400 text-center py-8 space-y-2">
                      <p>No se encontraron acciones registradas en el período seleccionado ({filtroPeriodoAuditoria === 'quincena_actual' ? `Quincena Actual ${quincenaActualKey}` : filtroPeriodoAuditoria}).</p>
                      {bitacoraAuditoriaCompleta.length > 0 && filtroPeriodoAuditoria !== 'historial_completo' && (
                        <button
                          type="button"
                          onClick={() => setFiltroPeriodoAuditoria('historial_completo')}
                          className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition cursor-pointer"
                        >
                          <span>Mostrar Historial Completo ({bitacoraAuditoriaCompleta.length} acciones)</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-slate-800/80 border border-red-500/30 rounded-2xl p-8 text-center space-y-3">
              <ShieldAlert className="w-12 h-12 text-red-400 mx-auto" />
              <h3 className="text-lg font-bold text-slate-100">Acceso Restringido</h3>
              <p className="text-sm text-slate-400">Esta sección está reservada exclusivamente para el Administrador General verificado.</p>
            </div>
          )
        )}

        {activeTab === 'entradas' && (
          <div className="space-y-6">
            {/* META DE PRODUCCIÓN QUINCENAL & PROGRESO */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border border-slate-700/80 rounded-2xl p-6 shadow-xl">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700/60 pb-5 mb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg border border-emerald-500/20">
                      <TrendingUp className="w-5 h-5" />
                    </span>
                    <h3 className="text-base font-bold text-slate-100">Meta de Producción Quincenal</h3>
                    {isAdminUser && (
                      <span className="text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded font-semibold">
                        Admin: brettovargarcia@gmail.com
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Período: <strong className="text-slate-200">{getQuincenaLabel(selectedQuincenaReporte)}</strong> ({quincenaRango.inicio} al {quincenaRango.fin})
                  </p>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <div>
                    <label className="block text-[10px] uppercase font-semibold text-slate-400 mb-1">Ver Quincena</label>
                    <select
                      value={selectedQuincenaReporte}
                      onChange={e => setSelectedQuincenaReporte(e.target.value)}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                    >
                      <option value={quincenaActualKey}>Quincena Actual ({quincenaActualKey})</option>
                      {Array.from(new Set(movimientos.map(m => getQuincenaKey(m.fecha)))).filter(q => q !== quincenaActualKey).map(q => (
                        <option key={q} value={q}>{getQuincenaLabel(q)}</option>
                      ))}
                    </select>
                  </div>

                  {isAdminUser && (
                    <form onSubmit={handleGuardarMetaQuincena} className="flex items-end gap-2">
                      <div>
                        <label className="block text-[10px] uppercase font-semibold text-amber-400 mb-1">Nueva Meta (Unidades)</label>
                        <input
                          type="number"
                          min="0"
                          step="100"
                          value={inputMetaQuincena}
                          onChange={e => setInputMetaQuincena(e.target.value)}
                          className="w-32 bg-slate-900 border border-amber-500/50 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                          required
                        />
                      </div>
                      <button
                        type="submit"
                        className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-3.5 py-1.5 rounded-lg text-xs transition shadow"
                      >
                        Definir Meta
                      </button>
                    </form>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                <div className="space-y-1 bg-slate-900/60 border border-slate-800 rounded-xl p-4">
                  <span className="text-xs text-slate-400 uppercase font-semibold block">Producido / Ingresado</span>
                  <div className="text-2xl font-black text-emerald-400 flex items-baseline gap-2">
                    <span>{totalProducidoQuincena.toLocaleString()}</span>
                    <span className="text-xs font-medium text-slate-400">unidades</span>
                  </div>
                  <p className="text-[11px] text-slate-400">~{Math.floor(totalProducidoQuincena / 50)} paquetes estándar</p>
                </div>

                <div className="space-y-1 bg-slate-900/60 border border-slate-800 rounded-xl p-4">
                  <span className="text-xs text-slate-400 uppercase font-semibold block">Meta Establecida</span>
                  <div className="text-2xl font-black text-blue-400 flex items-baseline gap-2">
                    <span>{metaQuincenaActual.toLocaleString()}</span>
                    <span className="text-xs font-medium text-slate-400">unidades</span>
                  </div>
                  <p className="text-[11px] text-slate-400">Objetivo quincenal global</p>
                </div>

                <div className="space-y-1 bg-slate-900/60 border border-slate-800 rounded-xl p-4">
                  <div className="flex justify-between items-center text-xs font-semibold mb-1">
                    <span className="text-slate-300 uppercase">Progreso Quincenal</span>
                    <span className={`font-mono font-bold ${porcentajeProgresoQuincena >= 100 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {porcentajeRealQuincena}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden p-0.5 border border-slate-700">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        porcentajeProgresoQuincena >= 100 ? 'bg-emerald-500 shadow-lg shadow-emerald-500/50' : 'bg-gradient-to-r from-blue-500 to-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, porcentajeProgresoQuincena)}%` }}
                    ></div>
                  </div>
                  <p className="text-[11px] text-slate-400 pt-1 flex items-center justify-between">
                    <span>{totalProducidoQuincena >= metaQuincenaActual ? '🎉 ¡Meta cumplida!' : `Faltan ${(metaQuincenaActual - totalProducidoQuincena).toLocaleString()} un`}</span>
                    <span>{porcentajeProgresoQuincena}%</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* FORMULARIO */}
              <div className="lg:col-span-7 bg-slate-800/60 border border-slate-700/60 rounded-xl p-6">
              <div className="border-b border-slate-700 pb-4 mb-6 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                    <PlusCircle className="w-5 h-5 text-blue-400" />
                    Cargar / Ingresar Stock
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Ingresa las unidades recibidas o producidas para sumarlas al inventario disponible.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setQrScannerTargetTab('entradas');
                    setQrScannerModalOpen(true);
                  }}
                  className="bg-blue-600 hover:bg-blue-500 text-white border border-blue-400/40 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition flex-shrink-0 shadow-md shadow-blue-600/20"
                  title="Escanear código QR / Barras con la cámara"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>📷 Escanear QR</span>
                </button>
              </div>

              <form onSubmit={handleAgregarEntrada} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                      Fecha de Ingreso
                    </label>
                    <input
                      type="date"
                      value={entFecha}
                      onChange={e => setEntFecha(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3.5 py-2.5 text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                      required
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-300 uppercase">
                        Seleccionar SKU / Empaque
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setQrScannerTargetTab('entradas');
                          setQrScannerModalOpen(true);
                        }}
                        className="text-[11px] bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 hover:text-blue-300 border border-blue-500/30 px-2 py-0.5 rounded-md transition flex items-center gap-1 font-semibold"
                        title="Escanear código QR o de barras con la cámara"
                      >
                        <QrCode className="w-3 h-3 text-blue-400" />
                        <span>Escáner</span>
                      </button>
                    </div>
                    <select
                      value={entSku}
                      onChange={e => setEntSku(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3.5 py-2.5 text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                      required
                    >
                      <option value="">-- Selecciona SKU --</option>
                      {listaSkus.map(s => (
                        <option key={s} value={s}>
                          {s} (Cap: {UN_PQ[s] || 50} un/pq)
                        </option>
                      ))}
                      <option value="OTRO">➕ Otro SKU / Personalizado</option>
                    </select>
                  </div>
                </div>

                {entSku === 'OTRO' && (
                  <div>
                    <label className="block text-xs font-semibold text-amber-300 uppercase mb-1.5">
                      Código / Nombre de Nuevo SKU
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: 40009999"
                      value={entSkuCustom}
                      onChange={e => setEntSkuCustom(e.target.value)}
                      className="w-full bg-slate-900 border border-amber-500/50 rounded-lg px-3.5 py-2.5 text-slate-100 text-sm focus:outline-none focus:border-amber-400"
                      required
                    />
                  </div>
                )}

                {/* NÚMERO DE LOTE Y DESCRIPCIÓN PARA DETECCIÓN DE DUPLICADOS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5 flex items-center justify-between flex-wrap gap-1">
                      <span className="flex items-center gap-1.5">
                        <span>Número de Lote</span>
                        <span className="text-[10px] bg-blue-500/15 text-blue-400 border border-blue-500/30 px-1.5 py-0.5 rounded font-mono font-semibold">
                          Fijado por Quincena
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setEntLote(generarLoteQuincena(entFecha))}
                        className="text-[10px] text-amber-400 hover:text-amber-300 font-normal underline flex items-center gap-1"
                        title="Restablecer al lote quincenal por defecto"
                      >
                        <Zap className="w-3 h-3 text-amber-400 inline" />
                        Restablecer Lote
                      </button>
                    </label>
                    <input
                      type="text"
                      placeholder={`Ej: ${generarLoteQuincena(entFecha)}`}
                      value={entLote}
                      onChange={e => setEntLote(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3.5 py-2.5 text-slate-100 text-sm focus:outline-none focus:border-blue-500 font-mono font-bold text-blue-300"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Fijado automáticamente según la quincena del mes (Q1: días 01-15 | Q2: días 16-fin de mes).
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                      Descripción del Producto / Lote
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Caja de empaque reforzada 40x30"
                      value={entDescripcion}
                      onChange={e => setEntDescripcion(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3.5 py-2.5 text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="bg-slate-900/60 p-4 border border-slate-700/60 rounded-lg space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-300 uppercase">
                      Modo de Ingreso de Cantidad
                    </label>
                    <div className="flex items-center gap-2 bg-slate-800 p-1 rounded-lg border border-slate-700">
                      <button
                        type="button"
                        onClick={() => setEntModo('unidades')}
                        className={`text-xs px-3 py-1 rounded font-medium transition ${
                          entModo === 'unidades' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Unidades Solas
                      </button>
                      <button
                        type="button"
                        onClick={() => setEntModo('paquetes')}
                        className={`text-xs px-3 py-1 rounded font-medium transition ${
                          entModo === 'paquetes' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Por Paquetes
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                      {entModo === 'paquetes' ? 'Cantidad de Paquetes' : 'Cantidad Total en Unidades'}
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder={entModo === 'paquetes' ? 'Ej: 10' : 'Ej: 500'}
                      value={entCant}
                      onChange={e => setEntCant(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2.5 text-slate-100 text-lg font-bold focus:outline-none focus:border-blue-500"
                      required
                    />
                  </div>

                  {skuEntradaFinal && entCant && !isNaN(parseInt(entCant)) && (
                    <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-lg flex items-center justify-between">
                      <span>Equivalente Total a Cargar:</span>
                      <span className="font-bold text-sm">
                        {entModo === 'paquetes'
                          ? `${parseInt(entCant) * (UN_PQ[skuEntradaFinal] || 50)} Unidades (${entCant} paquetes)`
                          : `${entCant} Unidades (~${(parseInt(entCant) / (UN_PQ[skuEntradaFinal] || 50)).toFixed(1)} paquetes)`}
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                    Nota u Observación (Opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Ingreso por producción lote #12"
                    value={entNota}
                    onChange={e => setEntNota(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3.5 py-2.5 text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="submit"
                    className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-4 rounded-xl shadow-lg shadow-blue-600/25 transition flex items-center justify-center gap-2"
                  >
                    <PlusCircle className="w-5 h-5" />
                    <span>Agregar al Inventario</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const skuSel = skuEntradaFinal || listaSkus[0];
                      const cantNum = parseInt(entCant || '0');
                      const unPqVal = UN_PQ[skuSel] || 50;
                      const totalUnits = entModo === 'paquetes' ? cantNum * unPqVal : cantNum;
                      const totalPqs = entModo === 'paquetes' ? cantNum : Math.max(1, Math.floor(cantNum / unPqVal));
                      abrirGeneradorSticker(
                        skuSel,
                        entLote,
                        totalUnits || unPqVal,
                        totalPqs,
                        entDescripcion,
                        entNota
                      );
                    }}
                    className="bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-emerald-500/30 font-bold py-3 px-4 rounded-xl shadow transition flex items-center justify-center gap-2 text-xs min-w-max"
                    title="Previsualizar e imprimir la etiqueta/sticker de esta carga"
                  >
                    <Tag className="w-4 h-4 text-emerald-400" />
                    <span>Sticker QR de Carga 🏷️</span>
                  </button>
                </div>
              </form>
            </div>

            {/* VISTA DE STOCK VINCULADA */}
            <div className="lg:col-span-5 bg-slate-800/60 border border-slate-700/60 rounded-xl p-6 flex flex-col">
              <h3 className="text-base font-bold text-slate-100 mb-2 flex items-center gap-2">
                <Box className="w-4 h-4 text-emerald-400" />
                Resumen de Stock por SKU
              </h3>
              <p className="text-xs text-slate-400 mb-4">Stock disponible actualmente en bodega</p>

              <div className="flex-1 overflow-y-auto space-y-2 max-h-[500px] pr-1">
                {listaSkus.map(sku => {
                  const cant = stock[sku] || 0;
                  const unPq = UN_PQ[sku] || 50;
                  const paq = Math.floor(cant / unPq);
                  const resto = cant % unPq;

                  return (
                    <div
                      key={sku}
                      className="bg-slate-900/80 border border-slate-700/50 rounded-lg p-3 flex items-center justify-between hover:border-slate-600 transition"
                    >
                      <div>
                        <p className="font-mono font-bold text-slate-100 text-sm">{sku}</p>
                        <p className="text-xs text-slate-400">
                          {paq} paq × {unPq} un {resto > 0 && `+ ${resto} un`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-emerald-400 text-lg">{cant.toLocaleString()} un</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            TAB 3: REGISTRAR DESPACHO / ENTREGA
           ════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'salidas' && (
          <div className="space-y-6">
            {/* AVISO / TICKET DE ÚLTIMO DESPACHO */}
            {ultimoDespachoBanner && (
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-emerald-200 shadow-lg">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-sm text-emerald-300">
                      ¡Entrega Registrada Exitosamente!
                    </p>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Despacho de <strong className="text-white">{ultimoDespachoBanner.mov.cantidad} un</strong> de <strong className="text-white">{ultimoDespachoBanner.mov.sku}</strong> para <strong className="text-white">{ultimoDespachoBanner.mov.destinoONota}</strong>. Stock restante en bodega: <span className="font-bold text-emerald-400">{ultimoDespachoBanner.stockRestante} un</span>.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    onClick={() => imprimirTicketTransportista(ultimoDespachoBanner.mov, ultimoDespachoBanner.stockRestante)}
                    className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-3.5 py-2 rounded-lg text-xs flex items-center justify-center gap-2 shadow transition"
                  >
                    <Printer className="w-4 h-4" />
                    Imprimir Ticket Transportista (PDF)
                  </button>
                  <button
                    onClick={() => setUltimoDespachoBanner(null)}
                    className="text-xs text-slate-400 hover:text-slate-200 p-2 rounded-lg hover:bg-slate-800 transition"
                    title="Cerrar aviso"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* FORMULARIO DESPACHO */}
              <div className="lg:col-span-7 bg-slate-800/60 border border-slate-700/60 rounded-xl p-6">
                <div className="border-b border-slate-700 pb-4 mb-6 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                      <Truck className="w-5 h-5 text-blue-400" />
                      Registrar Entrega / Salida de Mercancía
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Saca mercancía de la bodega para entregas a Chaide Chaide u otros clientes. Rebaja el stock automáticamente.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setQrScannerTargetTab('salidas');
                      setQrScannerModalOpen(true);
                    }}
                    className="bg-blue-600 hover:bg-blue-500 text-white border border-blue-400/40 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition flex-shrink-0 shadow-md shadow-blue-600/20"
                    title="Escanear código QR / Barras con la cámara"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>📷 Escanear QR</span>
                  </button>
                </div>

                <form onSubmit={handleRegistrarEntrega} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                        Fecha de Despacho
                      </label>
                      <input
                        type="date"
                        value={salFecha}
                        onChange={e => setSalFecha(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3.5 py-2.5 text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                        required
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-semibold text-slate-300 uppercase">
                          Seleccionar SKU a Entregar
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setQrScannerTargetTab('salidas');
                            setQrScannerModalOpen(true);
                          }}
                          className="text-[11px] bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 hover:text-blue-300 border border-blue-500/30 px-2 py-0.5 rounded-md transition flex items-center gap-1 font-semibold"
                          title="Escanear código QR o de barras con la cámara"
                        >
                          <QrCode className="w-3 h-3 text-blue-400" />
                          <span>Escáner</span>
                        </button>
                      </div>
                      <select
                        value={salSku}
                        onChange={e => setSalSku(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3.5 py-2.5 text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                        required
                      >
                        <option value="">-- Selecciona SKU --</option>
                        {listaSkus.map(s => {
                          const cant = stock[s] || 0;
                          return (
                            <option key={s} value={s} disabled={cant <= 0}>
                              {s} {cant <= 0 ? '(Agotado)' : `(Disponible: ${cant} un)`}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>

                  {salSku && (
                    <div className="bg-slate-900/60 border border-slate-700/60 rounded-lg p-3 flex items-center justify-between text-xs">
                      <span className="text-slate-400">Stock disponible para <strong className="text-slate-200">{salSku}</strong>:</span>
                      <span className="font-bold text-emerald-400 text-sm">{stockDisponible} unidades</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                      Cantidad a Despachar (Unidades)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={stockDisponible || undefined}
                      placeholder="Ej: 200"
                      value={salCant}
                      onChange={e => setSalCant(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2.5 text-slate-100 text-lg font-bold focus:outline-none focus:border-blue-500"
                      required
                    />
                    {salSku && parseInt(salCant, 10) > stockDisponible && (
                      <p className="text-xs text-red-400 mt-1 font-medium">
                        ⚠️ Excede el disponible actual ({stockDisponible} un)
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                        Destino / Cliente
                      </label>
                      <select
                        value={salDestino}
                        onChange={e => setSalDestino(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3.5 py-2.5 text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                        required
                      >
                        {DESTINOS_POPULARES.map(d => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                        <option value="OTRO">Otro Destino</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 uppercase mb-1.5">
                        N° Guía / Documento (Opcional)
                      </label>
                      <input
                        type="text"
                        placeholder="Ej: G-10293"
                        value={salDoc}
                        onChange={e => setSalDoc(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3.5 py-2.5 text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  {salDestino === 'OTRO' && (
                    <div>
                      <label className="block text-xs font-semibold text-amber-300 uppercase mb-1.5">
                        Nombre de Cliente o Destino Personalizado
                      </label>
                      <input
                        type="text"
                        placeholder="Ej: Distribuidora El Sol"
                        value={salDestinoCustom}
                        onChange={e => setSalDestinoCustom(e.target.value)}
                        className="w-full bg-slate-900 border border-amber-500/50 rounded-lg px-3.5 py-2.5 text-slate-100 text-sm focus:outline-none focus:border-amber-400"
                        required
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={!salSku || !salCant || parseInt(salCant, 10) > stockDisponible}
                    className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold py-3 px-4 rounded-xl shadow-lg shadow-blue-600/25 transition flex items-center justify-center gap-2"
                  >
                    <Truck className="w-5 h-5" />
                    Registrar Entrega y Rebajar Stock
                  </button>
                </form>
              </div>

              {/* HISTORIAL RÁPIDO DE ENTREGAS HOY */}
              <div className="lg:col-span-5 bg-slate-800/60 border border-slate-700/60 rounded-xl p-6">
                <h3 className="text-base font-bold text-slate-100 mb-2 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-blue-400" />
                  Despachos Realizados Hoy
                </h3>
                <p className="text-xs text-slate-400 mb-4">Registro de salidas confirmadas para la fecha actual</p>

                <div className="space-y-3 max-h-[450px] overflow-y-auto pr-1">
                  {movimientos.filter(m => m.tipo === 'salida' && m.fecha === hoy()).length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-12">No hay despachos registrados el día de hoy</p>
                  ) : (
                    movimientos
                      .filter(m => m.tipo === 'salida' && m.fecha === hoy())
                      .map(m => (
                        <div key={m.id} className="bg-slate-900/80 border border-slate-700/50 rounded-lg p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-slate-100 text-sm">{m.sku}</span>
                            <span className="text-xs text-slate-400">{m.hora}</span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-300">Destino: {m.destinoONota}</span>
                            <span className="font-bold text-blue-400">{m.cantidad} un</span>
                          </div>
                          <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                            <span className="text-[11px] text-slate-500">{m.documento ? `Doc: ${m.documento}` : 'Sin guía'}</span>
                            <button
                              onClick={() => imprimirTicketTransportista(m)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-400 hover:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 px-2 py-0.5 rounded transition border border-blue-500/20"
                            >
                              <Printer className="w-3 h-3" />
                              Imprimir Ticket
                            </button>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            TAB 4: HISTÓRICO COMPLETO Y REPORTES
           ════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'historial' && (
          <div className="space-y-6">
            {/* META DE PRODUCCIÓN QUINCENAL & PROGRESO EN REPORTES */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border border-slate-700/80 rounded-2xl p-6 shadow-xl">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700/60 pb-5 mb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg border border-emerald-500/20">
                      <TrendingUp className="w-5 h-5" />
                    </span>
                    <h3 className="text-base font-bold text-slate-100">Meta de Producción Quincenal</h3>
                    {isAdminUser && (
                      <span className="text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded font-semibold">
                        Admin: brettovargarcia@gmail.com
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Período: <strong className="text-slate-200">{getQuincenaLabel(selectedQuincenaReporte)}</strong> ({quincenaRango.inicio} al {quincenaRango.fin})
                  </p>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <div>
                    <label className="block text-[10px] uppercase font-semibold text-slate-400 mb-1">Ver Quincena</label>
                    <select
                      value={selectedQuincenaReporte}
                      onChange={e => setSelectedQuincenaReporte(e.target.value)}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                    >
                      <option value={quincenaActualKey}>Quincena Actual ({quincenaActualKey})</option>
                      {Array.from(new Set(movimientos.map(m => getQuincenaKey(m.fecha)))).filter(q => q !== quincenaActualKey).map(q => (
                        <option key={q} value={q}>{getQuincenaLabel(q)}</option>
                      ))}
                    </select>
                  </div>

                  {isAdminUser && (
                    <form onSubmit={handleGuardarMetaQuincena} className="flex items-end gap-2">
                      <div>
                        <label className="block text-[10px] uppercase font-semibold text-amber-400 mb-1">Nueva Meta (Unidades)</label>
                        <input
                          type="number"
                          min="0"
                          step="100"
                          value={inputMetaQuincena}
                          onChange={e => setInputMetaQuincena(e.target.value)}
                          className="w-32 bg-slate-900 border border-amber-500/50 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                          required
                        />
                      </div>
                      <button
                        type="submit"
                        className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-3.5 py-1.5 rounded-lg text-xs transition shadow"
                      >
                        Definir Meta
                      </button>
                    </form>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                <div className="space-y-1 bg-slate-900/60 border border-slate-800 rounded-xl p-4">
                  <span className="text-xs text-slate-400 uppercase font-semibold block">Producido / Ingresado</span>
                  <div className="text-2xl font-black text-emerald-400 flex items-baseline gap-2">
                    <span>{totalProducidoQuincena.toLocaleString()}</span>
                    <span className="text-xs font-medium text-slate-400">unidades</span>
                  </div>
                  <p className="text-[11px] text-slate-400">~{Math.floor(totalProducidoQuincena / 50)} paquetes estándar</p>
                </div>

                <div className="space-y-1 bg-slate-900/60 border border-slate-800 rounded-xl p-4">
                  <span className="text-xs text-slate-400 uppercase font-semibold block">Meta Establecida</span>
                  <div className="text-2xl font-black text-blue-400 flex items-baseline gap-2">
                    <span>{metaQuincenaActual.toLocaleString()}</span>
                    <span className="text-xs font-medium text-slate-400">unidades</span>
                  </div>
                  <p className="text-[11px] text-slate-400">Objetivo quincenal global</p>
                </div>

                <div className="space-y-1 bg-slate-900/60 border border-slate-800 rounded-xl p-4">
                  <div className="flex justify-between items-center text-xs font-semibold mb-1">
                    <span className="text-slate-300 uppercase">Progreso Quincenal</span>
                    <span className={`font-mono font-bold ${porcentajeProgresoQuincena >= 100 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {porcentajeRealQuincena}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden p-0.5 border border-slate-700">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        porcentajeProgresoQuincena >= 100 ? 'bg-emerald-500 shadow-lg shadow-emerald-500/50' : 'bg-gradient-to-r from-blue-500 to-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, porcentajeProgresoQuincena)}%` }}
                    ></div>
                  </div>
                  <p className="text-[11px] text-slate-400 pt-1 flex items-center justify-between">
                    <span>{totalProducidoQuincena >= metaQuincenaActual ? '🎉 ¡Meta cumplida!' : `Faltan ${(metaQuincenaActual - totalProducidoQuincena).toLocaleString()} un`}</span>
                    <span>{porcentajeProgresoQuincena}%</span>
                  </p>
                </div>
              </div>
            </div>

            {/* FILTROS Y ACCIONES DE EXPORTACIÓN */}
            <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-700/60 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                    <ListFilter className="w-5 h-5 text-blue-400" />
                    Histórico de Entradas y Entregas
                  </h2>
                  <p className="text-xs text-slate-400">Filtra y exporta todos los movimientos de inventario registrados</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={exportarCSV}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 shadow"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    Exportar CSV
                  </button>

                  <button
                    onClick={exportarPDF}
                    className="bg-red-600 hover:bg-red-500 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 shadow"
                  >
                    <FileText className="w-4 h-4" />
                    Exportar PDF
                  </button>
                </div>
              </div>

              {/* BARRA DE FILTROS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-400 mb-1">
                    Buscar por SKU / Nota
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-3" />
                    <input
                      type="text"
                      placeholder="Buscar..."
                      value={filtroBusqueda}
                      onChange={e => setFiltroBusqueda(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-400 mb-1">
                    SKU
                  </label>
                  <select
                    value={filtroSku}
                    onChange={e => setFiltroSku(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="">Todos los SKUs</option>
                    {listaSkus.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-400 mb-1">
                    Tipo
                  </label>
                  <select
                    value={filtroTipo}
                    onChange={e => setFiltroTipo(e.target.value as any)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="todos">Entradas y Salidas</option>
                    <option value="entrada">Solo Entradas (Carga)</option>
                    <option value="salida">Solo Salidas (Entregas)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-400 mb-1">
                    Desde
                  </label>
                  <input
                    type="date"
                    value={filtroFechaDesde}
                    onChange={e => setFiltroFechaDesde(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-400 mb-1">
                    Hasta
                  </label>
                  <input
                    type="date"
                    value={filtroFechaHasta}
                    onChange={e => setFiltroFechaHasta(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* LISTADO DE MOVIMIENTOS */}
            <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 sm:p-5">
              {movimientosFiltrados.length === 0 ? (
                <div className="text-center py-16 text-slate-500 space-y-2">
                  <Info className="w-8 h-8 mx-auto text-slate-600" />
                  <p className="text-sm font-medium">No se encontraron movimientos registrados con los filtros seleccionados</p>
                </div>
              ) : (
                <>
                  {/* VISTA MÓVIL: TARJETAS EXPANSIBLES Y LEGIBLES */}
                  <div className="block md:hidden space-y-3">
                    {movimientosFiltrados.map(m => {
                      const isExpanded = !!expandedMovs[m.id];
                      return (
                        <div
                          key={m.id}
                          className="bg-slate-900/90 border border-slate-700/70 rounded-xl p-3.5 space-y-2.5 transition shadow-sm hover:border-slate-600"
                        >
                          {/* Cabecera principal siempre visible */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {m.tipo === 'entrada' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                  <ArrowDownRight className="w-3 h-3" />
                                  Entrada
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                  <Truck className="w-3 h-3" />
                                  Entrega
                                </span>
                              )}
                              <span className="font-mono font-bold text-slate-100 text-sm">{m.sku}</span>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className={`font-bold text-sm ${m.tipo === 'entrada' ? 'text-amber-400' : 'text-blue-400'}`}>
                                {m.tipo === 'entrada' ? '+' : '-'}{m.cantidad.toLocaleString()} un
                              </span>
                              <button
                                onClick={() => toggleExpandMov(m.id)}
                                className="p-1.5 text-slate-400 hover:text-slate-100 bg-slate-800/80 hover:bg-slate-800 rounded-lg transition"
                                title={isExpanded ? "Ocultar detalles" : "Ver detalles"}
                              >
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>

                          {/* Resumen secundario */}
                          <div className="flex items-center justify-between text-xs text-slate-400 pt-1 border-t border-slate-800">
                            <span>{m.fecha} • {m.hora}</span>
                            <span className="truncate max-w-[170px] text-slate-300 font-medium text-right">{m.destinoONota}</span>
                          </div>

                          {/* Detalles desplegables */}
                          {isExpanded && (
                            <div className="mt-2 pt-3 border-t border-slate-800/80 space-y-2.5 text-xs bg-slate-950/70 p-3 rounded-lg">
                              <div className="grid grid-cols-2 gap-2 text-slate-300">
                                <div>
                                  <span className="text-slate-500 block text-[10px] uppercase font-semibold">Fecha y Hora</span>
                                  <span className="font-medium">{m.fecha} a las {m.hora}</span>
                                </div>
                                <div>
                                  <span className="text-slate-500 block text-[10px] uppercase font-semibold">Equivalente</span>
                                  <span className="font-medium">
                                    ~{Math.floor(m.cantidad / (UN_PQ[m.sku] || 50))} paquetes
                                  </span>
                                </div>
                                <div className="col-span-2">
                                  <span className="text-slate-500 block text-[10px] uppercase font-semibold">Destino / Nota</span>
                                  <span className="font-medium text-slate-200">{m.destinoONota}</span>
                                </div>
                                {m.documento && (
                                  <div className="col-span-2">
                                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Guía / Documento</span>
                                    <span className="font-mono text-slate-300">{m.documento}</span>
                                  </div>
                                )}
                              </div>

                              <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-800">
                                <div className="flex items-center gap-1.5">
                                  {m.tipo === 'salida' && (
                                    <button
                                      onClick={() => imprimirTicketTransportista(m)}
                                      className="flex items-center gap-1.5 text-xs text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 px-2.5 py-1.5 rounded-lg transition font-medium"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                      Ticket
                                    </button>
                                  )}
                                  <button
                                    onClick={() => abrirGeneradorSticker(m.sku, m.lote, m.cantidad, undefined, m.descripcion, m.documento)}
                                    className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 px-2.5 py-1.5 rounded-lg transition font-medium"
                                    title="Imprimir Sticker QR de este registro"
                                  >
                                    <QrCode className="w-3.5 h-3.5" />
                                    Sticker QR
                                  </button>
                                </div>
                                <button
                                  onClick={() => handleEliminarMovimiento(m)}
                                  className="flex items-center gap-1.5 text-xs text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 px-2.5 py-1.5 rounded-lg transition font-medium"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Revertir
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* VISTA ESCRITORIO: TABLA COMPLETA CON DESPLAZAMIENTO */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs uppercase bg-slate-900/60 text-slate-400 border-b border-slate-700">
                        <tr>
                          <th className="py-3 px-3">Fecha / Hora</th>
                          <th className="py-3 px-3">Tipo</th>
                          <th className="py-3 px-3">SKU</th>
                          <th className="py-3 px-3 text-right">Cantidad</th>
                          <th className="py-3 px-3">Destino / Nota</th>
                          <th className="py-3 px-3">Documento</th>
                          <th className="py-3 px-3 text-center">Acción</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/50 text-slate-200">
                        {movimientosFiltrados.map(m => (
                          <tr key={m.id} className="hover:bg-slate-700/30 transition">
                            <td className="py-2.5 px-3 text-xs text-slate-300">
                              {m.fecha} <span className="text-slate-500">{m.hora}</span>
                            </td>
                            <td className="py-2.5 px-3">
                              {m.tipo === 'entrada' ? (
                                <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                  <ArrowDownRight className="w-3 h-3" />
                                  Entrada
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                  <Truck className="w-3 h-3" />
                                  Entrega
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-100">
                              <div>{m.sku}</div>
                              {m.lote && (
                                <span className="text-[10px] bg-amber-500/10 text-amber-300 px-1.5 py-0.5 rounded border border-amber-500/20 font-sans font-normal block w-max mt-0.5">
                                  Lote: #{m.lote}
                                </span>
                              )}
                            </td>
                            <td className={`py-2.5 px-3 text-right font-bold text-sm ${m.tipo === 'entrada' ? 'text-amber-400' : 'text-blue-400'}`}>
                              {m.tipo === 'entrada' ? '+' : '-'}{m.cantidad.toLocaleString()} un
                            </td>
                            <td className="py-2.5 px-3 text-xs text-slate-300 max-w-xs truncate">
                              {m.destinoONota}
                              {m.descripcion && <span className="text-slate-500 text-[11px] block">{m.descripcion}</span>}
                            </td>
                            <td className="py-2.5 px-3 text-xs text-slate-400 font-mono">
                              {m.documento || '—'}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                {m.tipo === 'salida' && (
                                  <button
                                    onClick={() => imprimirTicketTransportista(m)}
                                    title="Imprimir ticket para transportista"
                                    className="p-1.5 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded transition"
                                  >
                                    <Printer className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  onClick={() => abrirGeneradorSticker(m.sku, m.lote, m.cantidad, undefined, m.descripcion, m.documento)}
                                  title="Imprimir Sticker QR para este registro"
                                  className="p-1.5 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 rounded transition"
                                >
                                  <QrCode className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleEliminarMovimiento(m)}
                                  title="Revertir este movimiento"
                                  className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded transition"
                                >
                                  <RotateCcw className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}


        {/* ════════════════ MODAL RESOLUCIÓN DE DUPLICADOS (LOTE / DESCRIPCIÓN) ════════════════ */}
        {dupModalData && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-slate-900 border border-amber-500/40 w-full max-w-lg rounded-2xl p-6 shadow-2xl space-y-5 text-left relative"
            >
              <div className="flex items-start gap-3 border-b border-slate-800 pb-4">
                <div className="p-3 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30 flex-shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-100">
                    ⚠️ SKU / Lote Duplicado Detectado
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    El sistema detectó que el número de lote o la descripción ingresada ya existen para este SKU en el inventario.
                  </p>
                </div>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2 pb-2 border-b border-slate-800">
                  <div>
                    <span className="text-slate-500 block uppercase text-[10px] font-bold">SKU / Empaque:</span>
                    <span className="font-mono font-bold text-slate-100 text-sm">{dupModalData.sku}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block uppercase text-[10px] font-bold">Stock Actual Bodega:</span>
                    <span className="font-bold text-emerald-400 text-sm">{(stock[dupModalData.sku] || 0).toLocaleString()} un</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-slate-500 block uppercase text-[10px] font-bold">Número de Lote Detectado:</span>
                    <span className="font-mono font-semibold text-amber-300">{dupModalData.lote}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block uppercase text-[10px] font-bold">Cantidad a Ingresar:</span>
                    <span className="font-bold text-blue-400">{dupModalData.unidadesTotales.toLocaleString()} un ({dupModalData.paquetesCalc} paq)</span>
                  </div>
                </div>

                {dupModalData.descripcion && (
                  <div>
                    <span className="text-slate-500 block uppercase text-[10px] font-bold">Descripción / Especificación:</span>
                    <span className="text-slate-200">{dupModalData.descripcion}</span>
                  </div>
                )}
              </div>

              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-200">
                <p className="font-semibold mb-1">¿Cómo deseas registrar este ingreso de stock?</p>
                <p className="text-[11px] text-slate-300">
                  Elige <strong>Sumar al Lote Existente</strong> para acumular las unidades en el lote detectado, o <strong>Crear Lote Nuevo</strong> para generar un registro independiente.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleConfirmarSumarLote}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-3.5 rounded-xl text-xs transition flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Sumar al Lote Existente</span>
                </button>

                <button
                  type="button"
                  onClick={handleConfirmarCrearLoteNuevo}
                  className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 px-3.5 rounded-xl text-xs transition flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20"
                >
                  <Layers className="w-4 h-4" />
                  <span>Crear Lote Nuevo</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDupModalData(null)}
                  className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl text-xs transition"
                >
                  Cancelar
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Banner Toast de Escaneo QR */}
        {scanToast && (
          <div className="fixed bottom-6 right-6 z-50 bg-slate-900 border border-blue-500/50 text-slate-100 p-4 rounded-2xl shadow-2xl flex items-center gap-3">
            <div className="p-2 bg-blue-500/20 text-blue-400 rounded-xl border border-blue-500/30">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="text-xs">
              <p className="font-bold text-blue-400">Escáner de QR / Barras</p>
              <p className="text-slate-200 mt-0.5">{scanToast}</p>
            </div>
            <button
              type="button"
              onClick={() => setScanToast(null)}
              className="text-slate-400 hover:text-white p-1 ml-2"
            >
              ✕
            </button>
          </div>
        )}

        {/* Notificación Global en Interfaz (Reemplazo seguro de window.alert) */}
        <AnimatePresence>
          {appToast && (
            <motion.div
              key={appToast.id}
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] bg-slate-900/95 backdrop-blur-md border rounded-2xl p-4 shadow-2xl flex items-start gap-3 ${
                appToast.type === 'success'
                  ? 'border-emerald-500/50 text-emerald-100'
                  : appToast.type === 'error'
                  ? 'border-red-500/50 text-red-100'
                  : appToast.type === 'warning'
                  ? 'border-amber-500/50 text-amber-100'
                  : 'border-blue-500/50 text-blue-100'
              }`}
            >
              <div
                className={`p-2 rounded-xl border flex-shrink-0 ${
                  appToast.type === 'success'
                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                    : appToast.type === 'error'
                    ? 'bg-red-500/20 text-red-400 border-red-500/30'
                    : appToast.type === 'warning'
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                    : 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                }`}
              >
                {appToast.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : appToast.type === 'error' || appToast.type === 'warning' ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <Info className="w-5 h-5" />
                )}
              </div>
              <div className="flex-1 text-xs">
                <p className="font-bold text-slate-100">{appToast.title}</p>
                <p className="text-slate-300 mt-0.5 leading-relaxed">{appToast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => setAppToast(null)}
                className="text-slate-400 hover:text-white px-1.5 py-0.5 text-xs rounded-lg hover:bg-slate-800 transition"
              >
                ✕
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Modal de Confirmación Seguro (Reemplazo de window.confirm) */}
        <AnimatePresence>
          {confirmDialog && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4 text-left"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2.5 bg-red-500/15 text-red-400 rounded-xl border border-red-500/30 flex-shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-100">{confirmDialog.title}</h3>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">{confirmDialog.message}</p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setConfirmDialog(null)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl text-xs transition"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={confirmDialog.onConfirm}
                    className={`px-4 py-2 font-bold rounded-xl text-xs text-white transition shadow-lg ${
                      confirmDialog.variant === 'danger'
                        ? 'bg-red-600 hover:bg-red-500 shadow-red-600/20'
                        : 'bg-blue-600 hover:bg-blue-500 shadow-blue-600/20'
                    }`}
                  >
                    {confirmDialog.confirmLabel || 'Confirmar'}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Modal de Escaneo de Códigos QR con Cámara */}
        <QRScannerModal
          isOpen={qrScannerModalOpen}
          onClose={() => setQrScannerModalOpen(false)}
          onScanSuccess={handleScanSuccess}
          title={qrScannerTargetTab === 'entradas' ? "Escáner QR - Cargar Inventario" : "Escáner QR - Registrar Entrega"}
          listaSkus={listaSkus}
          modoTab={qrScannerTargetTab}
        />

        {/* Modal de Impresión y Generación de Sticker / Etiqueta QR */}
        <QRStickerModal
          isOpen={qrStickerModalOpen}
          onClose={() => setQrStickerModalOpen(false)}
          initialData={selectedStickerData}
          listaSkus={listaSkus}
          unPqMap={UN_PQ}
          onRegisterAudit={registrarAccionAuditoria}
        />
      </main>
    </div>
  );
}
