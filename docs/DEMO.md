# Guía para exponer

Recorrido sugerido para presentar el sistema con los datos de prueba (unos 20 minutos). Todas las cuentas usan la contraseña `Impulso2026`; en el login se pueden tocar para llenar el formulario.

La demo se comporta como si hoy fuera el **domingo 29 de noviembre de 2026** (`FECHA_DEMO`, ver [DESPLIEGUE.md](DESPLIEGUE.md)). Noviembre sigue abierto: falta la prueba de la semana 4 y los beneficios del mes están por revisar.

## Antes de empezar

- Abrir el front publicado en una ventana privada, para no arrastrar sesiones de ensayos.
- Si en los ensayos se cambiaron datos, reiniciar la base la noche anterior (paso 2 de "Publicar la demo" en [DESPLIEGUE.md](DESPLIEGUE.md)).
- Tener abiertas dos pestañas: una para la dirección y otra para ir cambiando de cuenta.

## 1. El problema y la idea (5 min, con la presentación)

Abrir `/presentacion` en el front publicado (también hay un enlace en el login) y pulsar F para pantalla completa. Se avanza con clic o con la flecha derecha; algunas diapositivas muestran su contenido paso a paso. Partes para tocar en vivo:

- **El problema:** el botón "¿Y con Ranking Impulso?" muestra el mismo bimestre con la alerta en la semana 3.
- **Qué mide el índice:** los botones Secundaria y Primaria cambian los pesos de las barras.
- **Las tres zonas:** tocar una zona muestra quiénes están en ella y qué reciben.
- **Para quién es** y **Apoyo a tiempo:** cada opción muestra su pantalla real del sistema.

El equipo y el curso de la portada se completan en `EQUIPO` y `CURSO`, al inicio de `frontend/src/pages/presentacion/Presentacion.jsx`. La última diapositiva tiene el botón "Probar el sistema", que lleva al login para seguir con esta guía.

## 2. Profesor: registrar notas (3 min)

Cuenta: `docente.matematica@impulso.edu.pe`

1. Inicio: "Por hacer" avisa cuántos estudiantes de sus cursos están en inicio (C).
2. Matemática de 3.° B, botón **Registrar notas**. Es un registro tipo Excel: cada celda se guarda al salir de ella.
3. **Nueva evaluación**: prueba semanal del 27 de noviembre (la semana 4 que falta). Escribir algunas notas y mostrar que el promedio del bimestre se recalcula al instante.
4. **Ver estudiantes**: promedio del mes, cambio respecto a octubre, asistencia y quién necesita refuerzo.
5. Tocar a **Castro Salazar, Fernanda**: su ficha con el promedio mes a mes junto al del aula y sus notas del año. Dejarle una observación para la tutora.

## 3. Tutora: el ranking y las decisiones (5 min)

Cuenta: `tutor.secundaria@impulso.edu.pe` (Carmen Rojas, 3.° B)

1. Inicio, **Por hacer**: alertas tempranas, hábitos por registrar, beneficios por revisar, la observación que acaba de llegar, una mentoría sin sesión y un pedido de contraseña de una familia.
2. **Ranking** de noviembre: zonas, podio del Top 5, Top mejora y la Zona Impulso mes a mes. Cambiar a octubre: aparece el aviso de que el mes ya cerró y su ranking quedó guardado.
3. **Alertas tempranas**: Fernanda pasó de más de 13 en octubre a 13 o menos en noviembre y entra a la Zona Impulso (las cifras exactas dependen de las notas que se pusieron en el paso 2). Marcarla como atendida con un comentario.
4. **Beneficios**: el sistema propone y la tutora aprueba o descarta. Agregar un impulso (meta corta) sugerido.
5. **Mentoría par**: Fernanda tiene de mentor a un compañero del Top 5, al día. La otra pareja no se reúne desde el 5 de noviembre. Registrar una sesión.
6. **Observaciones**: la que escribió el profesor, marcarla como leída.

## 4. Estudiante y familia (3 min)

Cuenta: `estudiante.secundaria@impulso.edu.pe` (Fernanda)

- Su zona explicada en simple, su promedio por mes con la línea de 13, sus impulsos, su mentoría y su libreta.

Cuenta: DNI `40000261` (el padre de Fernanda y de su hermano de 5.° A)

- Ve a sus dos hijos. En Fernanda: consejos para ayudar en casa según sus notas y hábitos, la mentoría (sin el nombre del compañero), los mensajes de la tutora y la libreta en PDF.

## 5. Dirección: el colegio completo (5 min)

Cuenta: `director@impulso.edu.pe`

1. **Panel del colegio**: promedio general, zonas, Zona Impulso mes a mes y la comparación por aula, por grado y por curso (las columnas se ordenan al tocarlas).
2. **Avance de notas**: Jorge Salinas lleva 33 días sin registrar Arte y Educación Física en 2.° A; Paul Medina, 16 días sin registrar Inglés en 4.° A y 5.° A.
3. **Correcciones**: un bimestre cerrado solo cambia con una corrección aprobada. Para mostrarlo: con el profesor de Matemática, en el bimestre 3 (cerrado), tocar una nota y pedir la corrección; luego aprobarla aquí.
4. **Auditoría de notas**: filtrar por "Corrección aprobada" y ver quién cambió qué nota y cuándo, incluidas las del paso 2 de esta guía.
5. **Pedidos de contraseña**: crear una contraseña temporal. Si se entra con ella, el sistema obliga a cambiarla antes de seguir.

Cuenta opcional: `subdireccion.primaria@impulso.edu.pe` ve lo mismo, pero solo de primaria, y no entra a la configuración del colegio.

## 6. Cierre (1 min)

- Cada colegio tiene su propia instalación. El año escolar se configura (bimestres o trimestres, cursos, aulas, profesores) y al cerrarlo se pasa de grado a los estudiantes.
- Seguridad: JWT, permisos por rol y por aula, contraseñas con bcrypt, auditoría de notas.
- Fuera de alcance por ahora: avisos por correo o WhatsApp.

## Si algo falla en vivo

| Qué pasa | Qué hacer |
|---|---|
| La primera carga tarda | Es el arranque en frío de Vercel y Neon: esperar unos segundos y recargar |
| "La sesión expiró" | El token dura 8 horas: volver a entrar |
| Los datos no son los de esta guía | Se cambiaron en un ensayo: reiniciar la base (paso 2 de "Publicar la demo") |
