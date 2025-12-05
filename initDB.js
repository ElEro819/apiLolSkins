// initDB.js
const pool = require('./db');

async function iniciarDB() {
  try {
    await pool.query(`
     CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  correo VARCHAR(100) UNIQUE NOT NULL,
  password VARCHAR(200) NOT NULL,
  telefono VARCHAR(20),
  region VARCHAR(100),
  comuna VARCHAR(100),
  direccion VARCHAR(200),
  rol VARCHAR(20) DEFAULT 'usuario'
);

    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS productos (
        id SERIAL PRIMARY KEY,
        nombre VARCHAR(100) NOT NULL,
        precio INT NOT NULL,
        imagen VARCHAR(500) NOT NULL
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS compras (
        id SERIAL PRIMARY KEY,
        usuario_id INT REFERENCES usuarios(id),
        fecha TIMESTAMP DEFAULT NOW(),
        total INT NOT NULL
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS compra_detalle (
        id SERIAL PRIMARY KEY,
        compra_id INT REFERENCES compras(id),
        producto_id INT REFERENCES productos(id),
        cantidad INT NOT NULL
      );
    `);

    console.log("✔ Todas las tablas listas.");
  } catch (error) {
    console.error("❌ Error creando tablas:", error);
  }
}

module.exports = iniciarDB;
