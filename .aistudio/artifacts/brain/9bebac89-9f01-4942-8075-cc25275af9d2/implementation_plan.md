# Plan de Mejoramiento y Blindaje de Seguridad — Trifoglio Stock WMS

Este documento presenta el diagnóstico técnico de vulnerabilidades de seguridad y fallas operativas detectadas en el sistema de control de bodega e inventario de Trifoglio EC, junto con el plan de arquitectura y mejoramiento acordado para blindar la aplicación en producción.

## User Review & Critical Decisions

> [!IMPORTANT]
> **Decisiones Confirmadas por el Usuario:**
> - **Confirmed Decision 1 (Autenticación Estricta)**: Se eliminan los flujos vulnerables de usuarios Demo preconfigurados (contraseña en texto plano `'123'`) y el login por SMS simulado en cliente. El acceso se realizará exclusivamente mediante **Google OAuth** y **Correo/Contraseña reales en Firebase Authentication**, validando que la sesión provenga del token criptográfico de Firebase.
> - **Confirmed Decision 2 (Arquitectura de Datos y Reglas en `wms_data`)**: Se mantiene la arquitectura consolidada en `wms_data/general` añadiendo las reglas de seguridad faltantes en Firestore (actualmente ausentes, lo que bloquea lecturas y escrituras reales) y aplicando un límite de retención de movimientos activos en el documento para prevenir que supere el límite de 1 MB de Firestore.
> - **Confirmed Decision 3 (Blindaje de Roles, Sesión y Modales en Sandbox)**:
>   1. **Bloqueo de Escalada de Privilegios y Auditoría**: Impedir que un usuario se asigne rol `admin` al registrarse y restringir la lectura global de la colección `auditoria` exclusivamente al administrador verificado (`brettovargarcia@gmail.com`), permitiendo que los operadores consulten únicamente sus propios eventos recientes.
>   2. **Sincronización Real de Sesión**: Eliminar la confianza ciega en `localStorage.getItem('tf_user_session')` al iniciar la aplicación; toda sesión y verificación de rol de administrador dependerá del estado real de `onAuthStateChanged` y del documento validado en Firestore.
>   3. **Reemplazo de Diálogos Nativos (`alert` / `confirm`)**: Sustituir todas las llamadas a `window.alert`, `window.confirm` y `window.open` por modales de confirmación en interfaz y notificaciones tipo toast compatibles con entornos iFrame en sandbox.

---

## 1. Overview & Core Concept

- **What It Does**: Plataforma WMS (Warehouse Management System) para el control de inventario de empaques por SKU y paquetes, registro de entradas por lote quincenal, despachos con emisión de tickets PDF para transportistas, generación/escaneo de etiquetas QR térmicas (80mm × 50mm), seguimiento de metas quincenales de producción y bitácora de auditoría en tiempo real.
- **Target Audience / Persona**: Operadores de bodega, coordinadores de despacho y supervisión/administración de planta en Trifoglio EC.
- **Key Value**: Trazabilidad exacta de existencias y tiempos de rotación en bodega con integridad transaccional y control de acceso basado en roles (RBAC) sin fugas de información ni bloqueos de permisos.

### Diagnóstico de Grietas de Seguridad y Fallas Funcionales Detectadas

> [!WARNING]
> **Resumen de Hallazgos Críticos de la Auditoría:**
>
> 1. **Bloqueo Total en Base de Datos por Omisión de `wms_data` en Reglas de Firestore (Crítico — Funcional y Seguridad)**
>    - **Causa**: La aplicación lee y escribe todo el inventario, movimientos y metas quincenales en la ruta `wms_data/general`, pero las reglas de seguridad de Firestore solo definen bloques para `/users`, `/stock` y `/auditoria`. Al no existir regla para `/wms_data/{docId}`, Firestore rechaza por defecto toda lectura y transacción con error `Missing or insufficient permissions`.
>
> 2. **Suplantación de Identidad y Administrador vía `localStorage` (Crítico — Seguridad)**
>    - **Causa**: El estado de sesión se inicializa leyendo `tf_user_session` desde `localStorage` sin comprobar que exista un usuario autenticado en Firebase Auth (`auth.currentUser`), y la bandera `isAdminUser` evalúa `userSession?.usuario === 'brettovargarcia@gmail.com'`. Cualquier persona puede inyectar ese JSON en el almacenamiento local del navegador para desbloquear la vista de administrador y los controles de metas quincenales.
>
> 3. **Escalada de Privilegios en Creación de Usuarios y Desfase de Campos `rol` vs `role` (Alto — Seguridad)**
>    - **Causa**: La regla de creación en `/users/{userId}` permite `allow create: if request.auth != null && request.auth.uid == userId;` sin validar el contenido del documento ni restringir el campo `role`/`rol`. Un usuario malicioso puede crear su perfil con `role: 'admin'` y adquirir permisos totales de administrador. Además, el cliente guarda `rol` en español en el registro por correo pero las reglas evalúan `data.role` en inglés.
>
> 4. **Exposición de la Bitácora Global de Auditoría y Falta de Validación de Esquema (Alto — Seguridad)**
>    - **Causa**: Aunque la interfaz oculta la pestaña de Auditoría para quienes no son administradores, la regla de Firestore en `/auditoria` permite `allow read: if isAuthorizedUser() || isAdmin();`. Cualquier operador autenticado puede consultar todos los registros de auditoría de la planta o inyectar eventos falsos con correos suplantados al no validarse que `usuarioEmail` coincida con `request.auth.token.email`.
>
> 5. **Flujos de Login Simulado (SMS OTP y Usuarios Demo) Incompatibles con Reglas de Seguridad (Alto — Funcional y Seguridad)**
>    - **Causa**: Los usuarios Demo tienen contraseñas hardcodeadas (`'123'`) en el código cliente y el registro por teléfono genera un código OTP aleatorio en el propio navegador (`Math.random()`) autocompletándolo en pantalla. Ninguno de estos dos métodos genera un token en Firebase Auth (`request.auth == null`), provocando que todas las lecturas y escrituras posteriores fallen en Firestore.
>
> 6. **Riesgo de Denegación de Servicio por Límite de 1 MB en Documento Único (Medio — Escalabilidad)**
>    - **Causa**: Cada entrada y salida agrega un objeto al arreglo `movimientos` dentro del documento `wms_data/general`. Sin un tope de ventana histórica en el arreglo, el documento crecerá indefinidamente hasta alcanzar el límite estricto de 1 MB de Firestore, bloqueando permanentemente las transacciones de bodega.
>
> 7. **Uso de `alert()`, `confirm()` y `window.open()` en Entorno iFrame Sandbox (Medio — Estabilidad UX)**
>    - **Causa**: El código invoca diálogos nativos del navegador al registrar ingresos, actualizar metas, revertir movimientos e imprimir etiquetas térmicas. En contenedores iFrame con políticas de sandbox, estas llamadas pueden ser bloqueadas silenciosamente, impidiendo por ejemplo revertir un movimiento erróneo.
>
> 8. **Manejador de Errores de Firestore Incompleto (Bajo — Diagnóstico)**
>    - **Causa**: La función `handleFirestoreError` solo registra un `console.warn` en lugar de estructurar y propagar el error tipado o notificar de forma controlada al sistema de estado de la interfaz.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Autenticación Verificada (Google / Correo y Contraseña)**: El operador inicia sesión o se registra con correo corporativo/contraseña (mínimo 6 caracteres exigidos por Firebase Auth) o mediante ventana emergente de Google. Mientras Firebase verifica el token y consulta el perfil en `/users/{uid}`, se muestra un estado de carga limpio sin parpadeos ni sesiones fantasma de `localStorage`.
  2. **Operación de Bodega con Feedback No Bloqueante**: Al registrar una entrada de stock, generar un despacho o definir una meta quincenal, el usuario recibe confirmación inmediata mediante un banner/toast interactivo en pantalla (con opción directa a descargar el Ticket PDF o Sticker QR) en lugar de un `window.alert` bloqueante.
  3. **Reversión Segura con Modal de Confirmación**: Al solicitar la reversión de un movimiento en el historial, se despliega un modal de confirmación dentro de la aplicación que detalla el SKU, lote, cantidad e impacto en el stock resultante antes de ejecutar la transacción atómica.
  4. **Impresión de Stickers QR Resiliente**: En el generador de etiquetas 80mm × 50mm, si el entorno bloquea `window.open`, el sistema genera y descarga o abre automáticamente el documento PDF vectorial con las dimensiones exactas de etiqueta térmica sin interrumpir el flujo del operador.
- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Panel operativo industrial SaaS de alta precisión, diseñado para lectura rápida en planta y monitoreo ejecutivo.
  - *Color Palette & Mood*: Lienzo oscuro neutro (`#0F172A` / `slate-950` y superficies estructurales `#1E293B` / `slate-900`) con bordes sutiles de `1px` (`border-slate-800`) y presupuesto de acento semántico: Esmeralda (`#10B981`) para disponibilidad y cumplimiento de metas, Azul (`#3B82F6`) para despachos y acciones primarias, Ámbar (`#F59E0B`) para entradas de lote y alertas de stock bajo (`<50 un`), y Rojo (`#EF4444`) para agotados o reversiones.
  - *Typography & Hierarchy*: Tipografía sans geométrica clara para encabezados y controles en una sola línea (`whitespace-nowrap`), combinada estrictamente con numerales tabulares monoespaciados (`font-mono tabular-nums`) en todos los códigos SKU, lotes, conteos de paquetes, unidades y métricas de eficiencia para garantizar alineación vertical perfecta.
  - *Component Styling & Layout*: Profundidad de elevación única (tarjetas planas con borde de 1px sin anidar tarjetas redundantes), tablas de alta densidad con alineación derecha para cantidades y metadatos limpios separados tipográficamente.
- **Interactive Feedback & Motion**: Transiciones suaves ($\le 200\text{ms}$) en modales de confirmación, notificaciones toast apilables con cierre automático e indicadores de progreso en transacciones de Firestore.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Autenticación Exclusiva con Firebase Auth (Google + Email/Password)**
  - *Chosen Approach*: Eliminar por completo `DEMO_USERS` y el formulario de OTP telefónico simulado, dejando únicamente el inicio de sesión y registro real con Firebase Auth (`signInWithPopup` para Google y `signInWithEmailAndPassword` / `createUserWithEmailAndPassword` con validación de longitud mínima de 6 caracteres para correo).
  - *Why*: Garantiza que toda sesión activa posea un token JWT válido (`request.auth != null` y `request.auth.uid`), requisito indispensable para que las reglas de seguridad de Firestore protejan la base de datos sin puertas traseras en el cliente.
  - *Alternatives Considered*: Mantener usuarios Demo mediante autenticación anónima fue descartado por el usuario para asegurar trazabilidad nominal real por operador en la bitácora de auditoría.

- **Decision 2: Endurecimiento de `wms_data/general` con Ventana de Retención de Movimientos**
  - *Chosen Approach*: Crear reglas de validación estrictas para `match /wms_data/{docId}` en `firestore.rules` (verificando estructura, tipos y autorización del usuario) y limitar el arreglo `movimientos` almacenado en el documento a los últimos **500 movimientos** dentro de cada transacción, conservando intacto el mapa de `stock` consolidado y `metasQuincenales`.
  - *Why*: Resuelve de inmediato el bloqueo de permisos en producción sin romper la reactividad instantánea en una sola suscripción (`onSnapshot`), a la vez que garantiza matemáticamente que el documento `wms_data/general` se mantenga por debajo de ~150 KB (muy lejos del límite de 1 MB de Firestore).
  - *Alternatives Considered*: Migrar cada movimiento a una subcolección independiente requeriría múltiples lecturas agregadas para calcular los KPIs quincenales y gráficos de eficiencia en cada carga.

- **Decision 3: Control de Acceso Basado en Roles (RBAC) Inmutable desde el Cliente**
  - *Chosen Approach*: Al registrarse cualquier usuario en `/users/{uid}`, las reglas de Firestore obligarán a que el campo `rol` / `role` sea `'Operador de Bodega'` (o rol operativo no administrativo) y que `uid == request.auth.uid`. Solo el administrador verificado (`brettovargarcia@gmail.com` con `email_verified == true` o un administrador existente en base de datos) podrá modificar roles, definir metas quincenales o leer la colección global `/auditoria`.
  - *Why*: Cierra la brecha de escalada de privilegios en el registro y protege la privacidad operativa de la bitácora de auditoría tanto en la interfaz como a nivel de motor de base de datos.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```
┌────────────────────────────────────────────────────────────────────────────┐
│                     CLIENTE NEXT.JS (App Router Workspace)                 │
│                                                                            │
│  ┌──────────────────────────┐       ┌───────────────────────────────────┐  │
│  │   Auth & Session Guard   │       │  Sistema de Modales & Toasts UI   │  │
│  │ (onAuthStateChanged +    │       │  (Reemplaza alert/confirm nativo: │  │
│  │  Verificación /users/uid)│       │   ConfirmModal + NotificationBar) │  │
│  └────────────┬─────────────┘       └─────────────────┬─────────────────┘  │
│               │                                       │                    │
│               ▼                                       ▼                    │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                Módulos Operativos Trifoglio Stock WMS                │  │
│  │  ┌─────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐  │  │
│  │  │ Dashboard & │ │  Inventario  │ │  Entradas &  │ │  Despachos & │  │  │
│  │  │ Eficiencia  │ │  & Stickers  │ │ Lotes Quinc. │ │ Tickets PDF  │  │  │
│  │  └─────────────┘ └──────────────┘ └──────────────┘ └──────────────┘  │  │
│  └────────────┬───────────────────────────────────────┬─────────────────┘  │
└───────────────┼───────────────────────────────────────┼────────────────────┘
                │ Transacciones Atómicas                │ Registro de Eventos
                │ (runTransaction + Cap 500 movs)       │ (addDoc validado)
                ▼                                       ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                FIREBASE FIRESTORE (Zero-Trust Security Rules)              │
│                                                                            │
│  ┌────────────────────────┐ ┌──────────────────────┐ ┌──────────────────┐  │
│  │   /users/{userId}      │ │  /wms_data/general   │ │ /auditoria/{id}  │  │
│  │ - Lectura: Dueño/Admin │ │ - Lectura: Autorizado│ │ - Crear: Auth +  │  │
│  │ - Crear: Solo Operador │ │ - Escritura: Esquema │ │   Email propio   │  │
│  │ - Rol inmutable x user │ │   validado + Auth    │ │ - Leer: Admin o  │  │
│  │                        │ │ - Meta: Solo Admin   │ │   autor del log  │  │
│  └────────────────────────┘ └──────────────────────┘ └──────────────────┘  │
└────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

1. **Perfil de Usuario (`/users/{uid}`)**:
   - Documento indexado estrictamente por `request.auth.uid`.
   - Campos estandarizados: `uid` (string), `usuario` (email en minúsculas), `nombre` (string, máx. 120 caracteres), `rol` y `role` sincronizados (`'Operador de Bodega'`, `'Supervisora de Operaciones'`, `'Coordinador de Despachos'`, o `'admin'` asignable solo por administrador), `metodo` (`'google'` | `'email'`), `activo` (boolean), `createdAt` (ISO string).
2. **Estado Consolidado de Planta (`/wms_data/general`)**:
   - `stock`: Mapa `{ [sku: string]: number }` con cantidades >= 0 por SKU.
   - `movimientos`: Lista acotada a los 500 movimientos más recientes (`id`, `fecha`, `hora`, `tipo`, `sku`, `lote`, `descripcion`, `cantidad`, `paquetes`, `destinoONota`, `documento`, `usuarioEmail`, `usuarioNombre`).
   - `metasQuincenales`: Mapa `{ [quincenaKey: string]: number }` editable exclusivamente por el administrador (`isAdmin()`).
   - `updatedAt`: Marca de tiempo ISO de la última transacción.
3. **Bitácora de Auditoría (`/auditoria/{auditId}`)**:
   - Registros inmutables (`allow update, delete: if false;`).
   - En la creación (`allow create`), la regla exige que `request.resource.data.usuarioEmail == request.auth.token.email` y valida longitudes máximas de `detalle` y `tipoAccion`.
   - En la lectura (`allow get, list`), se restringe a `isAdmin() || resource.data.usuarioEmail == request.auth.token.email`, permitiendo que el panel lateral del operador muestre sus propias últimas 5 acciones sin exponer la actividad global de otros usuarios.

### Interactive Component & State Mapping

- **Sincronización de Sesión (`onAuthStateChanged`)**:
  - Al montar la aplicación, se elimina la lectura directa no verificada de `localStorage` para determinar `isAdminUser`.
  - Cuando Firebase Auth confirma el usuario activo, se consulta `/users/{uid}`. Si el usuario está activo, se hidrata `userSession` con el rol real almacenado en Firestore. Si `onAuthStateChanged` devuelve `null`, se limpia inmediatamente `userSession` y cualquier caché local.
- **Transacciones de Inventario (`ejecutarIngresoStock`, `handleRegistrarEntrega`, `handleEliminarMovimiento`)**:
  - Validan que `auth.currentUser` esté presente antes de iniciar la transacción.
  - Aplican `.slice(0, 500)` sobre el arreglo de `movimientos` dentro de `runTransaction` para garantizar que el tamaño del documento nunca supere el límite de Firestore.
  - En caso de error de permisos o red, invocan `handleFirestoreError` con el contexto estructurado y muestran un toast de error claro en la interfaz.
- **Sistema de Notificaciones y Confirmación In-App**:
  - Se incorpora un estado de notificación (`appToast: { type: 'success' | 'error' | 'warning' | 'info', message: string } | null`) y un modal de confirmación reutilizable (`confirmDialog: { title: string, message: string, onConfirm: () => void } | null`) para reemplazar todas las llamadas a `alert()` y `confirm()`, incluyendo la reversión de movimientos y la actualización de metas quincenales.
