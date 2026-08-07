import re

with open('app/page.tsx', 'r') as f:
    content = f.read()

# Replace all occurrences of doc(db, 'stock', 'general') -> doc(db, 'wms_data', 'general')
content = content.replace("doc(db, 'stock', 'general')", "doc(db, 'wms_data', 'general')")
content = content.replace("'stock/general'", "'wms_data/general'")

# Rewrite guardarEnFirestore
orig_guardar = """  const guardarEnFirestore = async (
    nuevoStock?: Record<string, number>,
    nuevosMovs?: Movimiento[],
    nuevasAcciones?: AccionAuditoria[]
  ) => {
    try {
      const docRef = doc(db, 'wms_data', 'general');
      const payload: Record<string, any> = { updatedAt: new Date().toISOString() };
      if (nuevoStock !== undefined) payload.stock = nuevoStock;
      if (nuevosMovs !== undefined) payload.movimientos = nuevosMovs;
      if (nuevasAcciones !== undefined) payload.accionesAuditoria = nuevasAcciones;
      await setDoc(docRef, payload, { merge: true });
    } catch (err) {
      console.warn('Sync con Firestore:', err);
    }
  };"""

new_guardar = """  const guardarEnFirestore = async (
    nuevoStock?: Record<string, number>,
    nuevosMovs?: Movimiento[],
    nuevasAcciones?: AccionAuditoria[]
  ) => {
    try {
      const docRef = doc(db, 'wms_data', 'general');
      const payload: Record<string, any> = { updatedAt: new Date().toISOString() };
      if (nuevoStock !== undefined) payload.stock = nuevoStock;
      if (nuevosMovs !== undefined) payload.movimientos = nuevosMovs;
      if (nuevasAcciones !== undefined) payload.accionesAuditoria = nuevasAcciones;
      await setDoc(docRef, payload, { merge: true });
    } catch (err: any) {
      console.warn('Sync con Firestore:', err);
      alert(`Error al guardar en el servidor: ${err.message || 'Sin permisos o desconectado'}`);
    }
  };"""

content = content.replace(orig_guardar, new_guardar)

# We need to make sure `ejecutarIngresoStock` alerts properly
content = content.replace(
    "alert('Error al registrar la entrada. Intente nuevamente.');",
    "alert(`Error al guardar en el servidor: ${error.message || 'Sin permisos o desconectado'}`);"
)

# Refactor handleRegistrarEntrega to use runTransaction
orig_entrega = """  const handleRegistrarEntrega = (e: React.FormEvent) => {
    e.preventDefault();
    if (!salSku) {
      alert('Selecciona un SKU a entregar');
      return;
    }

    const val = parseInt(salCant, 10);
    if (isNaN(val) || val <= 0) {
      alert('Ingresa una cantidad válida mayor a 0');
      return;
    }

    if (val > stockDisponible) {
      alert(`⚠️ Cantidad supera el stock disponible. Disponible actualmente: ${stockDisponible} unidades`);
      return;
    }

    if (!destinoFinal) {
      alert('Ingresa un destino o cliente');
      return;
    }

    const nuevoMov: Movimiento = {
      id: getTimestampId(),
      fecha: salFecha || hoy(),
      hora: horaActual(),
      tipo: 'salida',
      sku: salSku,
      cantidad: val,
      destinoONota: destinoFinal,
      documento: salDoc.trim(),
      usuarioEmail: userSession?.usuario || auth.currentUser?.email || undefined,
      usuarioNombre: userSession?.nombre || undefined
    };

    const stockActualNum = stock[salSku] || 0;
    const nuevoStockVal = Math.max(0, stockActualNum - val);

    const nuevoStockObj = {
      ...stock,
      [salSku]: nuevoStockVal
    };
    const nuevosMovs = [nuevoMov, ...movimientos];

    setStock(nuevoStockObj);
    setMovimientos(nuevosMovs);
    guardarEnFirestore(nuevoStockObj, nuevosMovs);

    // Registrar en auditoría de acciones de usuario
    registrarAccionAuditoria('Despacho Generado', `SKU ${salSku}: -${val.toLocaleString()} un para ${destinoFinal}${salDoc ? ` (Doc: ${salDoc})` : ''}`, 'blue');

    setUltimoDespachoBanner({
      mov: nuevoMov,
      stockRestante: nuevoStockVal
    });

    setSalCant('');
    setSalDoc('');
    setSalDestinoCustom('');
  };"""

new_entrega = """  const handleRegistrarEntrega = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!salSku) {
      alert('Selecciona un SKU a entregar');
      return;
    }

    const val = parseInt(salCant, 10);
    if (isNaN(val) || val <= 0) {
      alert('Ingresa una cantidad válida mayor a 0');
      return;
    }

    if (!destinoFinal) {
      alert('Ingresa un destino o cliente');
      return;
    }

    const nuevoMov: Movimiento = {
      id: getTimestampId(),
      fecha: salFecha || hoy(),
      hora: horaActual(),
      tipo: 'salida',
      sku: salSku,
      cantidad: val,
      destinoONota: destinoFinal,
      documento: salDoc.trim(),
      usuarioEmail: userSession?.usuario || auth.currentUser?.email || undefined,
      usuarioNombre: userSession?.nombre || undefined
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
          throw new Error(`⚠️ Cantidad supera el stock disponible. Disponible actualmente: ${stockActualNum} unidades`);
        }
        
        const nuevoStockVal = Math.max(0, stockActualNum - val);
        const nuevoStockObj = {
          ...currentStock,
          [salSku]: nuevoStockVal
        };
        const nuevosMovs = [nuevoMov, ...currentMovs];
        
        transaction.set(docRef, {
          stock: nuevoStockObj,
          movimientos: nuevosMovs,
          updatedAt: new Date().toISOString()
        }, { merge: true });

        // Update UI optimistically after transaction setup
        // The real state update will happen via the onSnapshot listener
        setUltimoDespachoBanner({
          mov: nuevoMov,
          stockRestante: nuevoStockVal
        });
      });

      // Registrar en auditoría de acciones de usuario
      registrarAccionAuditoria('Despacho Generado', `SKU ${salSku}: -${val.toLocaleString()} un para ${destinoFinal}${salDoc ? ` (Doc: ${salDoc})` : ''}`, 'blue');

      setSalCant('');
      setSalDoc('');
      setSalDestinoCustom('');
    } catch (error: any) {
      console.error('Transaction failed:', error);
      alert(`Error al guardar en el servidor: ${error.message || 'Sin permisos o desconectado'}`);
    }
  };"""

content = content.replace(orig_entrega, new_entrega)

orig_eliminar = """  const handleEliminarMovimiento = (mov: Movimiento) => {
    if (!confirm(`¿Deseas revertir este movimiento de ${mov.tipo.toUpperCase()} (${mov.cantidad} unidades de ${mov.sku})?`)) {
      return;
    }

    const actual = stock[mov.sku] || 0;
    let nuevoVal = actual;

    if (mov.tipo === 'entrada') {
      nuevoVal = Math.max(0, actual - mov.cantidad);
    } else {
      nuevoVal = actual + mov.cantidad;
    }

    const nuevoStockObj = { ...stock, [mov.sku]: nuevoVal };
    const nuevosMovs = movimientos.filter(m => m.id !== mov.id);

    setStock(nuevoStockObj);
    setMovimientos(nuevosMovs);
    guardarEnFirestore(nuevoStockObj, nuevosMovs);

    // Registrar en auditoría de acciones de usuario
    registrarAccionAuditoria('Reversión', `Revertido ${mov.tipo.toUpperCase()} de ${mov.cantidad.toLocaleString()} un (SKU ${mov.sku})`, 'red');
  };"""

new_eliminar = """  const handleEliminarMovimiento = async (mov: Movimiento) => {
    if (!confirm(`¿Deseas revertir este movimiento de ${mov.tipo.toUpperCase()} (${mov.cantidad} unidades de ${mov.sku})?`)) {
      return;
    }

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

      // Registrar en auditoría de acciones de usuario
      registrarAccionAuditoria('Reversión', `Revertido ${mov.tipo.toUpperCase()} de ${mov.cantidad.toLocaleString()} un (SKU ${mov.sku})`, 'red');
    } catch (error: any) {
      console.error('Transaction failed:', error);
      alert(`Error al guardar en el servidor: ${error.message || 'Sin permisos o desconectado'}`);
    }
  };"""

content = content.replace(orig_eliminar, new_eliminar)

with open('app/page.tsx', 'w') as f:
    f.write(content)

