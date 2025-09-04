// Elementos del DOM
const reporteTipo = document.getElementById('reporte-tipo');
const fechaInicio = document.getElementById('fecha-inicio');
const fechaFin = document.getElementById('fecha-fin');
const generarReporteBtn = document.getElementById('generar-reporte-btn');
const reporteResultados = document.getElementById('reporte-resultados');

// Función para generar un reporte
async function generarReporte() {
    const tipo = reporteTipo.value;
    const inicio = fechaInicio.value;
    const fin = fechaFin.value;
    
    if (!inicio || !fin) {
        showNotification('Debe seleccionar un rango de fechas', 'warning');
        return;
    }
    
    try {
        console.log(`Generando reporte de ${tipo}...`);
        showLoading('reporte-resultados');
        
        let data = [];
        let columns = [];
        let title = '';
        
        switch (tipo) {
            case 'ventas':
                title = 'Reporte de Ventas';
                columns = ['ID', 'Mesa', 'Fecha', 'Productos', 'Total', 'Estado'];
                data = await getVentasReport(inicio, fin);
                break;
            case 'ingresos':
                title = 'Reporte de Ingresos';
                columns = ['ID', 'Concepto', 'Monto', 'Fecha'];
                data = await getIngresosReport(inicio, fin);
                break;
            case 'egresos':
                title = 'Reporte de Egresos';
                columns = ['ID', 'Concepto', 'Monto', 'Fecha'];
                data = await getEgresosReport(inicio, fin);
                break;
        }
        
        console.log('Datos del reporte:', data);
        
        // Mostrar los resultados
        showReporteResultados(title, columns, data);
    } catch (error) {
        console.error('Error al generar reporte:', error.message);
        showNotification('Error al generar reporte: ' + error.message, 'error');
        showError('reporte-resultados', 'Error al generar el reporte: ' + error.message);
    }
}

// Función para obtener el reporte de ventas
async function getVentasReport(inicio, fin) {
    try {
        console.log('Obteniendo reporte de ventas desde', inicio, 'hasta', fin);
        
        // Formatear las fechas correctamente
        const fechaInicioFormateada = new Date(inicio).toISOString();
        const fechaFinFormateada = new Date(fin);
        fechaFinFormateada.setHours(23, 59, 59, 999); // Final del día
        const fechaFinFormateadaISO = fechaFinFormateada.toISOString();
        
        console.log('Fechas formateadas:', {
            inicio: fechaInicioFormateada,
            fin: fechaFinFormateadaISO
        });
        
        // Obtener los pedidos en el rango de fechas
        const { data: pedidos, error } = await supabase
            .from('pedidos')
            .select(`
                id,
                mesa_id,
                created_at,
                total,
                estado
            `)
            .gte('created_at', fechaInicioFormateada)
            .lte('created_at', fechaFinFormateadaISO)
            .order('created_at', { ascending: false });
        
        if (error) {
            console.error('Error al obtener pedidos:', error);
            throw error;
        }
        
        console.log('Pedidos obtenidos:', pedidos);
        
        if (!pedidos || pedidos.length === 0) {
            console.log('No se encontraron pedidos en el rango de fechas');
            return [];
        }
        
        // Obtener información de las mesas
        const mesaIds = pedidos.map(p => p.mesa_id);
        const { data: mesas, error: mesasError } = await supabase
            .from('mesas')
            .select('id, nombre')
            .in('id', mesaIds);
        
        if (mesasError) {
            console.error('Error al obtener mesas:', mesasError);
            throw mesasError;
        }
        
        console.log('Mesas obtenidas:', mesas);
        
        // Crear un mapa de mesas para acceso rápido
        const mesasMap = {};
        mesas.forEach(mesa => {
            mesasMap[mesa.id] = mesa.nombre;
        });
        
        // Para cada pedido, obtener los productos vendidos
        const reporteData = [];
        
        for (const pedido of pedidos) {
            console.log('Procesando pedido:', pedido.id);
            
            // Obtener los productos del pedido
            const { data: productos, error: productosError } = await supabase
                .from('pedido_productos')
                .select(`
                    id,
                    producto_id,
                    cantidad,
                    precio_unitario
                `)
                .eq('pedido_id', pedido.id);
            
            if (productosError) {
                console.error('Error al obtener productos del pedido', pedido.id, ':', productosError);
                throw productosError;
            }
            
            console.log('Productos del pedido', pedido.id, ':', productos);
            
            // Obtener información de los productos
            const productoIds = productos.map(p => p.producto_id);
            const { data: productosInfo, error: productosInfoError } = await supabase
                .from('productos')
                .select('id, nombre')
                .in('id', productoIds);
            
            if (productosInfoError) {
                console.error('Error al obtener información de productos:', productosInfoError);
                throw productosInfoError;
            }
            
            console.log('Información de productos obtenida:', productosInfo);
            
            // Crear un mapa de productos para acceso rápido
            const productosMap = {};
            productosInfo.forEach(producto => {
                productosMap[producto.id] = producto.nombre;
            });
            
            // Formatear los productos vendidos
            let productosVendidos = 'Sin productos';
            if (productos && productos.length > 0) {
                productosVendidos = productos.map(p => 
                    `${productosMap[p.producto_id]} (x${p.cantidad})`
                ).join(', ');
            }
            
            reporteData.push([
                pedido.id,
                mesasMap[pedido.mesa_id] || 'N/A',
                formatDate(pedido.created_at),
                productosVendidos,
                formatCurrency(pedido.total),
                pedido.estado
            ]);
        }
        
        console.log('Reporte de ventas generado:', reporteData);
        return reporteData;
    } catch (error) {
        console.error('Error al obtener reporte de ventas:', error.message);
        throw error;
    }
}

// Función para obtener el reporte de ingresos
async function getIngresosReport(inicio, fin) {
    try {
        console.log('Obteniendo reporte de ingresos desde', inicio, 'hasta', fin);
        
        // Formatear las fechas correctamente
        const fechaInicioFormateada = new Date(inicio).toISOString();
        const fechaFinFormateada = new Date(fin);
        fechaFinFormateada.setHours(23, 59, 59, 999); // Final del día
        const fechaFinFormateadaISO = fechaFinFormateada.toISOString();
        
        // Obtener los movimientos de caja de tipo ingreso en el rango de fechas
        const { data: movimientos, error } = await supabase
            .from('movimientos_caja')
            .select('*')
            .eq('tipo', 'ingreso')
            .gte('fecha', fechaInicioFormateada)
            .lte('fecha', fechaFinFormateadaISO)
            .order('fecha', { ascending: false });
        
        if (error) {
            console.error('Error al obtener movimientos de ingresos:', error);
            throw error;
        }
        
        console.log('Movimientos de ingresos obtenidos:', movimientos);
        
        if (!movimientos || movimientos.length === 0) {
            console.log('No se encontraron movimientos de ingresos en el rango de fechas');
            return [];
        }
        
        // Formatear los datos
        const reporteData = movimientos.map(movimiento => [
            movimiento.id,
            movimiento.concepto,
            formatCurrency(movimiento.monto),
            formatDate(movimiento.fecha)
        ]);
        
        console.log('Reporte de ingresos generado:', reporteData);
        return reporteData;
    } catch (error) {
        console.error('Error al obtener reporte de ingresos:', error.message);
        throw error;
    }
}

// Función para obtener el reporte de egresos
async function getEgresosReport(inicio, fin) {
    try {
        console.log('Obteniendo reporte de egresos desde', inicio, 'hasta', fin);
        
        // Formatear las fechas correctamente
        const fechaInicioFormateada = new Date(inicio).toISOString();
        const fechaFinFormateada = new Date(fin);
        fechaFinFormateada.setHours(23, 59, 59, 999); // Final del día
        const fechaFinFormateadaISO = fechaFinFormateada.toISOString();
        
        // Obtener los movimientos de caja de tipo egreso en el rango de fechas
        const { data: movimientos, error } = await supabase
            .from('movimientos_caja')
            .select('*')
            .eq('tipo', 'egreso')
            .gte('fecha', fechaInicioFormateada)
            .lte('fecha', fechaFinFormateadaISO)
            .order('fecha', { ascending: false });
        
        if (error) {
            console.error('Error al obtener movimientos de egresos:', error);
            throw error;
        }
        
        console.log('Movimientos de egresos obtenidos:', movimientos);
        
        if (!movimientos || movimientos.length === 0) {
            console.log('No se encontraron movimientos de egresos en el rango de fechas');
            return [];
        }
        
        // Formatear los datos
        const reporteData = movimientos.map(movimiento => [
            movimiento.id,
            movimiento.concepto,
            formatCurrency(movimiento.monto),
            formatDate(movimiento.fecha)
        ]);
        
        console.log('Reporte de egresos generado:', reporteData);
        return reporteData;
    } catch (error) {
        console.error('Error al obtener reporte de egresos:', error.message);
        throw error;
    }
}

// Función para mostrar los resultados del reporte
function showReporteResultados(title, columns, data) {
    console.log('Mostrando resultados del reporte:', title);
    
    // Limpiar los resultados anteriores
    const reporteResultados = document.getElementById('reporte-resultados');
    if (!reporteResultados) {
        console.error('No se encontró el contenedor de resultados de reporte');
        return;
    }
    
    reporteResultados.innerHTML = '';
    
    // Crear el título
    const titleElement = document.createElement('h3');
    titleElement.textContent = title;
    titleElement.style.marginBottom = '20px';
    reporteResultados.appendChild(titleElement);
    
    if (!data || data.length === 0) {
        console.log('No hay datos para mostrar en el reporte');
        const noDataElement = document.createElement('div');
        noDataElement.className = 'no-data-container';
        noDataElement.innerHTML = `
            <i class="fas fa-chart-line fa-3x"></i>
            <p>No hay datos para mostrar en el período seleccionado</p>
        `;
        reporteResultados.appendChild(noDataElement);
        return;
    }
    
    console.log('Datos a mostrar:', data);
    
    // Crear la tabla
    const table = document.createElement('table');
    table.className = 'reporte-tabla';
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';
    
    // Crear el encabezado
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    headerRow.style.backgroundColor = '#333';
    headerRow.style.color = 'white';
    
    columns.forEach(column => {
        const th = document.createElement('th');
        th.textContent = column;
        th.style.padding = '10px';
        th.style.textAlign = 'left';
        headerRow.appendChild(th);
    });
    
    thead.appendChild(headerRow);
    table.appendChild(thead);
    
    // Crear el cuerpo
    const tbody = document.createElement('tbody');
    
    data.forEach((rowData, index) => {
        console.log(`Fila ${index}:`, rowData);
        const row = document.createElement('tr');
        row.style.borderBottom = '1px solid #ddd';
        
        rowData.forEach((cellData, cellIndex) => {
            const cell = document.createElement('td');
            cell.textContent = cellData || '';
            cell.style.padding = '10px';
            row.appendChild(cell);
        });
        
        tbody.appendChild(row);
    });
    
    // Agregar fila de totales si es un reporte de ventas
    if (title === 'Reporte de Ventas') {
        console.log('Agregando fila de totales para el reporte de ventas');
        const totalRow = document.createElement('tr');
        totalRow.style.fontWeight = 'bold';
        totalRow.style.backgroundColor = 'rgba(255, 140, 0, 0.2)';
        
        // Calcular el total de ventas
        let totalVentas = 0;
        let totalPedidos = data.length;
        
        data.forEach(row => {
            // Extraer el monto total de la quinta columna (índice 4)
            if (row[4]) {
                const montoStr = row[4].replace(/[^\d]/g, '');
                const monto = parseInt(montoStr) || 0;
                totalVentas += monto;
                console.log(`Monto encontrado: ${row[4]}, convertido a: ${monto}`);
            }
        });
        
        console.log(`Total de ventas calculado: ${totalVentas}`);
        
        totalRow.innerHTML = `
            <td colspan="3" style="text-align: right; font-weight: bold;">TOTAL VENTAS:</td>
            <td>${totalPedidos} pedidos</td>
            <td style="font-weight: bold;">${formatCurrency(totalVentas)}</td>
            <td>-</td>
        `;
        
        tbody.appendChild(totalRow);
    }
    
    table.appendChild(tbody);
    reporteResultados.appendChild(table);
    
    // Agregar botón para exportar a CSV
    const exportBtn = document.createElement('button');
    exportBtn.className = 'btn btn-orange';
    exportBtn.textContent = 'Exportar a CSV';
    exportBtn.style.marginTop = '20px';
    exportBtn.style.padding = '10px 20px';
    exportBtn.addEventListener('click', () => {
        exportToCSV(title, columns, data);
    });
    
    reporteResultados.appendChild(exportBtn);
    
    console.log('Reporte renderizado correctamente');
}

// Función para exportar los datos a CSV
function exportToCSV(title, columns, data) {
    console.log('Exportando a CSV:', title);
    
    let csv = '\ufeff'; // BOM para UTF-8
    
    // Agregar el título
    csv += `${title}\n\n`;
    
    // Agregar las columnas
    csv += columns.join(',') + '\n';
    
    // Agregar los datos
    data.forEach(row => {
        csv += row.map(cell => `"${cell || ''}"`).join(',') + '\n';
    });
    
    console.log('Contenido CSV generado:', csv.substring(0, 200) + '...');
    
    // Crear un blob y descargar el archivo
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${title.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    console.log('Archivo CSV descargado');
}

// Event Listeners
generarReporteBtn.addEventListener('click', generarReporte);

// Establecer fechas por defecto (últimos 7 días)
document.addEventListener('DOMContentLoaded', () => {
    const today = new Date();
    const lastWeek = new Date(today);
    lastWeek.setDate(today.getDate() - 7);
    
    // Formatear fechas para el input date
    const formatDateForInput = (date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };
    
    fechaFin.value = formatDateForInput(today);
    fechaInicio.value = formatDateForInput(lastWeek);
    
    console.log('Fechas por defecto establecidas:', {
        inicio: fechaInicio.value,
        fin: fechaFin.value
    });
});