// Función para mostrar una vista específica
async function showView(viewId) {
    // Ocultar todas las vistas
    document.querySelectorAll('.view').forEach(view => {
        view.style.display = 'none';
    });
    
    // Mostrar la vista seleccionada
    const selectedView = document.getElementById(viewId);
    if (selectedView) {
        selectedView.style.display = 'block';
        
        // Scroll al inicio de la vista
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
        
        // Actualizar la clase activa en el menú de navegación
        document.querySelectorAll('#nav-menu a').forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('data-view') === viewId) {
                link.classList.add('active');
            }
        });
        
        // Cargar los datos específicos de la vista
        await loadViewData(viewId);
    } else {
        console.error(`Vista con ID ${viewId} no encontrada`);
        showNotification('Error al cargar la vista solicitada', 'error');
    }
}
// Función para cargar los datos específicos de cada vista
async function loadViewData(viewId) {
    console.log(`Cargando datos para la vista: ${viewId}`);
    
    // Verificar autenticación
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session) {
        console.log('Sesión no válida, redirigiendo a login');
        showView('login-view');
        return;
    }
    
    try {
        switch (viewId) {
            case 'mesas-view':
                await loadMesas();
                break;
            case 'productos-view':
                await loadProductos();
                await loadCategorias(); // Asegurarse de cargar las categorías
                break;
            case 'inventario-view':
                await loadInventario();
                break;
            case 'reportes-view':
                // No cargar datos hasta que se genere un reporte
                console.log('Vista de reportes cargada');
                break;
            case 'cardex-view':
                await loadProductosForCardex();
                break;
            case 'caja-view':
                await loadCajaStatus();
                await loadCajaMovimientos();
                break;
            case 'usuarios-view':
                await loadUsuarios();
                break;
            default:
                console.log(`Vista ${viewId} no requiere carga de datos específicos`);
        }
    } catch (error) {
        console.error(`Error al cargar datos para la vista ${viewId}:`, error);
        showNotification(`Error al cargar la vista: ${error.message}`, 'error');
    }
}

// Función para crear un modal
function createModal(title, content) {
    // Verificar si ya existe un modal
    let modal = document.getElementById('generic-modal');
    
    if (!modal) {
        // Crear el modal
        modal = document.createElement('div');
        modal.id = 'generic-modal';
        modal.className = 'modal';
        
        const modalContent = document.createElement('div');
        modalContent.className = 'modal-content';
        
        const modalHeader = document.createElement('div');
        modalHeader.className = 'modal-header';
        
        const modalTitle = document.createElement('h2');
        modalTitle.id = 'modal-title';
        
        const modalClose = document.createElement('button');
        modalClose.className = 'modal-close';
        modalClose.innerHTML = '&times;';
        modalClose.addEventListener('click', () => {
            modal.style.display = 'none';
        });
        
        const modalBody = document.createElement('div');
        modalBody.id = 'modal-body';
        
        modalHeader.appendChild(modalTitle);
        modalHeader.appendChild(modalClose);
        modalContent.appendChild(modalHeader);
        modalContent.appendChild(modalBody);
        modal.appendChild(modalContent);
        
        document.body.appendChild(modal);
    }
    
    // Actualizar el contenido del modal
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = content;
    
    // Mostrar el modal
    modal.style.display = 'flex';
    
    return modal;
}

// Función para formatear fechas
function formatDate(dateString) {
    const options = { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' };
    return new Date(dateString).toLocaleDateString('es-ES', options);
}

// Función para formatear moneda
function formatCurrency(amount) {
    return new Intl.NumberFormat('es-PE', {
        style: 'currency',
        currency: 'PEN',
        minimumFractionDigits: 2
    }).format(amount);
}


// Función para mostrar notificaciones
function showNotification(message, type = 'info') {
    // Verificar si ya existe un contenedor de notificaciones
    let notificationContainer = document.getElementById('notification-container');
    
    if (!notificationContainer) {
        notificationContainer = document.createElement('div');
        notificationContainer.id = 'notification-container';
        notificationContainer.style.position = 'fixed';
        notificationContainer.style.top = '20px';
        notificationContainer.style.right = '20px';
        notificationContainer.style.zIndex = '9999';
        document.body.appendChild(notificationContainer);
    }
    
    // Crear la notificación
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.padding = '15px 20px';
    notification.style.marginBottom = '10px';
    notification.style.borderRadius = '4px';
    notification.style.boxShadow = '0 4px 6px rgba(0, 0, 0, 0.1)';
    notification.style.maxWidth = '300px';
    notification.style.animation = 'slideIn 0.3s ease-out';
    
    // Establecer colores según el tipo
    switch (type) {
        case 'success':
            notification.style.backgroundColor = '#28a745';
            notification.style.color = 'white';
            break;
        case 'error':
            notification.style.backgroundColor = '#dc3545';
            notification.style.color = 'white';
            break;
        case 'warning':
            notification.style.backgroundColor = '#ffc107';
            notification.style.color = 'black';
            break;
        default:
            notification.style.backgroundColor = '#17a2b8';
            notification.style.color = 'white';
    }
    
    notification.textContent = message;
    
    // Agregar botón de cierre
    const closeButton = document.createElement('span');
    closeButton.textContent = '×';
    closeButton.style.marginLeft = '15px';
    closeButton.style.cursor = 'pointer';
    closeButton.style.fontSize = '20px';
    closeButton.addEventListener('click', () => {
        notification.remove();
    });
    
    notification.appendChild(closeButton);
    notificationContainer.appendChild(notification);
    
    // Eliminar la notificación después de 5 segundos
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => {
            notification.remove();
        }, 300);
    }, 5000);
}

// Función para mostrar un indicador de carga
function showLoading(containerId) {
    const container = document.getElementById(containerId);
    if (container) {
        container.innerHTML = `
            <div class="loading-container">
                <div class="loading-spinner">
                    <i class="fas fa-spinner fa-spin fa-2x"></i>
                </div>
                <p class="loading-text">Cargando datos...</p>
            </div>
        `;
    }
}

// Función para mostrar un mensaje cuando no hay datos
function showNoData(containerId, message = 'No hay datos para mostrar') {
    const container = document.getElementById(containerId);
    if (container) {
        container.innerHTML = `
            <div class="no-data-container">
                <i class="fas fa-inbox fa-3x"></i>
                <p>${message}</p>
            </div>
        `;
    }
}

// Función para mostrar un mensaje de error
function showError(containerId, message = 'Error al cargar los datos') {
    const container = document.getElementById(containerId);
    if (container) {
        container.innerHTML = `
            <div class="error-container">
                <i class="fas fa-exclamation-triangle fa-3x"></i>
                <p>${message}</p>
                <button class="btn btn-orange retry-btn">Reintentar</button>
            </div>
        `;
        
        // Agregar event listener al botón de reintentar
        const retryBtn = container.querySelector('.retry-btn');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => {
                // Obtener el ID de la vista actual
                const currentView = document.querySelector('.view[style*="display: block"]');
                if (currentView) {
                    loadViewData(currentView.id);
                }
            });
        }
    }
}
// Función para toggle del menú móvil
function toggleMobileMenu() {
    const menuToggle = document.getElementById('menu-toggle');
    const navbarMenu = document.getElementById('navbar-menu');
    
    // Alternar la clase active en el botón del menú
    menuToggle.classList.toggle('active');
    
    // Alternar la clase active en el menú de navegación
    navbarMenu.classList.toggle('active');
    
    // Prevenir el scroll del body cuando el menú está abierto
    if (navbarMenu.classList.contains('active')) {
        document.body.style.overflow = 'hidden';
    } else {
        document.body.style.overflow = 'auto';
    }
}

// Función para cerrar el menú móvil
function closeMobileMenu() {
    const menuToggle = document.getElementById('menu-toggle');
    const navbarMenu = document.getElementById('navbar-menu');
    
    // Quitar la clase active del botón del menú
    menuToggle.classList.remove('active');
    
    // Quitar la clase active del menú de navegación
    navbarMenu.classList.remove('active');
    
    // Restaurar el scroll del body
    document.body.style.overflow = 'auto';
}

// Event listeners para el menú móvil
document.addEventListener('DOMContentLoaded', () => {
    const menuToggle = document.getElementById('menu-toggle');
    if (menuToggle) {
        menuToggle.addEventListener('click', toggleMobileMenu);
    }
    
    // Cerrar menú móvil al hacer clic en un enlace
    document.querySelectorAll('#nav-menu a').forEach(link => {
        link.addEventListener('click', () => {
            closeMobileMenu();
        });
    });
    
    // Cerrar menú móvil al hacer clic fuera de él
    document.addEventListener('click', (event) => {
        const navbar = document.querySelector('.navbar');
        const navbarMenu = document.getElementById('navbar-menu');
        const menuToggle = document.getElementById('menu-toggle');
        
        // Verificar si el clic fue fuera del menú
        if (navbarMenu.classList.contains('active') && 
            !navbar.contains(event.target) && 
            !navbarMenu.contains(event.target)) {
            closeMobileMenu();
        }
    });
    
    // Cerrar menú móvil al cambiar el tamaño de la ventana
    window.addEventListener('resize', () => {
        if (window.innerWidth > 992) {
            closeMobileMenu();
        }
    });
});

// Event listener para el botón de refrescar mesas
document.addEventListener('DOMContentLoaded', () => {
    const refreshMesasBtn = document.getElementById('refresh-mesas');
    if (refreshMesasBtn) {
        refreshMesasBtn.addEventListener('click', () => {
            loadMesas();
            showNotification('Mesas actualizadas', 'success');
        });
    }
});
// Función para limpiar todos los datos de la base de datos
async function limpiarBaseDeDatos() {
    // Verificar si el usuario es administrador
    const userRole = localStorage.getItem('userRole');
    if (userRole !== 'admin') {
        showNotification('Solo los administradores pueden limpiar la base de datos', 'error');
        return;
    }

    // Mostrar confirmación
    const confirmacion = confirm('¿Estás seguro de que quieres eliminar TODOS los datos de la base de datos? Esta acción no se puede deshacer.');
    if (!confirmacion) {
        return;
    }

    // Segunda confirmación
    const confirmacion2 = confirm('Esta acción eliminará permanentemente todos los datos. ¿Estás absolutamente seguro?');
    if (!confirmacion2) {
        return;
    }

    try {
        showNotification('Iniciando limpieza de la base de datos...', 'warning');

        // Lista de tablas a limpiar en orden correcto para evitar errores de claves foráneas
        const tablas = [
            'movimientos_caja',
            'caja',
            'inventario',
            'pedido_productos',
            'pedidos',
            'productos',
            'categorias',
            'mesas'
        ];

        for (const tabla of tablas) {
            console.log(`Eliminando datos de la tabla: ${tabla}`);
            const { error } = await supabase
                .from(tabla)
                .delete()
                .neq('id', 0); // Condición para eliminar todos los registros
            
            if (error) {
                console.error(`Error al eliminar datos de ${tabla}:`, error);
                throw error;
            }
            
            console.log(`Datos de ${tabla} eliminados correctamente`);
        }

        // NOTA: No eliminamos los perfiles de usuarios para mantener los usuarios registrados
        // Si también quieres eliminar los perfiles, agrega 'profiles' a la lista de tablas

        showNotification('Base de datos limpiada exitosamente', 'success');
        
        // Recargar la página para reflejar los cambios
        setTimeout(() => {
            window.location.reload();
        }, 2000);
        
    } catch (error) {
        console.error('Error al limpiar la base de datos:', error.message);
        showNotification('Error al limpiar la base de datos: ' + error.message, 'error');
    }
}

// Función para agregar un botón de limpieza en la vista de administrador
function agregarBotonLimpieza() {
    // Verificar si el usuario es administrador
    const userRole = localStorage.getItem('userRole');
    if (userRole !== 'admin') {
        return;
    }

    // Buscar la vista de usuarios
    const usuariosView = document.getElementById('usuarios-view');
    if (!usuariosView) {
        return;
    }

    // Buscar el contenedor de acciones
    const viewHeader = usuariosView.querySelector('.view-header');
    if (!viewHeader) {
        return;
    }

    // Verificar si el botón ya existe
    if (document.getElementById('limpiar-datos-btn')) {
        return;
    }

    // Crear el botón
    const botonLimpiar = document.createElement('button');
    botonLimpiar.id = 'limpiar-datos-btn';
    botonLimpiar.className = 'btn btn-danger';
    botonLimpiar.innerHTML = '<i class="fas fa-trash-alt"></i> Limpiar Base de Datos';
    
    // Agregar event listener
    botonLimpiar.addEventListener('click', limpiarBaseDeDatos);
    
    // Agregar el botón al contenedor
    viewHeader.appendChild(botonLimpiar);
    
    console.log('Botón de limpieza de base de datos agregado');
}

// Llamar a la función para agregar el botón cuando se carga la vista de usuarios
document.addEventListener('DOMContentLoaded', () => {
    // Verificar periódicamente si la vista de usuarios está visible y agregar el botón
    const intervalo = setInterval(() => {
        const usuariosView = document.getElementById('usuarios-view');
        if (usuariosView && usuariosView.style.display !== 'none') {
            agregarBotonLimpieza();
            clearInterval(intervalo);
        }
    }, 1000);
});
// Función para manejar el scroll suave
function initSmoothScroll() {
    // Detectar si es un dispositivo táctil
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    
    if (isTouchDevice) {
        // Para dispositivos táctiles, usar el scroll nativo
        document.body.style.overflowY = 'auto';
        document.body.style.webkitOverflowScrolling = 'touch';
    } else {
        // Para desktop, scroll suave
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function (e) {
                e.preventDefault();
                const target = document.querySelector(this.getAttribute('href'));
                if (target) {
                    target.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }
            });
        });
    }
}

// Función para manejar el menú móvil
function toggleMobileMenu() {
    const menuToggle = document.getElementById('menu-toggle');
    const navbarMenu = document.getElementById('navbar-menu');
    const body = document.body;
    
    menuToggle.classList.toggle('active');
    navbarMenu.classList.toggle('active');
    
    if (navbarMenu.classList.contains('active')) {
        body.classList.add('menu-open');
    } else {
        body.classList.remove('menu-open');
    }
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    initSmoothScroll();
    
    // Event listeners para el menú móvil
    const menuToggle = document.getElementById('menu-toggle');
    if (menuToggle) {
        menuToggle.addEventListener('click', toggleMobileMenu);
    }
    
    // Cerrar menú móvil al hacer clic en un enlace
    document.querySelectorAll('#nav-menu a').forEach(link => {
        link.addEventListener('click', () => {
            const navbarMenu = document.getElementById('navbar-menu');
            const menuToggle = document.getElementById('menu-toggle');
            const body = document.body;
            
            menuToggle.classList.remove('active');
            navbarMenu.classList.remove('active');
            body.classList.remove('menu-open');
        });
    });
});
// Función para mostrar una vista específica
async function showView(viewId) {
    // Ocultar todas las vistas
    document.querySelectorAll('.view').forEach(view => {
        view.style.display = 'none';
    });
    
    // Mostrar la vista seleccionada
    const selectedView = document.getElementById(viewId);
    if (selectedView) {
        selectedView.style.display = 'block';
        
        // Actualizar la clase activa en el menú de navegación
        document.querySelectorAll('#nav-menu a').forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('data-view') === viewId) {
                link.classList.add('active');
            }
        });
        
        // Cargar los datos específicos de la vista solo si no es la vista de login
        if (viewId !== 'login-view') {
            await loadViewData(viewId);
        }
    } else {
        console.error(`Vista con ID ${viewId} no encontrada`);
        showNotification('Error al cargar la vista solicitada', 'error');
    }
}

// Función para actualizar la interfaz según el estado de autenticación
function updateUI() {
    const userRole = localStorage.getItem('userRole');
    
    if (userRole) {
        // Usuario autenticado
        userName.textContent = `Rol: ${userRole}`;
        logoutBtn.style.display = 'block';
        
        // Configurar el menú de navegación según el rol
        setupNavigation(userRole);
    } else {
        // Usuario no autenticado
        userName.textContent = '';
        logoutBtn.style.display = 'none';
        navMenu.innerHTML = '';
        
        // Limpiar cualquier contenido de las vistas
        document.querySelectorAll('.view').forEach(view => {
            if (view.id !== 'login-view') {
                view.innerHTML = '';
            }
        });
    }
}