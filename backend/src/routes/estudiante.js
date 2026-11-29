import { Router } from 'express';
import { avanceDelEstudiante, fichaEstudiante, libretaDelEstudiante } from '../services/portal.js';

// Portal del estudiante: solo ve sus propios datos.
const router = Router();

// GET /api/mi-avance?periodo=ID (sin periodo: el mes en curso)
router.get('/mi-avance', async (req, res) => {
  const yo = await fichaEstudiante({ usuarioId: req.usuario.id });
  res.json(await avanceDelEstudiante(yo, req.query.periodo));
});

// GET /api/mi-libreta?tramo=N → mi libreta del bimestre: promedio y letra de cada curso, y mi asistencia
router.get('/mi-libreta', async (req, res) => {
  const yo = await fichaEstudiante({ usuarioId: req.usuario.id });
  res.json(await libretaDelEstudiante(yo, req.query.tramo));
});

export default router;
