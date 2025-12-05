// servidor-express-completo.js
const express = require('express');
const Joi = require('joi');
const morgan = require('morgan');
const fs = require('fs-extra');
const path = require('path');
const { stringify } = require('csv-stringify');

const app = express();

app.use(express.json());

// Crear carpeta logs si no existe
fs.ensureDirSync(path.join(__dirname, 'logs'));

// Logger con morgan que escribe en archivo
const logStream = fs.createWriteStream(path.join(__dirname, 'logs', 'access.log'), { flags: 'a' });
app.use(morgan('combined', { stream: logStream }));

// Base de datos simulada
let tareas = [
  { id: 1, titulo: 'Aprender Express', descripcion: 'Completar tutorial', completada: false, fechaCreacion: new Date().toISOString() },
  { id: 2, titulo: 'Crear API', descripcion: 'Implementar endpoints REST', completada: true, fechaCreacion: new Date().toISOString() },
  { id: 3, titulo: 'Testing', descripcion: 'Probar con Postman', completada: false, fechaCreacion: new Date().toISOString() }
];
let siguienteId = 4;

// Esquema Joi para validar tarea completa
const esquemaTareaCompleta = Joi.object({
  titulo: Joi.string().min(3).required(),
  descripcion: Joi.string().allow('').optional(),
  completada: Joi.boolean().optional()
});

// Esquema Joi para validar tarea parcial (PATCH)
const esquemaTareaParcial = Joi.object({
  titulo: Joi.string().min(3).optional(),
  descripcion: Joi.string().allow('').optional(),
  completada: Joi.boolean().optional()
}).min(1);

// Helper para encontrar tarea
function encontrarTarea(id) {
  return tareas.find(t => t.id === parseInt(id));
}

// Rutas de la API

// GET / - Información de la API
app.get('/', (req, res) => {
  res.json({
    mensaje: 'API de Gestión de Tareas con Express.js',
    version: '1.0.0',
    endpoints: {
      'GET /': 'Esta información',
      'GET /tareas': 'Listar tareas',
      'GET /tareas/:id': 'Obtener tarea específica',
      'POST /tareas': 'Crear nueva tarea',
      'PUT /tareas/:id': 'Actualizar tarea completa',
      'PATCH /tareas/:id': 'Actualizar tarea parcial',
      'DELETE /tareas/:id': 'Eliminar tarea',
      'GET /estadisticas': 'Estadísticas de tareas',
      'GET /tareas/buscar': 'Búsqueda avanzada de tareas',
      'GET /exportar/csv': 'Exportar tareas en CSV'
    },
    ejemplos: {
      crear: 'POST /tareas con body: {"titulo": "Mi tarea", "descripcion": "Descripción"}',
      filtrar: 'GET /tareas?completada=false',
      buscar: 'GET /tareas?q=express'
    }
  });
});

// GET /tareas - Listar todas las tareas
app.get('/tareas', (req, res) => {
  let resultados = [...tareas];
  const { completada, q, ordenar } = req.query;

  // Filtrar por estado
  if (completada !== undefined) {
    const filtroCompletada = completada === 'true';
    resultados = resultados.filter(t => t.completada === filtroCompletada);
  }

  // Buscar por texto
  if (q) {
    const termino = q.toLowerCase();
    resultados = resultados.filter(t =>
      t.titulo.toLowerCase().includes(termino) ||
      t.descripcion.toLowerCase().includes(termino)
    );
  }

  // Ordenar
  if (ordenar === 'titulo') {
    resultados.sort((a, b) => a.titulo.localeCompare(b.titulo));
  } else if (ordenar === 'fecha') {
    resultados.sort((a, b) => new Date(a.fechaCreacion) - new Date(b.fechaCreacion));
  }

  res.json({
    total: resultados.length,
    tareas: resultados,
    filtros: req.query
  });
});

// GET /tareas/:id - Obtener tarea específica
app.get('/tareas/:id', (req, res) => {
  const tarea = encontrarTarea(req.params.id);

  if (!tarea) {
    return res.status(404).json({ error: 'Tarea no encontrada' });
  }

  res.json(tarea);
});

// POST /tareas - Crear nueva tarea con validación Joi
app.post('/tareas', (req, res) => {
  const { error, value } = esquemaTareaCompleta.validate(req.body);

  if (error) {
    return res.status(400).json({
      error: 'Datos inválidos',
      detalles: error.details.map(d => d.message)
    });
  }

  const nuevaTarea = {
    id: siguienteId++,
    titulo: value.titulo,
    descripcion: value.descripcion || '',
    completada: value.completada || false,
    fechaCreacion: new Date().toISOString()
  };

  tareas.push(nuevaTarea);

  res.status(201).json({
    mensaje: 'Tarea creada exitosamente',
    tarea: nuevaTarea
  });
});

// PUT /tareas/:id - Actualizar tarea completa con validación Joi
app.put('/tareas/:id', (req, res) => {
  const tarea = encontrarTarea(req.params.id);

  if (!tarea) {
    return res.status(404).json({ error: 'Tarea no encontrada' });
  }

  const { error, value } = esquemaTareaCompleta.validate(req.body);

  if (error) {
    return res.status(400).json({
      error: 'Datos inválidos',
      detalles: error.details.map(d => d.message)
    });
  }

  tarea.titulo = value.titulo;
  tarea.descripcion = value.descripcion || '';
  tarea.completada = value.completada || false;
  tarea.fechaActualizacion = new Date().toISOString();

  res.json({
    mensaje: 'Tarea actualizada completamente',
    tarea
  });
});

// PATCH /tareas/:id - Actualizar tarea parcial con validación Joi
app.patch('/tareas/:id', (req, res) => {
  const tarea = encontrarTarea(req.params.id);

  if (!tarea) {
    return res.status(404).json({ error: 'Tarea no encontrada' });
  }

  const { error, value } = esquemaTareaParcial.validate(req.body);

  if (error) {
    return res.status(400).json({
      error: 'Datos inválidos',
      detalles: error.details.map(d => d.message)
    });
  }

  if (value.titulo !== undefined) tarea.titulo = value.titulo;
  if (value.descripcion !== undefined) tarea.descripcion = value.descripcion;
  if (value.completada !== undefined) tarea.completada = value.completada;
  tarea.fechaActualizacion = new Date().toISOString();

  res.json({
    mensaje: 'Tarea actualizada parcialmente',
    tarea
  });
});

// DELETE /tareas/:id - Eliminar tarea
app.delete('/tareas/:id', (req, res) => {
  const indice = tareas.findIndex(t => t.id === parseInt(req.params.id));

  if (indice === -1) {
    return res.status(404).json({ error: 'Tarea no encontrada' });
  }

  const tareaEliminada = tareas.splice(indice, 1)[0];

  res.json({
    mensaje: 'Tarea eliminada exitosamente',
    tarea: tareaEliminada
  });
});

// NUEVAS FUNCIONALIDADES

// Endpoint estadísticas: conteo de tareas por estado
app.get('/estadisticas', (req, res) => {
  const total = tareas.length;
  const completadas = tareas.filter(t => t.completada).length;
  const pendientes = total - completadas;

  res.json({
    total,
    completadas,
    pendientes,
    porcentajeCompletadas: total === 0 ? '0%' : ((completadas / total) * 100).toFixed(2) + '%'
  });
});

// Endpoint búsqueda avanzada con filtros combinados
app.get('/tareas/buscar', (req, res) => {
  let resultados = [...tareas];
  const { completada, q, ordenar, desde, hasta } = req.query;

  if (completada !== undefined) {
    const filtroCompletada = completada === 'true';
    resultados = resultados.filter(t => t.completada === filtroCompletada);
  }

  if (q) {
    const termino = q.toLowerCase();
    resultados = resultados.filter(t =>
      t.titulo.toLowerCase().includes(termino) ||
      t.descripcion.toLowerCase().includes(termino)
    );
  }

  if (desde) {
    const desdeDate = new Date(desde);
    resultados = resultados.filter(t => new Date(t.fechaCreacion) >= desdeDate);
  }
  if (hasta) {
    const hastaDate = new Date(hasta);
    resultados = resultados.filter(t => new Date(t.fechaCreacion) <= hastaDate);
  }

  if (ordenar === 'titulo') {
    resultados.sort((a, b) => a.titulo.localeCompare(b.titulo));
  } else if (ordenar === 'fecha') {
    resultados.sort((a, b) => new Date(a.fechaCreacion) - new Date(b.fechaCreacion));
  }

  res.json({
    total: resultados.length,
    tareas: resultados,
    filtros: req.query
  });
});

// Endpoint para exportar tareas en CSV
app.get('/exportar/csv', (req, res) => {
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="tareas.csv"');

  const columnas = ['id', 'titulo', 'descripcion', 'completada', 'fechaCreacion', 'fechaActualizacion'];

  const datos = tareas.map(t => columnas.map(col => t[col] || ''));

  stringify([columnas, ...datos], (err, output) => {
    if (err) {
      return res.status(500).json({ error: 'Error generando CSV' });
    }
    res.send(output);
  });
});

// Middleware de manejo de errores
app.use((error, req, res, next) => {
  console.error('Error:', error);

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido' });
  }

  res.status(500).json({
    error: 'Error interno del servidor',
    mensaje: process.env.NODE_ENV === 'development' ? error.message : 'Algo salió mal'
  });
});

// Middleware 404
app.use((req, res) => {
  res.status(404).json({
    error: 'Ruta no encontrada',
    metodo: req.method,
    ruta: req.url,
    sugerencias: [
      'GET / - Información de la API',
      'GET /tareas - Listar tareas',
      'POST /tareas - Crear tarea'
    ]
  });
});

// Iniciar servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 API REST con Express.js ejecutándose en http://localhost:${PORT}`);
  console.log(`📖 Documentación en http://localhost:${PORT}`);
  console.log(`🧪 Prueba los endpoints con curl o Postman`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Cerrando servidor...');
  process.exit(0);
});
