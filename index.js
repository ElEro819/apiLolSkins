const express = require("express");
const cors = require("cors");
const pool = require("./db");
const iniciarDB = require("./initDB");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(cors());

// Inicializar BD (crea tablas si no existen)
iniciarDB();

// --------------------------------------------------------
// 🛡 MIDDLEWARE PARA VERIFICAR TOKEN
// --------------------------------------------------------
const verificarToken = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader)
    return res.status(401).json({ error: "Token requerido" });

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = decoded; // ← usuario.id, usuario.correo, usuario.rol
    next();
  } catch (error) {
    return res.status(401).json({ error: "Token inválido" });
  }
};

// --------------------------------------------------------
// 📌 RUTAS CATEGORÍAS
// --------------------------------------------------------

// Obtener categorías
app.get("/categorias", async (req, res) => {
  const result = await pool.query("SELECT * FROM categorias ORDER BY id ASC");
  res.json(result.rows);
});

// Crear categoría
app.post("/categorias", async (req, res) => {
  const { nombre } = req.body;

  const result = await pool.query(
    `INSERT INTO categorias (nombre) VALUES ($1) RETURNING *`,
    [nombre]
  );

  res.json(result.rows[0]);
});

// --------------------------------------------------------
// 📌 RUTAS PRODUCTOS
// --------------------------------------------------------

// Obtener todos los productos (con categoría)
app.get("/productos", async (req, res) => {
  const result = await pool.query(`
    SELECT p.*, c.nombre AS categoria
    FROM productos p
    LEFT JOIN categorias c ON c.id = p.categoria_id
    ORDER BY p.id DESC
  `);
  res.json(result.rows);
});

// Crear producto
app.post("/productos", async (req, res) => {
  const { nombre, precio, imagen, categoria_id } = req.body;

  const result = await pool.query(
    `INSERT INTO productos (nombre, precio, imagen, categoria_id)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [nombre, precio, imagen, categoria_id]
  );

  res.status(201).json(result.rows[0]);
});

// Eliminar producto
app.delete("/productos/:id", async (req, res) => {
  const { id } = req.params;
  await pool.query(`DELETE FROM productos WHERE id = $1`, [id]);
  res.json({ message: "Producto eliminado" });
});

// --------------------------------------------------------
// 📌 RUTAS COMPRAS
// --------------------------------------------------------

// Registrar una compra
app.post("/compras", verificarToken, async (req, res) => {
  try {
    const usuario_id = req.usuario.id;
    const { carrito, total } = req.body;

    const compra = await pool.query(
      `
      INSERT INTO compras (usuario_id, total)
      VALUES ($1, $2) RETURNING *
      `,
      [usuario_id, total]
    );

    const compra_id = compra.rows[0].id;

    // Insertar detalle
    for (const item of carrito) {
      await pool.query(
        `
        INSERT INTO compra_detalle (compra_id, producto_id, cantidad)
        VALUES ($1, $2, $3)
      `,
        [compra_id, item.id, item.cantidad]
      );
    }

    res.json({ message: "Compra registrada correctamente" });
  } catch (error) {
    console.error("Error al registrar compra:", error);
    res.status(500).json({ error: "Error al registrar compra" });
  }
});

// Obtener todas las compras
app.get("/compras", async (req, res) => {
  const result = await pool.query(`SELECT * FROM compras ORDER BY id DESC`);
  res.json(result.rows);
});

// Obtener cantidad de compras
app.get("/compras/count", async (req, res) => {
  const result = await pool.query(`SELECT COUNT(*) FROM compras`);
  res.json(Number(result.rows[0].count));
});

// --------------------------------------------------------
// 📌 RUTAS USUARIOS
// --------------------------------------------------------

// Crear usuario
app.post("/usuarios", async (req, res) => {
  try {
    const { nombre, correo, password, telefono, region, comuna, direccion } =
      req.body;

    const existe = await pool.query(
      `SELECT * FROM usuarios WHERE correo = $1`,
      [correo]
    );

    if (existe.rows.length > 0) {
      return res.status(400).json({ error: "El correo ya está registrado" });
    }

    const nuevo = await pool.query(
      `INSERT INTO usuarios (nombre, correo, password, telefono, region, comuna, direccion)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [nombre, correo, password, telefono, region, comuna, direccion]
    );

    res.status(201).json(nuevo.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al registrar usuario" });
  }
});

// Login con token
app.post("/usuarios/login", async (req, res) => {
  try {
    const { correo, password } = req.body;

    const result = await pool.query(
      "SELECT * FROM usuarios WHERE correo = $1 AND password = $2",
      [correo, password]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Credenciales incorrectos" });
    }

    const usuario = result.rows[0];

    const token = jwt.sign(
      {
        id: usuario.id,
        correo: usuario.correo,
        rol: usuario.rol,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES || "7d" }
    );

    res.json({ usuario, token });
  } catch (error) {
    console.error("Error en login:", error);
    res.status(500).json({ error: "Error al iniciar sesión" });
  }
});

// Obtener usuarios
app.get("/usuarios", async (req, res) => {
  const result = await pool.query("SELECT * FROM usuarios ORDER BY id DESC");
  res.json(result.rows);
});

// --------------------------------------------------------
// 🔥 INICIAR SERVIDOR
// --------------------------------------------------------
app.listen(PORT, "0.0.0.0", () => {
  console.log(`🔥 API corriendo en puerto ${PORT}`);
});
