// Elementos del DOM
const usuariosLista = document.getElementById('usuarios-lista');
const nuevoUsuarioBtn = document.getElementById('nuevo-usuario-btn');

// Función para cargar los usuarios
async function loadUsuarios() {
    try {
        console.log('Cargando usuarios...');
        showLoading('usuarios-lista');
        
        const { data, error } = await supabase
            .from('profiles')
            .select('*')
            .order('email');
        
        if (error) {
            throw error;
        }
        
        console.log('Usuarios cargados:', data);
        
        const usuariosLista = document.getElementById('usuarios-lista');
        if (!usuariosLista) {
            console.error('No se encontró el contenedor de usuarios');
            return;
        }
        
        // Limpiar la lista de usuarios
        usuariosLista.innerHTML = '';
        
        if (data.length === 0) {
            showNoData('usuarios-lista', 'No hay usuarios registrados');
            return;
        }
        
        // Renderizar cada usuario
        data.forEach(usuario => {
            const usuarioItem = document.createElement('div');
            usuarioItem.className = 'usuario-item';
            
            usuarioItem.innerHTML = `
                <div class="usuario-info">
                    <h3>${usuario.email}</h3>
                    <p>ID: ${usuario.id}</p>
                    <p>Registrado: ${formatDate(usuario.created_at)}</p>
                </div>
                <div class="usuario-rol ${usuario.role}">${usuario.role}</div>
                <div class="usuario-acciones">
                    <button class="btn btn-orange cambiar-rol-btn" data-id="${usuario.id}" data-role="${usuario.role}"><i class="fas fa-user-cog"></i> Cambiar Rol</button>
                    <button class="btn btn-danger eliminar-usuario-btn" data-id="${usuario.id}"><i class="fas fa-trash"></i> Eliminar</button>
                </div>
            `;
            
            usuariosLista.appendChild(usuarioItem);
        });
        
        // Agregar event listeners a los botones
        document.querySelectorAll('.cambiar-rol-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const usuarioId = e.currentTarget.getAttribute('data-id');
                const currentRole = e.currentTarget.getAttribute('data-role');
                showCambiarRolModal(usuarioId, currentRole);
            });
        });
        
        document.querySelectorAll('.eliminar-usuario-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const usuarioId = e.currentTarget.getAttribute('data-id');
                confirmDeleteUsuario(usuarioId);
            });
        });
        
        console.log('Usuarios renderizados correctamente');
    } catch (error) {
        console.error('Error al cargar usuarios:', error.message);
        showNotification('Error al cargar usuarios', 'error');
        showError('usuarios-lista', 'Error al cargar los usuarios');
    }
}

// Función para mostrar el modal de nuevo usuario
function showNewUsuarioModal() {
    const modalContent = `
        <form id="nuevo-usuario-form">
            <div class="form-group">
                <label for="nuevo-usuario-email">Email</label>
                <input type="email" id="nuevo-usuario-email" required>
            </div>
            <div class="form-group">
                <label for="nuevo-usuario-password">Contraseña</label>
                <input type="password" id="nuevo-usuario-password" required>
            </div>
            <div class="form-group">
                <label for="nuevo-usuario-role">Rol</label>
                <select id="nuevo-usuario-role" required>
                    <option value="admin">Administrador</option>
                    <option value="cajero">Cajero</option>
                    <option value="mesero">Mesero</option>
                </select>
            </div>
            <div class="form-group">
                <button type="submit" class="btn btn-orange btn-block">Crear Usuario</button>
            </div>
        </form>
    `;
    
    const modal = createModal('Nuevo Usuario', modalContent);
    
    // Agregar event listener al formulario
    document.getElementById('nuevo-usuario-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = document.getElementById('nuevo-usuario-email').value;
        const password = document.getElementById('nuevo-usuario-password').value;
        const role = document.getElementById('nuevo-usuario-role').value;
        
        try {
            // Crear el usuario en Supabase Auth
            const { data, error } = await supabase.auth.signUp({
                email,
                password
            });
            
            if (error) {
                throw error;
            }
            
            // Actualizar el rol del usuario en la tabla profiles
            const { error: updateError } = await supabase
                .from('profiles')
                .update({ role })
                .eq('id', data.user.id);
            
            if (updateError) {
                throw updateError;
            }
            
            // Cerrar el modal
            modal.style.display = 'none';
            
            // Recargar los usuarios
            await loadUsuarios();
            
            showNotification('Usuario creado exitosamente', 'success');
        } catch (error) {
            console.error('Error al crear usuario:', error.message);
            showNotification('Error al crear usuario', 'error');
        }
    });
}

// Función para mostrar el modal de cambio de rol
function showCambiarRolModal(usuarioId, currentRole) {
    const modalContent = `
        <form id="cambiar-rol-form">
            <input type="hidden" id="cambiar-rol-id" value="${usuarioId}">
            <div class="form-group">
                <label for="cambiar-rol-nuevo">Nuevo Rol</label>
                <select id="cambiar-rol-nuevo" required>
                    <option value="admin" ${currentRole === 'admin' ? 'selected' : ''}>Administrador</option>
                    <option value="cajero" ${currentRole === 'cajero' ? 'selected' : ''}>Cajero</option>
                    <option value="mesero" ${currentRole === 'mesero' ? 'selected' : ''}>Mesero</option>
                </select>
            </div>
            <div class="form-group">
                <button type="submit" class="btn btn-orange btn-block">Cambiar Rol</button>
            </div>
        </form>
    `;
    
    const modal = createModal('Cambiar Rol de Usuario', modalContent);
    
    // Agregar event listener al formulario
    document.getElementById('cambiar-rol-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const id = document.getElementById('cambiar-rol-id').value;
        const nuevoRol = document.getElementById('cambiar-rol-nuevo').value;
        
        try {
            const { error } = await supabase
                .from('profiles')
                .update({ role: nuevoRol })
                .eq('id', id);
            
            if (error) {
                throw error;
            }
            
            // Cerrar el modal
            modal.style.display = 'none';
            
            // Recargar los usuarios
            await loadUsuarios();
            
            showNotification('Rol cambiado exitosamente', 'success');
        } catch (error) {
            console.error('Error al cambiar rol:', error.message);
            showNotification('Error al cambiar rol', 'error');
        }
    });
}

// Función para confirmar la eliminación de un usuario
function confirmDeleteUsuario(usuarioId) {
    const modalContent = `
        <p>¿Está seguro de que desea eliminar este usuario? Esta acción no se puede deshacer.</p>
        <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px;">
            <button id="cancelar-eliminar-usuario" class="btn">Cancelar</button>
            <button id="confirmar-eliminar-usuario" class="btn btn-danger">Eliminar</button>
        </div>
    `;
    
    const modal = createModal('Confirmar Eliminación', modalContent);
    
    // Agregar event listeners a los botones
    document.getElementById('cancelar-eliminar-usuario').addEventListener('click', () => {
        modal.style.display = 'none';
    });
    
    document.getElementById('confirmar-eliminar-usuario').addEventListener('click', async () => {
        await deleteUsuario(usuarioId);
        modal.style.display = 'none';
    });
}

// Función para eliminar un usuario
async function deleteUsuario(usuarioId) {
    try {
        // Eliminar el perfil
        const { error: profileError } = await supabase
            .from('profiles')
            .delete()
            .eq('id', usuarioId);
        
        if (profileError) {
            throw profileError;
        }
        
        // Eliminar el usuario de Supabase Auth
        // Nota: Esto requiere que el usuario actual tenga permisos de administrador en Supabase
        const { error: authError } = await supabase.auth.admin.deleteUser(usuarioId);
        
        if (authError) {
            throw authError;
        }
        
        // Recargar los usuarios
        await loadUsuarios();
        
        showNotification('Usuario eliminado exitosamente', 'success');
    } catch (error) {
        console.error('Error al eliminar usuario:', error.message);
        showNotification('Error al eliminar usuario', 'error');
    }
}

// Event Listeners
nuevoUsuarioBtn.addEventListener('click', showNewUsuarioModal);
