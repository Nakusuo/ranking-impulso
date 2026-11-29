# Cálculo del Índice Impulso

El código está en [`backend/src/services/indice.js`](../backend/src/services/indice.js) y sus pruebas en [`backend/test/indice.test.js`](../backend/test/indice.test.js).

## Los cuatro componentes

Cada componente se lleva a una escala de 0 a 100.

| Componente | Qué mide | Cálculo |
|---|---|---|
| **R** Rendimiento | Notas del mes | Primero, el promedio de cada curso en el mes: se promedia cada tipo de evaluación (pruebas, tareas, exposiciones, examen) y los tipos se combinan según su peso. Luego, el promedio ponderado de los cursos (priorizados valen doble) ÷ 20 × 100 |
| **M** Mejora | Cambio respecto al mes anterior | 50 + (promedio actual − promedio anterior) × 10, limitado entre 0 y 100. Sin mes anterior: 50 |
| **H** Hábitos | Constancia | Promedio de asistencia %, puntualidad %, tareas % y hora de lectura % |
| **C** Convivencia | Rúbrica del tutor | (participación + respeto + trabajo en equipo − 3) ÷ 9 × 100 |

Cursos priorizados (del Plan Nacional de Educación):

- **Primaria:** Comunicación y Matemática.
- **Secundaria:** Comunicación, Matemática, Ciencia y Tecnología e Inglés.

## Pesos según el nivel

| Nivel | Fórmula |
|---|---|
| Secundaria | Índice = 0,40 R + 0,30 M + 0,20 H + 0,10 C |
| Primaria | Índice = 0,35 R + 0,30 M + 0,20 H + 0,15 C |

En primaria la convivencia pesa más y el rendimiento un poco menos.

## Zonas

```mermaid
flowchart TD
    A[Estudiante con registro del mes] --> B{¿Promedio de notas<br/>13 o menos?}
    B -- Sí --> I[Zona Impulso<br/>plan de apoyo]
    B -- No --> C{¿Está entre los 5 con<br/>mayor índice del aula?}
    C -- Sí --> D[Zona Destacada<br/>reconocimiento y mentor]
    C -- No --> E[Zona Avance<br/>seguimiento normal]
```

- El **índice ordena** el ranking; la **zona Impulso depende solo del promedio**, para que sea fácil de entender para alumnos y familias.
- Un estudiante con promedio de 13 o menos queda en Zona Impulso **aunque su índice esté entre los 5 primeros** (por ejemplo, porque mejoró mucho). El Top 5 se elige entre los demás.
- Empates en el índice: gana el de mayor promedio; si siguen empatados, orden alfabético.

Además:

- **Top mejora:** los 5 que más subieron su promedio respecto al mes anterior (solo si subieron). Permite que alguien de la Zona Impulso también reciba reconocimiento.
- **Insignia Superación:** el mes anterior estaba en Zona Impulso y este mes ya salió.

## Ejemplo resuelto (secundaria)

Promedio del mes en cada curso, ya calculado con sus evaluaciones (P = priorizado, vale doble):

| Curso | Nota | Peso | Nota × peso |
|---|---|---|---|
| Comunicación (P) | 15 | 2 | 30 |
| Matemática (P) | 13 | 2 | 26 |
| Ciencia y Tecnología (P) | 14 | 2 | 28 |
| Inglés (P) | 16 | 2 | 32 |
| Ciencias Sociales | 17 | 1 | 17 |
| DPCC | 18 | 1 | 18 |
| Educación para el Trabajo | 16 | 1 | 16 |
| Educación Física | 19 | 1 | 19 |
| **Total** | | **12** | **186** |

Promedio = 186 ÷ 12 = **15,5** → mayor a 13, no entra a la Zona Impulso.

| Componente | Datos | Resultado |
|---|---|---|
| R | 15,5 ÷ 20 × 100 | **77,5** |
| M | Mes anterior 14,0 → subió 1,5 → 50 + 1,5 × 10 | **65,0** |
| H | Asistencia 95, puntualidad 90, tareas 85, lectura 70 → (95+90+85+70) ÷ 4 | **85,0** |
| C | Rúbrica 3, 4 y 3 → (10 − 3) ÷ 9 × 100 | **77,8** |

Índice = 0,40 × 77,5 + 0,30 × 65 + 0,20 × 85 + 0,10 × 77,8
= 31,0 + 19,5 + 17,0 + 7,78 = **75,3**

Este mismo ejemplo se puede comprobar con el código:

```bash
cd backend
node -e 'import("./src/services/indice.js").then(({ promedioPonderado, componentes, indice }) => {
  const notas = [[15,1],[13,1],[14,1],[16,1],[17,0],[18,0],[16,0],[19,0]].map(([nota, p]) => ({ nota, priorizado: !!p }));
  const promedio = promedioPonderado(notas);
  const c = componentes({ promedio, promedioAnterior: 14, registro: { asistencia_pct: 95, puntualidad_pct: 90, tareas_pct: 85, lectura_pct: 70, conv_participacion: 3, conv_respeto: 4, conv_equipo: 3 } });
  console.log(promedio, c, indice(c, "SECUNDARIA"));
})'
# 15.5 { R: 77.5, M: 65, H: 85, C: 77.8 } 75.3
```

La asistencia y la puntualidad de **H** salen de la asistencia diaria cuando el estudiante tiene al menos 5 días registrados en el mes; si no, se usa el porcentaje que escribió el tutor.

Un estudiante entra al ranking del mes cuando tiene notas y su registro de hábitos y convivencia; si falta alguno, aparece en la lista "sin registro".

Con el ranking listo, el sistema propone los beneficios del mes: ver [BENEFICIOS.md](BENEFICIOS.md).

## Pruebas automáticas

`npm test` en `backend/` comprueba:

1. Los cursos priorizados pesan doble.
2. Los componentes quedan entre 0 y 100 en los extremos.
3. La mejora suma 10 por punto y se limita a 100.
4. Primaria y secundaria usan pesos distintos.
5. Promedio de 13 o menos es Zona Impulso aunque el índice sea alto; el Top 5 sale de los demás; los puestos son consecutivos; quien no tiene registro queda fuera.
6. La insignia Superación se activa al salir de la Zona Impulso.
