// Elementos del DOM
const cajaEstado = document.getElementById('caja-estado');
const abrirCajaBtn = document.getElementById('abrir-caja-btn');
const cerrarCajaBtn = document.getElementById('cerrar-caja-btn');
const agregarMovimientoCajaBtn = document.getElementById('agregar-movimiento-caja-btn');
const cajaMovimientosLista = document.getElementById('caja-movimientos-lista');

// Variable para almacenar la caja actual
let currentCaja = null;

// Función para cargar el estado de la caja
async function loadCajaStatus() {
    try {
        console.log('Cargando estado de caja...');
        showLoading('caja-estado');
        
        // Obtener la caja abierta actual
        const { data: caja, error } = await supabase
            .from('caja')
            .select('*')
            .eq('estado', 'abierta')
            .single();
        
        if (error && error.code !== 'PGRST116') {
            throw error;
        }
        
        console.log('Estado de caja cargado:', caja);
        
        currentCaja = caja;
        
        // Mostrar el estado de la caja
        showCajaStatus(caja);
        
        // Actualizar los botones
        if (caja) {
            abrirCajaBtn.style.display = 'none';
            cerrarCajaBtn.style.display = 'inline-block';
            agregarMovimientoCajaBtn.style.display = 'inline-block';
        } else {
            abrirCajaBtn.style.display = 'inline-block';
            cerrarCajaBtn.style.display = 'none';
            agregarMovimientoCajaBtn.style.display = 'none';
        }
        
        console.log('Estado de caja renderizado correctamente');
    } catch (error) {
        console.error('Error al cargar estado de caja:', error.message);
        showNotification('Error al cargar estado de caja', 'error');
        showError('caja-estado', 'Error al cargar el estado de la caja');
    }
}

// Función para mostrar el estado de la caja
function showCajaStatus(caja) {
    cajaEstado.innerHTML = '';
    
    const title = document.createElement('h3');
    title.textContent = caja ? 'Caja Abierta' : 'Caja Cerrada';
    cajaEstado.appendChild(title);
    
    const info = document.createElement('div');
    info.className = 'caja-info';
    
    if (caja) {
        // Calcular totales automáticamente
        calcularTotalesCaja(caja.id).then(totales => {
            info.innerHTML = `
                <div class="caja-info-item">
                    <p>Fecha de Apertura</p>
                    <h4>${formatDate(caja.apertura)}</h4>
                </div>
                <div class="caja-info-item">
                    <p>Monto Inicial</p>
                    <h4>${formatCurrency(caja.monto_inicial)}</h4>
                </div>
                <div class="caja-info-item">
                    <p>Total Ventas</p>
                    <h4>${formatCurrency(totales.totalVentas)}</h4>
                </div>
                <div class="caja-info-item">
                    <p>Total Ingresos</p>
                    <h4>${formatCurrency(totales.totalIngresos)}</h4>
                </div>
                <div class="caja-info-item">
                    <p>Total Egresos</p>
                    <h4>${formatCurrency(totales.totalEgresos)}</h4>
                </div>
                <div class="caja-info-item">
                    <p>Monto Actual</p>
                    <h4>${formatCurrency(totales.montoActual)}</h4>
                </div>
                <div class="caja-info-item">
                    <p>Usuario</p>
                    <h4>${localStorage.getItem('userRole')}</h4>
                </div>
            `;
        });
    } else {
        info.innerHTML = `
            <div class="caja-info-item">
                <p>Estado</p>
                <h4>Caja Cerrada</h4>
            </div>
        `;
    }
    
    cajaEstado.appendChild(info);
}

// Función para calcular totales de la caja
async function calcularTotalesCaja(cajaId) {
    try {
        console.log('Calculando totales para caja:', cajaId);
        
        // Valores iniciales
        let totalVentas = 0;
        let totalIngresos = 0;
        let totalEgresos = 0;
        
        // Obtener todos los movimientos de la caja
        const { data: movimientos, error } = await supabase
            .from('movimientos_caja')
            .select('*')
            .eq('caja_id', cajaId);
        
        if (error) {
            throw error;
        }
        
        console.log('Movimientos de caja:', movimientos);
        
        // Calcular totales
        movimientos.forEach(movimiento => {
            if (movimiento.tipo === 'ingreso') {
                // Verificar si es una venta (contiene "Venta" en el concepto)
                if (movimiento.concepto.includes('Venta')) {
                    totalVentas += movimiento.monto;
                } else {
                    totalIngresos += movimiento.monto;
                }
            } else if (movimiento.tipo === 'egreso') {
                totalEgresos += movimiento.monto;
            }
        });
        
        // Calcular monto actual
        const montoActual = currentCaja.monto_inicial + totalIngresos - totalEgresos;
        
        console.log('Totales calculados:', {
            totalVentas,
            totalIngresos,
            totalEgresos,
            montoActual
        });
        
        return {
            totalVentas,
            totalIngresos,
            totalEgresos,
            montoActual
        };
    } catch (error) {
        console.error('Error al calcular totales de caja:', error.message);
        return {
            totalVentas: 0,
            totalIngresos: 0,
            totalEgresos: 0,
            montoActual: currentCaja ? currentCaja.monto_inicial : 0
        };
    }
}

// Función para cargar los movimientos de caja
async function loadCajaMovimientos() {
    try {
        console.log('Cargando movimientos de caja...');
        showLoading('caja-movimientos-lista');
        
        let query = supabase.from('movimientos_caja').select('*');
        
        // Si hay una caja abierta, filtrar por esa caja
        if (currentCaja) {
            query = query.eq('caja_id', currentCaja.id);
        }
        
        const { data, error } = await query.order('fecha', { ascending: false });
        
        if (error) {
            throw error;
        }
        
        console.log('Movimientos de caja cargados:', data);
        
        const cajaMovimientosLista = document.getElementById('caja-movimientos-lista');
        if (!cajaMovimientosLista) {
            console.error('No se encontró el contenedor de movimientos de caja');
            return;
        }
        
        // Limpiar la lista de movimientos
        cajaMovimientosLista.innerHTML = '';
        
        if (data.length === 0) {
            showNoData('caja-movimientos-lista', 'No hay movimientos de caja');
            return;
        }
        
        // Renderizar cada movimiento
        data.forEach(movimiento => {
            const movimientoItem = document.createElement('div');
            movimientoItem.className = 'caja-movimiento-item';
            
            const tipoClass = movimiento.tipo === 'ingreso' ? 'ingreso' : 'egreso';
            
            movimientoItem.innerHTML = `
                <div>
                    <p><strong>${movimiento.concepto}</strong></p>
                    <p>${formatDate(movimiento.fecha)}</p>
                </div>
                <div class="${tipoClass}">
                    ${movimiento.tipo === 'ingreso' ? '+' : '-'}${formatCurrency(movimiento.monto)}
                </div>
            `;
            
            cajaMovimientosLista.appendChild(movimientoItem);
        });
        
        console.log('Movimientos de caja renderizados correctamente');
    } catch (error) {
        console.error('Error al cargar movimientos de caja:', error.message);
        showNotification('Error al cargar movimientos de caja', 'error');
        showError('caja-movimientos-lista', 'Error al cargar los movimientos de caja');
    }
}

// Función para abrir la caja
function showAbrirCajaModal() {
    const modalContent = `
        <form id="abrir-caja-form">
            <div class="form-group">
                <label for="monto-inicial">Monto Inicial</label>
                <input type="number" id="monto-inicial" step="0.01" min="0" required>
            </div>
            <div class="form-group">
                <button type="submit" class="btn btn-orange btn-block">Abrir Caja</button>
            </div>
        </form>
    `;
    
    const modal = createModal('Abrir Caja', modalContent);
    
    // Agregar event listener al formulario
    document.getElementById('abrir-caja-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const montoInicial = parseFloat(document.getElementById('monto-inicial').value);
        const userId = localStorage.getItem('userId');
        
        try {
            const { data, error } = await supabase
                .from('caja')
                .insert({
                    usuario_id: userId,
                    monto_inicial: montoInicial,
                    estado: 'abierta'
                })
                .select()
                .single();
            
            if (error) {
                throw error;
            }
            
            // Cerrar el modal
            modal.style.display = 'none';
            
            // Recargar el estado de la caja
            await loadCajaStatus();
            
            showNotification('Caja abierta exitosamente', 'success');
        } catch (error) {
            console.error('Error al abrir caja:', error.message);
            showNotification('Error al abrir caja', 'error');
        }
    });
}

// Función para cerrar la caja
async function cerrarCaja() {
    if (!currentCaja) {
        showNotification('No hay una caja abierta', 'warning');
        return;
    }
    
    try {
        // Calcular el monto final
        let montoFinal = currentCaja.monto_inicial;
        
        // Obtener los movimientos de la caja
        const { data: movimientos, error: movimientosError } = await supabase
            .from('movimientos_caja')
            .select('*')
            .eq('caja_id', currentCaja.id);
        
        if (movimientosError) {
            throw movimientosError;
        }
        
        // Sumar los ingresos y restar los egresos
        movimientos.forEach(movimiento => {
            if (movimiento.tipo === 'ingreso') {
                montoFinal += movimiento.monto;
            } else {
                montoFinal -= movimiento.monto;
            }
        });
        
        // Actualizar la caja
        const { error: updateError } = await supabase
            .from('caja')
            .update({
                monto_final: montoFinal,
                estado: 'cerrada',
                cierre: new Date().toISOString()
            })
            .eq('id', currentCaja.id);
        
        if (updateError) {
            throw updateError;
        }
        
        // Recargar el estado de la caja
        await loadCajaStatus();
        
        // Recargar los movimientos
        await loadCajaMovimientos();
        
        showNotification('Caja cerrada exitosamente', 'success');
    } catch (error) {
        console.error('Error al cerrar caja:', error.message);
        showNotification('Error al cerrar caja', 'error');
    }
}

// Función para agregar un movimiento de caja
function showAgregarMovimientoCajaModal() {
    if (!currentCaja) {
        showNotification('No hay una caja abierta', 'warning');
        return;
    }
    
    const modalContent = `
        <form id="agregar-movimiento-caja-form">
            <div class="form-group">
                <label for="movimiento-caja-tipo">Tipo</label>
                <select id="movimiento-caja-tipo" required>
                    <option value="ingreso">Ingreso</option>
                    <option value="egreso">Egreso</option>
                </select>
            </div>
            <div class="form-group">
                <label for="movimiento-caja-monto">Monto</label>
                <input type="number" id="movimiento-caja-monto" step="0.01" min="0" required>
            </div>
            <div class="form-group">
                <label for="movimiento-caja-concepto">Concepto</label>
                <input type="text" id="movimiento-caja-concepto" required>
            </div>
            <div class="form-group">
                <button type="submit" class="btn btn-orange btn-block">Agregar Movimiento</button>
            </div>
        </form>
    `;
    
    const modal = createModal('Agregar Movimiento de Caja', modalContent);
    
    // Agregar event listener al formulario
    document.getElementById('agregar-movimiento-caja-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const tipo = document.getElementById('movimiento-caja-tipo').value;
        const monto = parseFloat(document.getElementById('movimiento-caja-monto').value);
        const concepto = document.getElementById('movimiento-caja-concepto').value;
        
        try {
            const { data, error } = await supabase
                .from('movimientos_caja')
                .insert({
                    caja_id: currentCaja.id,
                    tipo,
                    monto,
                    concepto
                })
                .select();
            
            if (error) {
                throw error;
            }
            
            // Cerrar el modal
            modal.style.display = 'none';
            
            // Recargar los movimientos
            await loadCajaMovimientos();
            
            // Actualizar el estado de la caja para mostrar los nuevos totales
            await loadCajaStatus();
            
            showNotification('Movimiento agregado exitosamente', 'success');
        } catch (error) {
            console.error('Error al agregar movimiento de caja:', error.message);
            showNotification('Error al agregar movimiento de caja', 'error');
        }
    });
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    const abrirCajaBtn = document.getElementById('abrir-caja-btn');
    const cerrarCajaBtn = document.getElementById('cerrar-caja-btn');
    const agregarMovimientoCajaBtn = document.getElementById('agregar-movimiento-caja-btn');
    
    if (abrirCajaBtn) {
        abrirCajaBtn.addEventListener('click', showAbrirCajaModal);
    }
    
    if (cerrarCajaBtn) {
        cerrarCajaBtn.addEventListener('click', cerrarCaja);
    }
    
    if (agregarMovimientoCajaBtn) {
        agregarMovimientoCajaBtn.addEventListener('click', showAgregarMovimientoCajaModal);
    }
});