# Historial de Mega Prime en Supabase

La integración de la rama `main` toma las versiones de `supabase/migrations/`.
El 20 de diciembre de 2026 se cotejaron 68 versiones con la base activa. Se
conservaron los 31 archivos existentes y se recuperaron los 37 ausentes con
sus marcas de tiempo originales. Todas estaban aplicadas en Supabase.

El archivo `history-20261220.json` registra los nombres y las sumas SHA-256 de
las copias en Git con saltos de línea LF. No hace falta editarlo para agregar
versiones. Comprueba la integridad local. Los textos anteriores de Git pueden
diferir de los que guarda Supabase, que concilia por versión. En la copia pública de
`20261208054503` se ajusta el esquema de búsqueda de la función de acceso
preexistente sin publicar la identidad del propietario ni sustituir su condición.

## Cambios posteriores

1. Crear una migración con una marca de tiempo única en la carpeta de la
   integración. Revisar el SQL y excluir credenciales o datos personales.
2. Ejecutar `python3 scripts/check-migrations.py` desde la raíz y revisar el cambio
   en una rama. La validación en GitHub también comprueba que no se hayan borrado
   ni sustituido versiones anteriores.
3. Tras integrar, comprobar el resultado de Supabase para el mismo commit en
   `main`. Si un cambio se aplicó directamente, recuperar la versión original
   desde su historial antes de publicar otro cambio. Usar otra fecha para el
   mismo SQL puede hacer que se ejecute dos veces.

Para comparar con la base, obtener únicamente la columna de versiones con esta
consulta de lectura y guardar su resultado fuera del repositorio en un archivo
de texto, sin encabezado y con una versión por línea.

```sql
select version from supabase_migrations.schema_migrations order by version;
```

```sh
python3 scripts/check-migrations.py --remote /ruta/al/listado.txt
```

Una diferencia indica si faltan archivos en Git o si hay versiones pendientes en
Supabase. El control local no consulta la base ni cambia el historial remoto.

## Alcance

Este historial corresponde a una base que ya tenía tablas, permisos y funciones.
No es un instalador para una base vacía. Las carpetas `migraciones/` y
`backend/supabase/migrations/` tienen otros usos y fechas. No mezclar esas
secuencias ni ejecutar de nuevo el instalador en producción.
