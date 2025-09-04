-- Tabla de perfiles de usuario
CREATE TABLE profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  email TEXT,
  role TEXT DEFAULT 'mesero' CHECK (role IN ('admin', 'cajero', 'mesero')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de mesas
CREATE TABLE mesas (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  estado TEXT DEFAULT 'libre' CHECK (estado IN ('libre', 'ocupada')),
  color TEXT DEFAULT 'negro'
);

-- Tabla de categorías
CREATE TABLE categorias (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL
);

-- Tabla de productos
CREATE TABLE productos (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  descripcion TEXT,
  precio DECIMAL(10,2) NOT NULL,
  categoria_id INTEGER REFERENCES categorias(id),
  stock INTEGER,
  imagen_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de pedidos
CREATE TABLE pedidos (
  id SERIAL PRIMARY KEY,
  mesa_id INTEGER REFERENCES mesas(id),
  estado TEXT DEFAULT 'abierto' CHECK (estado IN ('abierto', 'cerrado', 'pagado')),
  total DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  cerrado_at TIMESTAMP WITH TIME ZONE
);

-- Tabla de detalle de pedidos
CREATE TABLE pedido_productos (
  id SERIAL PRIMARY KEY,
  pedido_id INTEGER REFERENCES pedidos(id) ON DELETE CASCADE,
  producto_id INTEGER REFERENCES productos(id),
  cantidad INTEGER NOT NULL,
  precio_unitario DECIMAL(10,2) NOT NULL,
  notas TEXT
);

-- Tabla de inventario
CREATE TABLE inventario (
  id SERIAL PRIMARY KEY,
  producto_id INTEGER REFERENCES productos(id),
  tipo TEXT CHECK (tipo IN ('entrada', 'salida')),
  cantidad INTEGER NOT NULL,
  motivo TEXT,
  fecha TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de caja
CREATE TABLE caja (
  id SERIAL PRIMARY KEY,
  usuario_id UUID REFERENCES profiles(id),
  apertura TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  cierre TIMESTAMP WITH TIME ZONE,
  monto_inicial DECIMAL(10,2) DEFAULT 0,
  monto_final DECIMAL(10,2),
  estado TEXT DEFAULT 'abierta' CHECK (estado IN ('abierta', 'cerrada'))
);

-- Tabla de movimientos de caja
CREATE TABLE movimientos_caja (
  id SERIAL PRIMARY KEY,
  caja_id INTEGER REFERENCES caja(id),
  tipo TEXT CHECK (tipo IN ('ingreso', 'egreso')),
  monto DECIMAL(10,2) NOT NULL,
  concepto TEXT,
  fecha TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insertar mesas por defecto
INSERT INTO mesas (nombre, estado, color) VALUES 
('Mesa 1', 'libre', 'negro'),
('Mesa 2', 'libre', 'negro'),
('Mesa 3', 'libre', 'negro'),
('Mesa 4', 'libre', 'negro'),
('Mesa 5', 'libre', 'negro'),
('Mesa 6', 'libre', 'negro'),
('Mesa 7', 'libre', 'negro'),
('Mesa 8', 'libre', 'negro'),
('Mesa 9', 'libre', 'negro'),
('Mesa 10', 'libre', 'negro');

-- Insertar categorías por defecto
INSERT INTO categorias (nombre) VALUES 
('Bebidas'),
('Platos Fuertes'),
('Entradas'),
('Postres'),
('Adicionales');

-- Habilitar RLS (Row Level Security)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE mesas ENABLE ROW LEVEL SECURITY;
ALTER TABLE productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedido_productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventario ENABLE ROW LEVEL SECURITY;
ALTER TABLE caja ENABLE ROW LEVEL SECURITY;
ALTER TABLE movimientos_caja ENABLE ROW LEVEL SECURITY;

-- Políticas de RLS
CREATE POLICY "Permitir lectura a todos los usuarios autenticados" ON profiles FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Permitir a los usuarios ver su propio perfil" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Permitir a los usuarios insertar su propio perfil" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Permitir a los administradores gestionar perfiles" ON profiles FOR ALL USING (auth.uid() = id OR (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin');

CREATE POLICY "Permitir acceso a mesas a todos los usuarios autenticados" ON mesas FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Permitir acceso a productos a todos los usuarios autenticados" ON productos FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Permitir a administradores y cajeros gestionar productos" ON productos FOR ALL USING ((SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'cajero'));

CREATE POLICY "Permitir acceso a pedidos a todos los usuarios autenticados" ON pedidos FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Permitir acceso a detalle de pedidos a todos los usuarios autenticados" ON pedido_productos FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Permitir acceso a inventario a todos los usuarios autenticados" ON inventario FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Permitir a administradores y cajeros gestionar inventario" ON inventario FOR ALL USING ((SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'cajero'));

CREATE POLICY "Permitir acceso a caja a todos los usuarios autenticados" ON caja FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Permitir a administradores y cajeros gestionar caja" ON caja FOR ALL USING ((SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'cajero'));

CREATE POLICY "Permitir acceso a movimientos de caja a todos los usuarios autenticados" ON movimientos_caja FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Permitir a administradores y cajeros gestionar movimientos de caja" ON movimientos_caja FOR ALL USING ((SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'cajero'));

-- Función para manejar el registro de usuarios
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, role)
  VALUES (new.id, new.email, 'admin');
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger para crear perfil automáticamente al registrar un usuario
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE handle_new_user();