// Elementos del DOM
const mesasContainer = document.getElementById('mesas-container');
const mesaDetalle = document.getElementById('mesa-detalle');
const mesaDetalleTitulo = document.getElementById('mesa-detalle-titulo');
const cerrarDetalleMesaBtn = document.getElementById('cerrar-detalle-mesa');
const mesaPedidosLista = document.getElementById('mesa-pedidos-lista');
const productoSelect = document.getElementById('producto-select');
const cantidadInput = document.getElementById('cantidad-input');
const notasInput = document.getElementById('notas-input');
const agregarPedidoBtn = document.getElementById('agregar-pedido-btn');
const cobrarMesaBtn = document.getElementById('cobrar-mesa-btn');
const liberarMesaBtn = document.getElementById('liberar-mesa-btn');

// Variable para almacenar la mesa actual
let currentMesa = null;
let currentPedido = null;

// Función para cargar las mesas
async function loadMesas() {
    try {
        console.log('Cargando mesas...');
        showLoading('mesas-container');
        
        const { data, error } = await supabase
            .from('mesas')
            .select('*')
            .order('id');
        
        if (error) {
            throw error;
        }
        
        console.log('Mesas cargadas:', data);
        
        const mesasContainer = document.getElementById('mesas-container');
        if (!mesasContainer) {
            console.error('No se encontró el contenedor de mesas');
            return;
        }
        
        // Limpiar el contenedor de mesas
        mesasContainer.innerHTML = '';
        
        if (data.length === 0) {
            showNoData('mesas-container', 'No hay mesas disponibles');
            return;
        }
        
        // Renderizar cada mesa
        data.forEach(mesa => {
            const mesaElement = document.createElement('div');
            mesaElement.className = `mesa ${mesa.estado === 'ocupada' ? 'ocupada' : ''}`;
            mesaElement.style.backgroundColor = mesa.estado === 'ocupada' ? '#ff8c00' : '#000000';
            mesaElement.innerHTML = `
                <h3>${mesa.nombre}</h3>
                <p>${mesa.estado === 'ocupada' ? 'Ocupada' : 'Libre'}</p>
            `;
            
            // Agregar event listener para mostrar detalle de la mesa
            mesaElement.addEventListener('click', () => {
                showMesaDetalle(mesa);
            });
            
            mesasContainer.appendChild(mesaElement);
        });
        
        console.log('Mesas renderizadas correctamente');
    } catch (error) {
        console.error('Error al cargar mesas:', error.message);
        showNotification('Error al cargar mesas', 'error');
        showError('mesas-container', 'Error al cargar las mesas');
    }
}

// Función para mostrar el detalle de una mesa
async function showMesaDetalle(mesa) {
    currentMesa = mesa;
    
    // Actualizar el título del detalle
    mesaDetalleTitulo.textContent = mesa.nombre;
    
    // Mostrar el detalle de la mesa
    mesaDetalle.style.display = 'block';
    
    // Cargar los pedidos de la mesa
    await loadMesaPedidos(mesa.id);
    
    // Cargar los productos para el select
    await loadProductosForSelect();
}

// Función para cargar los pedidos de una mesa
async function loadMesaPedidos(mesaId) {
    try {
        // Buscar un pedido abierto para esta mesa
        const { data: pedido, error: pedidoError } = await supabase
            .from('pedidos')
            .select('*')
            .eq('mesa_id', mesaId)
            .eq('estado', 'abierto')
            .single();
        
        if (pedidoError && pedidoError.code !== 'PGRST116') {
            throw pedidoError;
        }
        
        currentPedido = pedido;
        
        if (!pedido) {
            // No hay pedido abierto
            mesaPedidosLista.innerHTML = '<p>No hay pedidos abiertos para esta mesa.</p>';
            return;
        }
        
        // Cargar los productos del pedido
        const { data: pedidoProductos, error: productosError } = await supabase
            .from('pedido_productos')
            .select(`
                *,
                producto:productos(*)
            `)
            .eq('pedido_id', pedido.id);
        
        if (productosError) {
            throw productosError;
        }
        
        // Limpiar la lista de pedidos
        mesaPedidosLista.innerHTML = '';
        
        if (pedidoProductos.length === 0) {
            mesaPedidosLista.innerHTML = '<p>No hay productos en este pedido.</p>';
            return;
        }
        
        // Renderizar cada producto del pedido
        pedidoProductos.forEach(item => {
            const pedidoItem = document.createElement('div');
            pedidoItem.className = 'pedido-item';
            pedidoItem.innerHTML = `
                <div>
                    <strong>${item.producto.nombre}</strong>
                    ${item.notas ? `<br><small>${item.notas}</small>` : ''}
                </div>
                <div>
                    ${item.cantidad} x ${formatCurrency(item.precio_unitario)} = ${formatCurrency(item.cantidad * item.precio_unitario)}
                </div>
            `;
            
            mesaPedidosLista.appendChild(pedidoItem);
        });
        
        // Mostrar el total del pedido
        const totalItem = document.createElement('div');
        totalItem.className = 'pedido-item';
        totalItem.style.fontWeight = 'bold';
        totalItem.innerHTML = `
            <div>TOTAL:</div>
            <div>${formatCurrency(pedido.total)}</div>
        `;
        
        mesaPedidosLista.appendChild(totalItem);
    } catch (error) {
        console.error('Error al cargar pedidos de la mesa:', error.message);
        showNotification('Error al cargar pedidos de la mesa', 'error');
    }
}

// Función para cargar los productos para el select
async function loadProductosForSelect() {
    try {
        const { data, error } = await supabase
            .from('productos')
            .select('*')
            .order('nombre');
        
        if (error) {
            throw error;
        }
        
        // Limpiar el select
        productoSelect.innerHTML = '<option value="">Seleccione un producto</option>';
        
        // Agregar cada producto como opción
        data.forEach(producto => {
            const option = document.createElement('option');
            option.value = producto.id;
            option.textContent = `${producto.nombre} - ${formatCurrency(producto.precio)}`;
            productoSelect.appendChild(option);
        });
    } catch (error) {
        console.error('Error al cargar productos:', error.message);
        showNotification('Error al cargar productos', 'error');
    }
}

// Función para agregar un producto al pedido
async function agregarProductoAPedido() {
    if (!currentMesa) {
        showNotification('Seleccione una mesa primero', 'warning');
        return;
    }
    
    const productoId = productoSelect.value;
    const cantidad = parseInt(cantidadInput.value);
    const notas = notasInput.value;
    
    if (!productoId || cantidad <= 0) {
        showNotification('Seleccione un producto y una cantidad válida', 'warning');
        return;
    }
    
    try {
        // Obtener el producto
        const { data: producto, error: productoError } = await supabase
            .from('productos')
            .select('*')
            .eq('id', productoId)
            .single();
        
        if (productoError) {
            throw productoError;
        }
        
        // Verificar si hay stock suficiente
        if (producto.stock !== null && producto.stock < cantidad) {
            showNotification('Stock insuficiente', 'error');
            return;
        }
        
        // Si no hay un pedido abierto, crear uno
        if (!currentPedido) {
            const { data: nuevoPedido, error: pedidoError } = await supabase
                .from('pedidos')
                .insert({
                    mesa_id: currentMesa.id,
                    estado: 'abierto',
                    total: 0
                })
                .select()
                .single();
            
            if (pedidoError) {
                throw pedidoError;
            }
            
            currentPedido = nuevoPedido;
        }
        
        // Agregar el producto al pedido
        const { data: pedidoProducto, error: pedidoProductoError } = await supabase
            .from('pedido_productos')
            .insert({
                pedido_id: currentPedido.id,
                producto_id: productoId,
                cantidad: cantidad,
                precio_unitario: producto.precio,
                notas: notas
            })
            .select()
            .single();
        
        if (pedidoProductoError) {
            throw pedidoProductoError;
        }
        
        // Actualizar el total del pedido
        const subtotal = cantidad * producto.precio;
        const nuevoTotal = currentPedido.total + subtotal;
        
        const { error: updateError } = await supabase
            .from('pedidos')
            .update({ total: nuevoTotal })
            .eq('id', currentPedido.id);
        
        if (updateError) {
            throw updateError;
        }
        
        // Actualizar el stock del producto
        if (producto.stock !== null) {
            const nuevoStock = producto.stock - cantidad;
            
            const { error: stockError } = await supabase
                .from('productos')
                .update({ stock: nuevoStock })
                .eq('id', productoId);
            
            if (stockError) {
                throw stockError;
            }
            
            // Registrar el movimiento en el inventario
            const { error: inventarioError } = await supabase
                .from('inventario')
                .insert({
                    producto_id: productoId,
                    tipo: 'salida',
                    cantidad: cantidad,
                    motivo: 'Venta'
                });
            
            if (inventarioError) {
                throw inventarioError;
            }
        }
        
        // Actualizar el estado de la mesa a ocupada
        if (currentMesa.estado === 'libre') {
            const { error: mesaError } = await supabase
                .from('mesas')
                .update({ estado: 'ocupada' })
                .eq('id', currentMesa.id);
            
            if (mesaError) {
                throw mesaError;
            }
            
            currentMesa.estado = 'ocupada';
        }
        
        // Limpiar el formulario
        productoSelect.value = '';
        cantidadInput.value = '1';
        notasInput.value = '';
        
        // Recargar los pedidos de la mesa
        await loadMesaPedidos(currentMesa.id);
        
        // Recargar las mesas para actualizar el estado
        await loadMesas();
        
        showNotification('Producto agregado al pedido', 'success');
    } catch (error) {
        console.error('Error al agregar producto al pedido:', error.message);
        showNotification('Error al agregar producto al pedido', 'error');
    }
}

// Función para cobrar un pedido
async function cobrarPedido() {
    if (!currentPedido) {
        showNotification('No hay un pedido abierto para esta mesa', 'warning');
        return;
    }
    
    try {
        // Generar el ticket (simulado)
        const ticketContent = generateTicket(currentPedido);
        
        // Actualizar el estado del pedido a pagado
        const { error: updateError } = await supabase
            .from('pedidos')
            .update({ 
                estado: 'pagado',
                cerrado_at: new Date().toISOString()
            })
            .eq('id', currentPedido.id);
        
        if (updateError) {
            throw updateError;
        }
        
        // Registrar el ingreso en la caja
        const { data: cajaAbierta, error: cajaError } = await supabase
            .from('caja')
            .select('*')
            .eq('estado', 'abierta')
            .single();
        
        if (cajaError && cajaError.code !== 'PGRST116') {
            throw cajaError;
        }
        
        if (cajaAbierta) {
            const { error: movimientoError } = await supabase
                .from('movimientos_caja')
                .insert({
                    caja_id: cajaAbierta.id,
                    tipo: 'ingreso',
                    monto: currentPedido.total,
                    concepto: `Venta - ${currentMesa.nombre}`
                });
            
            if (movimientoError) {
                throw movimientoError;
            }
        }
        
        // Mostrar el ticket
        createModal('Ticket de Venta', ticketContent);
        
        // Limpiar el pedido actual
        currentPedido = null;
        
        // Recargar los pedidos de la mesa
        await loadMesaPedidos(currentMesa.id);
        
        showNotification('Pedido cobrado exitosamente', 'success');
    } catch (error) {
        console.error('Error al cobrar pedido:', error.message);
        showNotification('Error al cobrar pedido', 'error');
    }
}

// Función para generar el ticket
function generateTicket(pedido) {
    let ticket = `
        <div style="text-align: center; font-family: monospace; padding: 20px; background-color: white; color: black;">
            <h2>RESTAURANTE</h2>
            <p>Dirección: Calle 123, Ciudad</p>
            <p>Teléfono: 123-456-7890</p>
            <hr>
            <p><strong>Ticket #${pedido.id}</strong></p>
            <p>Fecha: ${formatDate(pedido.created_at)}</p>
            <p>Mesa: ${currentMesa.nombre}</p>
            <hr>
            <div style="text-align: left;">
    `;
    
    // Aquí deberíamos cargar los productos del pedido
    // Para simplificar, asumimos que ya los tenemos
    ticket += `
                <p>Producto 1 - $10.00</p>
                <p>Producto 2 - $15.00</p>
                <hr>
                <p><strong>TOTAL: ${formatCurrency(pedido.total)}</strong></p>
            </div>
            <hr>
            <p>¡Gracias por su visita!</p>
        </div>
    `;
    
    return ticket;
}

// Función para liberar una mesa
async function liberarMesa() {
    if (!currentMesa) {
        showNotification('Seleccione una mesa primero', 'warning');
        return;
    }
    
    try {
        // Si hay un pedido abierto, cerrarlo
        if (currentPedido) {
            const { error: updateError } = await supabase
                .from('pedidos')
                .update({ 
                    estado: 'cerrado',
                    cerrado_at: new Date().toISOString()
                })
                .eq('id', currentPedido.id);
            
            if (updateError) {
                throw updateError;
            }
            
            currentPedido = null;
        }
        
        // Actualizar el estado de la mesa a libre
        const { error: mesaError } = await supabase
            .from('mesas')
            .update({ estado: 'libre' })
            .eq('id', currentMesa.id);
        
        if (mesaError) {
            throw mesaError;
        }
        
        currentMesa.estado = 'libre';
        
        // Cerrar el detalle de la mesa
        mesaDetalle.style.display = 'none';
        
        // Recargar las mesas
        await loadMesas();
        
        showNotification('Mesa liberada exitosamente', 'success');
    } catch (error) {
        console.error('Error al liberar mesa:', error.message);
        showNotification('Error al liberar mesa', 'error');
    }
}

// Event Listeners
cerrarDetalleMesaBtn.addEventListener('click', () => {
    mesaDetalle.style.display = 'none';
});

agregarPedidoBtn.addEventListener('click', agregarProductoAPedido);

cobrarMesaBtn.addEventListener('click', cobrarPedido);

liberarMesaBtn.addEventListener('click', liberarMesa);