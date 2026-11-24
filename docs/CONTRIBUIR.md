# Cómo contribuir

Guía para los integrantes del equipo.

## Preparar el proyecto

1. Pide que te agreguen como colaborador del repositorio en GitHub y acepta la invitación.
2. Configura Git con **tu** nombre y correo, para que los commits salgan a tu nombre:

```bash
git config --global user.name "Tu Nombre"
git config --global user.email "el-correo-de-tu-cuenta-de-github@ejemplo.com"
```

3. Clona el repositorio y sigue la *Instalación local* del [README](../README.md).

## Flujo de trabajo

```mermaid
gitGraph
    commit id: "main"
    branch docs/endpoints
    checkout docs/endpoints
    commit id: "Agrega ejemplos"
    commit id: "Corrige tabla"
    checkout main
    merge docs/endpoints id: "Pull Request"
    commit id: "siguiente"
```

1. Actualiza `main`: `git checkout main && git pull`
2. Crea una rama por tarea: `git checkout -b tipo/descripcion-corta`
3. Haz commits pequeños mientras trabajas.
4. Sube tu rama: `git push -u origin tipo/descripcion-corta`
5. En GitHub abre un **Pull Request** hacia `main`, pide revisión a un compañero y únelo cuando esté aprobado.

Nombres de rama:

| Prefijo | Para |
|---|---|
| `feat/` | Algo nuevo (`feat/filtro-por-curso`) |
| `fix/` | Corregir un error (`fix/validacion-codigo`) |
| `docs/` | Documentación (`docs/capturas-informe`) |
| `datos/` | Datos de prueba (`datos/mas-cursos`) |

## Mensajes de commit

En español, en infinitivo o presente, describiendo qué cambia y por qué:

```
Agrega validación del código de estudiante en el formulario

El servidor ya lo validaba, pero el usuario no veía el error hasta enviar.
```

Evita mensajes como "cambios", "fix" o "avance".

## Antes de abrir el Pull Request

- `npm test` en `backend/` pasa.
- `npm run build` en `frontend/` termina sin errores.
- Probaste el cambio en el navegador.
- No subes archivos `.env` ni claves: solo `.env.example`.

## Tareas abiertas para el equipo

| Tarea | Archivos |
|---|---|
| Revisar y ampliar los ejemplos de la API | `docs/API.md` |
| Probar el flujo completo y anotar evidencias para el informe | `docs/capturas/` |
| Ajustar textos de la interfaz | `frontend/src/pages/` |
| Ampliar los datos de prueba (más cursos o meses) | `backend/db/setup.js` |
