// Elementos del DOM
const inventarioLista = document.getElementById('inventario-lista');
const nuevoMovimientoBtn = document.getElementById('nuevo-movimiento-btn');

// Función para cargar el inventario
async function loadInventario() {
    try {
        console.log('Cargando inventario...');
        showLoading('inventario-lista');
        
        // Obtener todos los productos con su stock actual
        const { data: productos, error } = await supabase
            .from('productos')
            .select(`
                *,
                categoria:categorias(*)
            `)
            .order('nombre');
        
        if (error) {
            throw error;
        }
        
        console.log('Inventario cargado:', productos);
        
        const inventarioLista = document.getElementById('inventario-lista');
        if (!inventarioLista) {
            console.error('No se encontró el contenedor de inventario');
            return;
        }
        
        // Limpiar la lista de inventario
        inventarioLista.innerHTML = '';
        
        if (productos.length === 0) {
            showNoData('inventario-lista', 'No hay productos en el inventario');
            return;
        }
        
        // Renderizar cada producto
        productos.forEach(producto => {
            const inventarioItem = document.createElement('div');
            inventarioItem.className = 'inventario-item';
            
            const stockClass = producto.stock !== null && producto.stock <= 5 ? 'stock-bajo' : '';
            
            inventarioItem.innerHTML = `
                <div>
                    <h3>${producto.nombre}</h3>
                    <p>${producto.descripcion || 'Sin descripción'}</p>
                    <p>Categoría: ${producto.categoria ? producto.categoria.nombre : 'Sin categoría'}</p>
                </div>
                <div>
                    <p class="${stockClass}">Stock: ${producto.stock !== null ? producto.stock : 'Sin control'}</p>
                    <p>Precio: ${formatCurrency(producto.precio)}</p>
                </div>
            `;
            
            inventarioLista.appendChild(inventarioItem);
        });
        
        console.log('Inventario renderizado correctamente');
    } catch (error) {
        console.error('Error al cargar inventario:', error.message);
        showNotification('Error al cargar inventario', 'error');
        showError('inventario-lista', 'Error al cargar el inventario: ' + error.message);
    }
}

// Función para mostrar el modal de nuevo movimiento
function showNuevoMovimientoModal() {
    const modalContent = `
        <form id="nuevo-movimiento-form">
            <div class="form-group">
                <label for="movimiento-producto">Producto</label>
                <select id="movimiento-producto" required>
                    <option value="">Seleccione un producto</option>
                </select>
            </div>
            <div class="form-group">
                <label for="movimiento-tipo">Tipo de Movimiento</label>
                <select id="movimiento-tipo" required>
                    <option value="entrada">Entrada</option>
                    <option value="salida">Salida</option>
                </select>
            </div>
            <div class="form-group">
                <label for="movimiento-cantidad">Cantidad</label>
                <input type="number" id="movimiento-cantidad" min="1" required>
            </div>
            <div class="form-group">
                <label for="movimiento-motivo">Motivo</label>
                <input type="text" id="movimiento-motivo" required>
            </div>
            <div class="form-group">
                <button type="submit" class="btn btn-orange btn-block">Registrar Movimiento</button>
            </div>
        </form>
    `;
    
    const modal = createModal('Nuevo Movimiento de Inventario', modalContent);
    
    // Cargar los productos en el select
    loadProductosForMovimientoSelect();
    
    // Agregar event listener al formulario
    document.getElementById('nuevo-movimiento-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const productoId = document.getElementById('movimiento-producto').value;
        const tipo = document.getElementById('movimiento-tipo').value;
        const cantidad = parseInt(document.getElementById('movimiento-cantidad').value);
        const motivo = document.getElementById('movimiento-motivo').value;
        
        try {
            console.log('Registrando movimiento:', { productoId, tipo, cantidad, motivo });
            
            // Obtener el producto actual
            const { data: producto, error: productoError } = await supabase
                .from('productos')
                .select('*')
                .eq('id', productoId)
                .single();
            
            if (productoError) {
                throw productoError;
            }
            
            console.log('Producto encontrado:', producto);
            
            // Verificar si el producto maneja stock
            if (producto.stock === null) {
                showNotification('Este producto no maneja stock', 'warning');
                return;
            }
            
            // Calcular el nuevo stock
            let nuevoStock;
            if (tipo === 'entrada') {
                nuevoStock = producto.stock + cantidad;
            } else {
                if (producto.stock < cantidad) {
                    showNotification('Stock insuficiente para esta salida', 'error');
                    return;
                }
                nuevoStock = producto.stock - cantidad;
            }
            
            console.log('Nuevo stock calculado:', nuevoStock);
            
            // Actualizar el stock del producto
            const { error: updateError } = await supabase
                .from('productos')
                .update({ stock: nuevoStock })
                .eq('id', productoId);
            
            if (updateError) {
                throw updateError;
            }
            
            console.log('Stock actualizado correctamente');
            
            // Registrar el movimiento en el inventario
            const { data: movimiento, error: movimientoError } = await supabase
                .from('inventario')
                .insert({
                    producto_id: productoId,
                    tipo,
                    cantidad,
                    motivo
                })
                .select()
                .single();
            
            if (movimientoError) {
                throw movimientoError;
            }
            
            console.log('Movimiento registrado:', movimiento);
            
            // Cerrar el modal
            modal.style.display = 'none';
            
            // Recargar el inventario
            await loadInventario();
            
            showNotification('Movimiento registrado exitosamente', 'success');
        } catch (error) {
            console.error('Error al registrar movimiento:', error.message);
            showNotification('Error al registrar movimiento: ' + error.message, 'error');
        }
    });
}

// Función para cargar los productos en el select de movimiento
async function loadProductosForMovimientoSelect() {
    try {
        console.log('Cargando productos para el select de movimiento...');
        
        // Obtener solo productos que manejan stock (stock no es nulo)
        const { data, error } = await supabase
            .from('productos')
            .select('*')
            .not('stock', 'is', null)
            .order('nombre');
        
        if (error) {
            throw error;
        }
        
        console.log('Productos cargados:', data);
        
        const select = document.getElementById('movimiento-producto');
        
        // Limpiar el select
        select.innerHTML = '<option value="">Seleccione un producto</option>';
        
        // Agregar cada producto como opción
        data.forEach(producto => {
            const option = document.createElement('option');
            option.value = producto.id;
            option.textContent = `${producto.nombre} (Stock: ${producto.stock})`;
            select.appendChild(option);
        });
        
        console.log('Select de productos actualizado');
    } catch (error) {
        console.error('Error al cargar productos:', error.message);
        showNotification('Error al cargar productos', 'error');
    }
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    const nuevoMovimientoBtn = document.getElementById('nuevo-movimiento-btn');
    if (nuevoMovimientoBtn) {
        nuevoMovimientoBtn.addEventListener('click', showNuevoMovimientoModal);
    }
});