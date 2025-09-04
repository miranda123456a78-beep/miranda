// Elementos del DOM
const productosLista = document.getElementById('productos-lista');
const categoriaFiltro = document.getElementById('categoria-filtro');
const buscarProducto = document.getElementById('buscar-producto');
const nuevoProductoBtn = document.getElementById('nuevo-producto-btn');

// Función para cargar los productos
async function loadProductos() {
    try {
        console.log('Cargando productos...');
        showLoading('productos-lista');
        
        let query = supabase.from('productos').select(`
            *,
            categoria:categorias(*)
        `);
        
        // Aplicar filtros si existen
        if (categoriaFiltro && categoriaFiltro.value) {
            query = query.eq('categoria_id', categoriaFiltro.value);
        }
        
        if (buscarProducto && buscarProducto.value) {
            query = query.ilike('nombre', `%${buscarProducto.value}%`);
        }
        
        const { data, error } = await query.order('nombre');
        
        if (error) {
            throw error;
        }
        
        console.log('Productos cargados:', data);
        
        const productosLista = document.getElementById('productos-lista');
        if (!productosLista) {
            console.error('No se encontró el contenedor de productos');
            return;
        }
        
        // Limpiar la lista de productos
        productosLista.innerHTML = '';
        
        if (data.length === 0) {
            showNoData('productos-lista', 'No se encontraron productos');
            return;
        }
        
        // Renderizar cada producto
        data.forEach(producto => {
            const productoCard = document.createElement('div');
            productoCard.className = 'producto-card';
            productoCard.dataset.productoId = producto.id; // Agregar ID como dataset
            
            productoCard.innerHTML = `
                <div class="producto-imagen">
                    ${producto.imagen_url ? 
                        `<img src="${producto.imagen_url}" alt="${producto.nombre}" onerror="this.src='https://via.placeholder.com/150x150?text=Imagen+no+disponible'">` : 
                        '<i class="fas fa-utensils fa-3x"></i>'
                    }
                </div>
                <div class="producto-info">
                    <h3>${producto.nombre}</h3>
                    <p>${producto.descripcion || 'Sin descripción'}</p>
                    <p>Categoría: ${producto.categoria ? producto.categoria.nombre : 'Sin categoría'}</p>
                    <p class="producto-precio">${formatCurrency(producto.precio)}</p>
                    ${producto.stock !== null ? 
                        `<p>Stock: ${producto.stock} ${producto.stock <= 5 ? '<span class="stock-bajo">(Stock bajo)</span>' : ''}</p>` : 
                        '<p>Sin control de stock</p>'
                    }
                    <div class="producto-acciones">
                        <button class="btn btn-orange editar-producto-btn" data-id="${producto.id}"><i class="fas fa-edit"></i> Editar</button>
                        <button class="btn btn-danger eliminar-producto-btn" data-id="${producto.id}"><i class="fas fa-trash"></i> Eliminar</button>
                    </div>
                </div>
            `;
            
            productosLista.appendChild(productoCard);
        });
        
        // Agregar event listeners a los botones
        document.querySelectorAll('.editar-producto-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation(); // Evitar que el evento se propague al contenedor
                const productoId = e.currentTarget.getAttribute('data-id');
                showEditProductoModal(productoId);
            });
        });
        
        document.querySelectorAll('.eliminar-producto-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation(); // Evitar que el evento se propague al contenedor
                const productoId = e.currentTarget.getAttribute('data-id');
                confirmDeleteProducto(productoId);
            });
        });
        
        console.log('Productos renderizados correctamente');
    } catch (error) {
        console.error('Error al cargar productos:', error.message);
        showNotification('Error al cargar productos', 'error');
        showError('productos-lista', 'Error al cargar los productos');
    }
}

// Función para cargar las categorías
async function loadCategorias() {
    try {
        const { data, error } = await supabase
            .from('categorias')
            .select('*')
            .order('nombre');
        
        if (error) {
            throw error;
        }
        
        // Limpiar el filtro de categorías
        categoriaFiltro.innerHTML = '<option value="">Todas las categorías</option>';
        
        // Agregar cada categoría como opción
        data.forEach(categoria => {
            const option = document.createElement('option');
            option.value = categoria.id;
            option.textContent = categoria.nombre;
            categoriaFiltro.appendChild(option);
        });
    } catch (error) {
        console.error('Error al cargar categorías:', error.message);
        showNotification('Error al cargar categorías', 'error');
    }
}

// Función para mostrar el modal de nuevo producto
function showNewProductoModal() {
    const modalContent = `
        <form id="nuevo-producto-form">
            <div class="form-group">
                <label for="producto-nombre">Nombre</label>
                <input type="text" id="producto-nombre" required>
            </div>
            <div class="form-group">
                <label for="producto-descripcion">Descripción</label>
                <textarea id="producto-descripcion"></textarea>
            </div>
            <div class="form-group">
                <label for="producto-precio">Precio</label>
                <input type="number" id="producto-precio" step="0.01" min="0" required>
            </div>
            <div class="form-group">
                <label for="producto-categoria">Categoría</label>
                <select id="producto-categoria" required>
                    <option value="">Seleccione una categoría</option>
                </select>
            </div>
            <div class="form-group">
                <label for="producto-stock">Stock (dejar en blanco para sin control de stock)</label>
                <input type="number" id="producto-stock" min="0">
            </div>
            <div class="form-group">
                <label for="producto-imagen">URL de la imagen</label>
                <input type="text" id="producto-imagen">
            </div>
            <div class="form-group">
                <button type="submit" class="btn btn-orange btn-block">Guardar Producto</button>
            </div>
        </form>
    `;
    
    const modal = createModal('Nuevo Producto', modalContent);
    
    // Cargar las categorías en el select
    loadCategoriasForSelect('producto-categoria');
    
    // Agregar event listener al formulario
    document.getElementById('nuevo-producto-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const nombre = document.getElementById('producto-nombre').value;
        const descripcion = document.getElementById('producto-descripcion').value;
        const precio = parseFloat(document.getElementById('producto-precio').value);
        const categoriaId = document.getElementById('producto-categoria').value;
        const stock = document.getElementById('producto-stock').value ? parseInt(document.getElementById('producto-stock').value) : null;
        const imagenUrl = document.getElementById('producto-imagen').value;
        
        try {
            const { data, error } = await supabase
                .from('productos')
                .insert({
                    nombre,
                    descripcion,
                    precio,
                    categoria_id: categoriaId || null,
                    stock,
                    imagen_url: imagenUrl || null
                })
                .select();
            
            if (error) {
                throw error;
            }
            
            // Cerrar el modal
            modal.style.display = 'none';
            
            // Recargar los productos
            await loadProductos();
            
            showNotification('Producto creado exitosamente', 'success');
        } catch (error) {
            console.error('Error al crear producto:', error.message);
            showNotification('Error al crear producto', 'error');
        }
    });
}

// Función para mostrar el modal de edición de producto
async function showEditProductoModal(productoId) {
    try {
        // Obtener los datos del producto
        const { data: producto, error } = await supabase
            .from('productos')
            .select('*')
            .eq('id', productoId)
            .single();
        
        if (error) {
            throw error;
        }
        
        const modalContent = `
            <form id="editar-producto-form">
                <input type="hidden" id="editar-producto-id" value="${producto.id}">
                <div class="form-group">
                    <label for="editar-producto-nombre">Nombre</label>
                    <input type="text" id="editar-producto-nombre" value="${producto.nombre}" required>
                </div>
                <div class="form-group">
                    <label for="editar-producto-descripcion">Descripción</label>
                    <textarea id="editar-producto-descripcion">${producto.descripcion || ''}</textarea>
                </div>
                <div class="form-group">
                    <label for="editar-producto-precio">Precio</label>
                    <input type="number" id="editar-producto-precio" step="0.01" min="0" value="${producto.precio}" required>
                </div>
                <div class="form-group">
                    <label for="editar-producto-categoria">Categoría</label>
                    <select id="editar-producto-categoria" required>
                        <option value="">Seleccione una categoría</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="editar-producto-stock">Stock (dejar en blanco para sin control de stock)</label>
                    <input type="number" id="editar-producto-stock" min="0" value="${producto.stock || ''}">
                </div>
                <div class="form-group">
                    <label for="editar-producto-imagen">URL de la imagen</label>
                    <input type="text" id="editar-producto-imagen" value="${producto.imagen_url || ''}">
                </div>
                <div class="form-group">
                    <button type="submit" class="btn btn-orange btn-block">Actualizar Producto</button>
                </div>
            </form>
        `;
        
        const modal = createModal('Editar Producto', modalContent);
        
        // Cargar las categorías en el select
        await loadCategoriasForSelect('editar-producto-categoria', producto.categoria_id);
        
        // Agregar event listener al formulario
        document.getElementById('editar-producto-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const id = document.getElementById('editar-producto-id').value;
            const nombre = document.getElementById('editar-producto-nombre').value;
            const descripcion = document.getElementById('editar-producto-descripcion').value;
            const precio = parseFloat(document.getElementById('editar-producto-precio').value);
            const categoriaId = document.getElementById('editar-producto-categoria').value;
            const stock = document.getElementById('editar-producto-stock').value ? parseInt(document.getElementById('editar-producto-stock').value) : null;
            const imagenUrl = document.getElementById('editar-producto-imagen').value;
            
            try {
                const { data, error } = await supabase
                    .from('productos')
                    .update({
                        nombre,
                        descripcion,
                        precio,
                        categoria_id: categoriaId || null,
                        stock,
                        imagen_url: imagenUrl || null
                    })
                    .eq('id', id)
                    .select();
                
                if (error) {
                    throw error;
                }
                
                // Cerrar el modal
                modal.style.display = 'none';
                
                // Recargar los productos
                await loadProductos();
                
                showNotification('Producto actualizado exitosamente', 'success');
            } catch (error) {
                console.error('Error al actualizar producto:', error.message);
                showNotification('Error al actualizar producto', 'error');
            }
        });
    } catch (error) {
        console.error('Error al cargar producto para editar:', error.message);
        showNotification('Error al cargar producto', 'error');
    }
}

// Función para cargar las categorías en un select
async function loadCategoriasForSelect(selectId, selectedValue = null) {
    try {
        const { data, error } = await supabase
            .from('categorias')
            .select('*')
            .order('nombre');
        
        if (error) {
            throw error;
        }
        
        const select = document.getElementById(selectId);
        
        // Agregar cada categoría como opción
        data.forEach(categoria => {
            const option = document.createElement('option');
            option.value = categoria.id;
            option.textContent = categoria.nombre;
            
            if (selectedValue && categoria.id == selectedValue) {
                option.selected = true;
            }
            
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Error al cargar categorías:', error.message);
        showNotification('Error al cargar categorías', 'error');
    }
}

// Función para confirmar la eliminación de un producto
function confirmDeleteProducto(productoId) {
    const modalContent = `
        <p>¿Está seguro de que desea eliminar este producto? Esta acción no se puede deshacer.</p>
        <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px;">
            <button id="cancelar-eliminar-producto" class="btn">Cancelar</button>
            <button id="confirmar-eliminar-producto" class="btn btn-danger">Eliminar</button>
        </div>
    `;
    
    const modal = createModal('Confirmar Eliminación', modalContent);
    
    // Agregar event listeners a los botones
    document.getElementById('cancelar-eliminar-producto').addEventListener('click', () => {
        modal.style.display = 'none';
    });
    
    document.getElementById('confirmar-eliminar-producto').addEventListener('click', async () => {
        await deleteProducto(productoId);
        modal.style.display = 'none';
    });
}

// Función para eliminar un producto
async function deleteProducto(productoId) {
    try {
        console.log('Eliminando producto:', productoId);
        
        // Verificar si el producto tiene pedidos relacionados
        const { data: pedidosRelacionados, error: checkError } = await supabase
            .from('pedido_productos')
            .select('id')
            .eq('producto_id', productoId)
            .limit(1);
        
        if (checkError) {
            console.error('Error al verificar pedidos relacionados:', checkError);
            throw checkError;
        }
        
        // Si hay pedidos relacionados, mostrar una advertencia
        if (pedidosRelacionados && pedidosRelacionados.length > 0) {
            const confirmacion = confirm(
                `Este producto tiene ${pedidosRelacionados.length} pedidos relacionados. ` +
                `¿Está seguro de que desea eliminarlo? Esta acción también eliminará los pedidos relacionados.`
            );
            
            if (!confirmacion) {
                console.log('Eliminación cancelada por el usuario');
                return;
            }
        }
        
        // Eliminar el producto
        const { error } = await supabase
            .from('productos')
            .delete()
            .eq('id', productoId);
        
        if (error) {
            throw error;
        }
        
        console.log('Producto eliminado correctamente');
        
        // Recargar los productos
        await loadProductos();
        
        showNotification('Producto eliminado exitosamente', 'success');
    } catch (error) {
        console.error('Error al eliminar producto:', error.message);
        
        // Si el error es de restricción de clave foránea, mostrar un mensaje más específico
        if (error.message.includes('foreign key constraint')) {
            showNotification(
                'No se puede eliminar este producto porque tiene pedidos relacionados. ' +
                'Elimine primero los pedidos o contacte al administrador.',
                'error'
            );
        } else {showNotification('Error al eliminar producto: ' + error.message, 'error');
        }
    }
}