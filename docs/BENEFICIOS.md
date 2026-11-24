# Beneficios e impulsos

El código está en [`backend/src/services/beneficios.js`](../backend/src/services/beneficios.js) y sus pruebas en [`backend/test/beneficios.test.js`](../backend/test/beneficios.test.js).

## Cómo funciona

```mermaid
flowchart TD
    A[Pruebas semanales + hábitos del mes] --> B[Ranking del mes<br/>índice, puesto, zona]
    B --> C[Reglas: el sistema propone<br/>beneficios con su motivo]
    A2[Rankings de todo el año] --> C2[En el último mes:<br/>propuestas anuales]
    C --> D{Tutor}
    C2 --> D
    D -- Aprueba --> E[Queda en el historial del estudiante<br/>y lo ve en su portal]
    D -- Descarta --> F[No se entrega este mes]
    D -- Deshacer --> C
    B --> G[Zona Impulso: impulsos sugeridos<br/>según su curso más bajo y sus hábitos]
    G --> H[El tutor los agrega, edita<br/>y marca logrados o no]
```

1. Las **propuestas se calculan al momento** con el ranking del mes; no se guardan.
2. Lo que se guarda es la **decisión del tutor** (tabla `decisiones_beneficio`): aprobado o descartado, quién y cuándo.
3. **Lo aprobado no se quita**: si después cambia una nota y la regla ya no lo propone, el beneficio aprobado sigue apareciendo.
4. Los **impulsos** (tabla `metas`) son metas cortas del plan de apoyo. El sistema sugiere hasta 3; el tutor puede escribir otras.

## Reglas del mes

| Beneficio | Tipo | Se propone a | Motivo que se muestra |
|---|---|---|---|
| Diploma del mes | Reconocimiento | Zona Destacada (Top 5) | Puesto e índice |
| Insignia Destacado | Reconocimiento | Zona Destacada | Puesto e índice |
| Rol de mentor par | Oportunidad | Zona Destacada | Promedio |
| Elegir una actividad del aula | Reconocimiento | Zona Destacada, solo primaria | Puesto e índice |
| Mención Top mejora | Reconocimiento | Los 5 que más subieron su promedio (si subieron) | Cuántos puntos subió |
| Insignia Superación | Reconocimiento | Quien pasó de 13 o menos a más de 13 | Promedio anterior y actual |
| Lector del mes | Reconocimiento | Primaria: mayor % de hora de lectura (90 % o más) | Porcentaje cumplido |
| Plan de apoyo | Apoyo | Zona Impulso | Promedio del mes |
| Reforzamiento | Apoyo | Zona Impulso | Su curso con el promedio más bajo |
| Mentor asignado | Apoyo | Zona Impulso | Un compañero del Top 5 lo acompaña |

La Mención Top mejora puede ir a alguien de la Zona Impulso: así también recibe reconocimiento quien está remontando.

## Reglas anuales (cierre del año)

Se proponen en el **último mes del año escolar** (en los datos de prueba, noviembre), con el **promedio de los índices mensuales** de todo el año. Solo entran quienes fueron evaluados al menos la mitad de los meses y tienen promedio anual mayor a 13.

| Beneficio | Se propone a |
|---|---|
| Media beca | Top 5 del año en el aula |
| Orientación para postular al COAR | Top 5 del año, secundaria desde 2.° |
| Orientación universitaria | Top 5 del año, 4.° y 5.° de secundaria |
| Descuento en la pensión | Quien más subió su promedio entre el primer y el último mes |

## Impulsos sugeridos

Para cada estudiante de la Zona Impulso se sugieren hasta 3 metas, en este orden:

1. Subir su **curso más bajo** a 14 o más en las pruebas del mes siguiente.
2. Entregar todas las tareas, si cumplió menos del 85 %.
3. Leer 20 minutos diarios, si cumplió menos del 75 % de la hora de lectura.
4. Asistir todos los días, si su asistencia fue menor al 90 %.
5. Llegar a tiempo, si su puntualidad fue menor al 85 %.
6. Superar el promedio de 13 el mes siguiente.

Cada impulso tiene un estado: **en curso**, **lograda** o **no lograda**. El estudiante los ve en su portal.

## Lo que ve cada uno

| Quién | Qué ve |
|---|---|
| Tutor | Todas las propuestas de su aula con motivo, botones Aprobar, Descartar, Deshacer y "Aprobar los N propuestos"; los impulsos de su Zona Impulso |
| Estudiante | Solo lo **aprobado**: insignias con cuántas veces las ganó, beneficios por mes y sus impulsos con estado |
| Dirección | Lo mismo que el tutor, en cualquier aula |
