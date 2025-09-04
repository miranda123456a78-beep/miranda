// Configuración de Supabase
const supabaseUrl = 'https://hkjdumkdqzimdicuenla.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhramR1bWtkcXppbWRpY3VlbmxhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU5MTg5MzYsImV4cCI6MjA3MTQ5NDkzNn0.WYqXhlKlqAB_UiuOs9Ee3TVSkrxOED4D4X6DZWkxIs8';
const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);

// Elementos del DOM
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const showRegisterLink = document.getElementById('show-register');
const showLoginLink = document.getElementById('show-login');
const logoutBtn = document.getElementById('logout-btn');
const loginView = document.getElementById('login-view');
const registerContainer = document.querySelector('.register-container');
const loginContainer = document.querySelector('.login-container');
const userName = document.getElementById('user-name');
const navMenu = document.getElementById('nav-menu');

// Función para iniciar sesión
async function signIn(email, password) {
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            throw error;
        }

        // Esperar un momento para asegurar que el perfil se haya creado
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Obtener el perfil del usuario
        const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .single();

        if (profileError) {
            // Si no se encuentra el perfil, intentar crearlo
            console.log('Perfil no encontrado, creando uno nuevo...');
            const { error: insertError } = await supabase
                .from('profiles')
                .insert({
                    id: data.user.id,
                    email: data.user.email,
                    role: 'admin' // El primer usuario siempre es admin
                });
                
            if (insertError) {
                throw insertError;
            }
            
            // Obtener el perfil recién creado
            const { data: newProfile, error: newProfileError } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', data.user.id)
                .single();
                
            if (newProfileError) {
                throw newProfileError;
            }
            
            // Guardar el rol del usuario en localStorage
            localStorage.setItem('userRole', newProfile.role);
            localStorage.setItem('userId', data.user.id);
            
            // Actualizar los metadatos del usuario
            await supabase.auth.updateUser({
                data: { role: newProfile.role }
            });
            
            return { success: true };
        }
        
        // Guardar el rol del usuario en localStorage
        localStorage.setItem('userRole', profile.role);
        localStorage.setItem('userId', data.user.id);
        
        // Actualizar la interfaz
        updateUI();
        
        // Mostrar vista principal según el rol
        showViewBasedOnRole(profile.role);
        
        return { success: true };
    } catch (error) {
        console.error('Error al iniciar sesión:', error.message);
        return { success: false, error: error.message };
    }
}

// Función para registrar un nuevo usuario
async function signUp(email, password, role) {
    try {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    role: role
                }
            }
        });

        if (error) {
            throw error;
        }

        // Esperar un momento para asegurar que el perfil se haya creado
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // El perfil se crea automáticamente con el trigger en la base de datos
        // pero necesitamos actualizar el rol
        const { error: updateError } = await supabase
            .from('profiles')
            .update({ role })
            .eq('id', data.user.id);

        if (updateError) {
            throw updateError;
        }
        
        // Actualizar los metadatos del usuario
        await supabase.auth.updateUser({
            data: { role: role }
        });

        return { success: true };
    } catch (error) {
        console.error('Error al registrar usuario:', error.message);
        return { success: false, error: error.message };
    }
}

// Función para cerrar sesión
async function signOut() {
    try {
        console.log('Iniciando proceso de cierre de sesión...');
        
        // Cerrar sesión en Supabase
        const { error } = await supabase.auth.signOut();
        
        if (error) {
            console.error('Error al cerrar sesión en Supabase:', error.message);
            throw error;
        }
        
        console.log('Sesión cerrada exitosamente en Supabase');
        
        // Limpiar localStorage
        localStorage.removeItem('userRole');
        localStorage.removeItem('userId');
        
        // Limpiar sessionStorage (por si acaso)
        sessionStorage.clear();
        
        // Limpiar cualquier variable global que pueda contener estado de usuario
        currentMesa = null;
        currentPedido = null;
        currentCaja = null;
        
        // Actualizar la interfaz
        updateUI();
        
        // Forzar la recarga de la página para asegurar un cierre completo
        console.log('Redirigiendo a la vista de login...');
        showView('login-view');
        
        // Opcional: Recargar la página para asegurar que se limpie todo el estado
        setTimeout(() => {
            window.location.reload();
        }, 500);
        
        return { success: true };
    } catch (error) {
        console.error('Error al cerrar sesión:', error.message);
        return { success: false, error: error.message };
    }
}

// Función para verificar si el usuario está autenticado
async function checkAuth() {
    try {
        const { data, error } = await supabase.auth.getSession();
        
        if (error) {
            throw error;
        }
        
        if (data.session) {
            // Obtener el perfil del usuario
            const { data: profile, error: profileError } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', data.session.user.id)
                .single();

            if (profileError) {
                // Si no se encuentra el perfil, intentar crearlo
                console.log('Perfil no encontrado, creando uno nuevo...');
                const { error: insertError } = await supabase
                    .from('profiles')
                    .insert({
                        id: data.session.user.id,
                        email: data.session.user.email,
                        role: 'admin'
                    });
                    
                if (insertError) {
                    throw insertError;
                }
                
                // Obtener el perfil recién creado
                const { data: newProfile, error: newProfileError } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', data.session.user.id)
                    .single();
                    
                if (newProfileError) {
                    throw newProfileError;
                }
                
                // Guardar el rol del usuario en localStorage
                localStorage.setItem('userRole', newProfile.role);
                localStorage.setItem('userId', data.session.user.id);
                
                // Actualizar los metadatos del usuario
                await supabase.auth.updateUser({
                    data: { role: newProfile.role }
                });
                
                // Actualizar la interfaz
                updateUI();
                
                // Mostrar vista principal según el rol
                showViewBasedOnRole(newProfile.role);
                
                return true;
            }
            
            // Guardar el rol del usuario en localStorage
            localStorage.setItem('userRole', profile.role);
            localStorage.setItem('userId', data.session.user.id);
            
            // Actualizar la interfaz
            updateUI();
            
            // Mostrar vista principal según el rol
            showViewBasedOnRole(profile.role);
            
            return true;
        } else {
            // Mostrar vista de login
            showView('login-view');
            return false;
        }
    } catch (error) {
        console.error('Error al verificar autenticación:', error.message);
        showView('login-view');
        return false;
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
    }
}

// Función para configurar el menú de navegación según el rol
function setupNavigation(role) {
    navMenu.innerHTML = '';
    
    // Todos los roles pueden ver las mesas
    const mesasLink = document.createElement('li');
    mesasLink.innerHTML = `<a href="#" data-view="mesas-view">Mesas</a>`;
    navMenu.appendChild(mesasLink);
    
    // Administradores y cajeros pueden ver productos
    if (role === 'admin' || role === 'cajero') {
        const productosLink = document.createElement('li');
        productosLink.innerHTML = `<a href="#" data-view="productos-view">Productos</a>`;
        navMenu.appendChild(productosLink);
        
        const inventarioLink = document.createElement('li');
        inventarioLink.innerHTML = `<a href="#" data-view="inventario-view">Inventario</a>`;
        navMenu.appendChild(inventarioLink);
        
        const reportesLink = document.createElement('li');
        reportesLink.innerHTML = `<a href="#" data-view="reportes-view">Reportes</a>`;
        navMenu.appendChild(reportesLink);
        
        const cardexLink = document.createElement('li');
        cardexLink.innerHTML = `<a href="#" data-view="cardex-view">Cardex</a>`;
        navMenu.appendChild(cardexLink);
        
        const cajaLink = document.createElement('li');
        cajaLink.innerHTML = `<a href="#" data-view="caja-view">Caja</a>`;
        navMenu.appendChild(cajaLink);
    }
    
    // Solo administradores pueden ver usuarios
    if (role === 'admin') {
        const usuariosLink = document.createElement('li');
        usuariosLink.innerHTML = `<a href="#" data-view="usuarios-view">Usuarios</a>`;
        navMenu.appendChild(usuariosLink);
    }
    
    // Agregar event listeners a los enlaces de navegación
    document.querySelectorAll('#nav-menu a').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const viewId = link.getAttribute('data-view');
            showView(viewId);
            
            // Actualizar clase activa
            document.querySelectorAll('#nav-menu a').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
        });
    });
}

// Función para mostrar la vista según el rol
function showViewBasedOnRole(role) {
    if (role === 'admin' || role === 'cajero') {
        showView('mesas-view');
    } else {
        showView('mesas-view');
    }
}

// Event Listeners
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    const result = await signIn(email, password);
    
    if (!result.success) {
        alert(`Error al iniciar sesión: ${result.error}`);
    }
});

registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;
    const role = document.getElementById('reg-role').value;
    
    const result = await signUp(email, password, role);
    
    if (result.success) {
        alert('Usuario registrado correctamente. Por favor, inicia sesión.');
        showLoginLink.click();
    } else {
        alert(`Error al registrar usuario: ${result.error}`);
    }
});

showRegisterLink.addEventListener('click', (e) => {
    e.preventDefault();
    loginContainer.style.display = 'none';
    registerContainer.style.display = 'block';
});

showLoginLink.addEventListener('click', (e) => {
    e.preventDefault();
    registerContainer.style.display = 'none';
    loginContainer.style.display = 'block';
});

logoutBtn.addEventListener('click', async () => {
    const result = await signOut();
    
    if (!result.success) {
        alert(`Error al cerrar sesión: ${result.error}`);
    }
});

// Verificar autenticación al cargar la página
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
});
// Función para configurar el menú de navegación según el rol
function setupNavigation(role) {
    navMenu.innerHTML = '';
    
    // Todos los roles pueden ver las mesas
    const mesasLink = document.createElement('li');
    mesasLink.innerHTML = `<a href="#" data-view="mesas-view"><i class="fas fa-chair"></i> Mesas</a>`;
    navMenu.appendChild(mesasLink);
    
    // Administradores y cajeros pueden ver productos
    if (role === 'admin' || role === 'cajero') {
        const productosLink = document.createElement('li');
        productosLink.innerHTML = `<a href="#" data-view="productos-view"><i class="fas fa-box"></i> Productos</a>`;
        navMenu.appendChild(productosLink);
        
        const inventarioLink = document.createElement('li');
        inventarioLink.innerHTML = `<a href="#" data-view="inventario-view"><i class="fas fa-warehouse"></i> Inventario</a>`;
        navMenu.appendChild(inventarioLink);
        
        const reportesLink = document.createElement('li');
        reportesLink.innerHTML = `<a href="#" data-view="reportes-view"><i class="fas fa-chart-bar"></i> Reportes</a>`;
        navMenu.appendChild(reportesLink);
        
        const cardexLink = document.createElement('li');
        cardexLink.innerHTML = `<a href="#" data-view="cardex-view"><i class="fas fa-clipboard-list"></i> Cardex</a>`;
        navMenu.appendChild(cardexLink);
        
        const cajaLink = document.createElement('li');
        cajaLink.innerHTML = `<a href="#" data-view="caja-view"><i class="fas fa-cash-register"></i> Caja</a>`;
        navMenu.appendChild(cajaLink);
    }
    
    // Solo administradores pueden ver usuarios
    if (role === 'admin') {
        const usuariosLink = document.createElement('li');
        usuariosLink.innerHTML = `<a href="#" data-view="usuarios-view"><i class="fas fa-users"></i> Usuarios</a>`;
        navMenu.appendChild(usuariosLink);
    }
    
    // Agregar event listeners a los enlaces de navegación
    document.querySelectorAll('#nav-menu a').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const viewId = link.getAttribute('data-view');
            showView(viewId);
            
            // Actualizar clase activa
            document.querySelectorAll('#nav-menu a').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            
            // Cerrar menú móvil en dispositivos pequeños
            if (window.innerWidth <= 992) {
                closeMobileMenu();
            }
        });
    });
}
// Función para formatear moneda
function formatCurrency(amount) {
    return new Intl.NumberFormat('es-PE', {
        style: 'currency',
        currency: 'PEN',
        minimumFractionDigits: 2
    }).format(amount);
}