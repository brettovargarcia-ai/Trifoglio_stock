import re

with open('app/page.tsx', 'r') as f:
    content = f.read()

# 1. Replace handleRegistrarEntrega
# Let's find from `const handleRegistrarEntrega = ` to `  const handleEliminarMovimiento = `
start = content.find("  const handleRegistrarEntrega = ")
end = content.find("  // ── ELIMINAR / REVERTIR MOVIMIENTO ──")

if start != -1 and end != -1:
    orig = content[start:end]
    new_func = """  const handleRegistrarEntrega = async (e: React.FormEvent) => {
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
  };

"""
    content = content[:start] + new_func + content[end:]


# 2. Replace handleEliminarMovimiento
start2 = content.find("  const handleEliminarMovimiento = ")
end2 = content.find("  // ── FILTROS Y HISTÓRICO ──")

if start2 != -1 and end2 != -1:
    new_func2 = """  const handleEliminarMovimiento = async (mov: Movimiento) => {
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
  };

"""
    content = content[:start2] + new_func2 + content[end2:]

with open('app/page.tsx', 'w') as f:
    f.write(content)

