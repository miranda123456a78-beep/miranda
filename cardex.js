// Elementos del DOM
const cardexProducto = document.getElementById('cardex-producto');
const cardexFechaInicio = document.getElementById('cardex-fecha-inicio');
const cardexFechaFin = document.getElementById('cardex-fecha-fin');
const generarCardexBtn = document.getElementById('generar-cardex-btn');
const cardexResultados = document.getElementById('cardex-resultados');

// Función para cargar los productos para el select de cardex
async function loadProductosForCardex() {
    try {
        const { data, error } = await supabase
            .from('productos')
            .select('*')
            .order('nombre');
        
        if (error) {
            throw error;
        }
        
        // Limpiar el select
        cardexProducto.innerHTML = '<option value="">Seleccione un producto</option>';
        
        // Agregar cada producto como opción
        data.forEach(producto => {
            const option = document.createElement('option');
            option.value = producto.id;
            option.textContent = producto.nombre;
            cardexProducto.appendChild(option);
        });
    } catch (error) {
        console.error('Error al cargar productos:', error.message);
        showNotification('Error al cargar productos', 'error');
    }
}

// Función para generar el cardex
async function generarCardex() {
    const productoId = cardexProducto.value;
    const inicio = cardexFechaInicio.value;
    const fin = cardexFechaFin.value;
    
    if (!productoId) {
        showNotification('Debe seleccionar un producto', 'warning');
        return;
    }
    
    if (!inicio || !fin) {
        showNotification('Debe seleccionar un rango de fechas', 'warning');
        return;
    }
    
    try {
        console.log('Generando cardex...');
        showLoading('cardex-resultados');
        
        // Obtener los datos del producto
        const { data: producto, error: productoError } = await supabase
            .from('productos')
            .select('*')
            .eq('id', productoId)
            .single();
        
        if (productoError) {
            throw productoError;
        }
        
        // Obtener los movimientos de inventario del producto en el rango de fechas
        const { data: movimientos, error: movimientosError } = await supabase
            .from('inventario')
            .select('*')
            .eq('producto_id', productoId)
            .gte('fecha', `${inicio}T00:00:00`)
            .lte('fecha', `${fin}T23:59:59`)
            .order('fecha', { ascending: true });
        
        if (movimientosError) {
            throw movimientosError;
        }
        
        console.log('Datos del cardex:', { producto, movimientos });
        
        // Calcular el stock inicial antes del período
        let stockInicial = producto.stock || 0;
        
        // Restar las entradas y sumar las salidas del período para obtener el stock inicial
        for (const movimiento of movimientos) {
            if (movimiento.tipo === 'entrada') {
                stockInicial -= movimiento.cantidad;
            } else {
                stockInicial += movimiento.cantidad;
            }
        }
        
        // Mostrar los resultados
        showCardexResultados(producto, stockInicial, movimientos);
    } catch (error) {
        console.error('Error al generar cardex:', error.message);
        showNotification('Error al generar cardex', 'error');
        showError('cardex-resultados', 'Error al generar el cardex');
    }
}

// Función para mostrar los resultados del cardex
function showCardexResultados(producto, stockInicial, movimientos) {
    // Limpiar los resultados anteriores
    const cardexResultados = document.getElementById('cardex-resultados');
    if (!cardexResultados) {
        console.error('No se encontró el contenedor de resultados de cardex');
        return;
    }
    
    cardexResultados.innerHTML = '';
    
    // Crear el título
    const titleElement = document.createElement('h3');
    titleElement.textContent = `Cardex de ${producto.nombre}`;
    cardexResultados.appendChild(titleElement);
    
    if (movimientos.length === 0) {
        const noDataElement = document.createElement('div');
        noDataElement.className = 'no-data-container';
        noDataElement.innerHTML = `
            <i class="fas fa-clipboard-list fa-3x"></i>
            <p>No hay movimientos en el período seleccionado</p>
        `;
        cardexResultados.appendChild(noDataElement);
        return;
    }
    
    // Crear la tabla
    const table = document.createElement('table');
    table.className = 'cardex-tabla';
    
    // Crear el encabezado
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    
    const headers = ['Fecha', 'Tipo', 'Entrada', 'Salida', 'Saldo'];
    headers.forEach(header => {
        const th = document.createElement('th');
        th.textContent = header;
        headerRow.appendChild(th);
    });
    
    thead.appendChild(headerRow);
    table.appendChild(thead);
    
    // Crear el cuerpo
    const tbody = document.createElement('tbody');
    
    // Agregar la fila de stock inicial
    const initialRow = document.createElement('tr');
    initialRow.innerHTML = `
        <td>${formatDate(new Date().toISOString())}</td>
        <td>Stock Inicial</td>
        <td>-</td>
        <td>-</td>
        <td>${stockInicial}</td>
    `;
    tbody.appendChild(initialRow);
    
    // Variables para calcular el saldo
    let saldo = stockInicial;
    
    // Agregar los movimientos
    movimientos.forEach(movimiento => {
        const row = document.createElement('tr');
        
        // Actualizar el saldo
        if (movimiento.tipo === 'entrada') {
            saldo += movimiento.cantidad;
        } else {
            saldo -= movimiento.cantidad;
        }
        
        row.innerHTML = `
            <td>${formatDate(movimiento.fecha)}</td>
            <td>${movimiento.motivo}</td>
            <td>${movimiento.tipo === 'entrada' ? movimiento.cantidad : '-'}</td>
            <td>${movimiento.tipo === 'salida' ? movimiento.cantidad : '-'}</td>
            <td>${saldo}</td>
        `;
        
        tbody.appendChild(row);
    });
    
    // Agregar la fila de stock final
    const finalRow = document.createElement('tr');
    finalRow.style.fontWeight = 'bold';
    finalRow.innerHTML = `
        <td>${formatDate(new Date().toISOString())}</td>
        <td>Stock Final</td>
        <td>-</td>
        <td>-</td>
        <td>${saldo}</td>
    `;
    tbody.appendChild(finalRow);
    
    table.appendChild(tbody);
    cardexResultados.appendChild(table);
    
    // Agregar botón para exportar a CSV
    const exportBtn = document.createElement('button');
    exportBtn.className = 'btn btn-orange';
    exportBtn.textContent = 'Exportar a CSV';
    exportBtn.style.marginTop = '1rem';
    exportBtn.addEventListener('click', () => {
        exportCardexToCSV(producto, stockInicial, movimientos, saldo);
    });
    
    cardexResultados.appendChild(exportBtn);
    
    console.log('Cardex renderizado correctamente');
}

// Función para exportar el cardex a CSV
function exportCardexToCSV(producto, stockInicial, movimientos, stockFinal) {
    let csv = '\ufeff'; // BOM para UTF-8
    
    // Agregar el título
    csv += `Cardex de ${producto.nombre}\n\n`;
    
    // Agregar las columnas
    csv += 'Fecha,Tipo,Entrada,Salida,Saldo\n';
    
    // Agregar el stock inicial
    csv += `${formatDate(new Date().toISOString())},Stock Inicial,-,-,${stockInicial}\n`;
    
    // Agregar los movimientos
    let saldo = stockInicial;
    
    movimientos.forEach(movimiento => {
        // Actualizar el saldo
        if (movimiento.tipo === 'entrada') {
            saldo += movimiento.cantidad;
        } else {
            saldo -= movimiento.cantidad;
        }
        
        csv += `${formatDate(movimiento.fecha)},"${movimiento.motivo}",`;
        csv += `${movimiento.tipo === 'entrada' ? movimiento.cantidad : '-'},`;
        csv += `${movimiento.tipo === 'salida' ? movimiento.cantidad : '-'},`;
        csv += `${saldo}\n`;
    });
    
    // Agregar el stock final
    csv += `${formatDate(new Date().toISOString())},Stock Final,-,-,${stockFinal}\n`;
    
    // Crear un blob y descargar el archivo
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Cardex_${producto.nombre.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Event Listeners
generarCardexBtn.addEventListener('click', generarCardex);

// Establecer fechas por defecto (últimos 30 días)
document.addEventListener('DOMContentLoaded', () => {
    const today = new Date();
    const lastMonth = new Date(today);
    lastMonth.setDate(today.getDate() - 30);
    
    cardexFechaFin.value = today.toISOString().split('T')[0];
    cardexFechaInicio.value = lastMonth.toISOString().split('T')[0];
});