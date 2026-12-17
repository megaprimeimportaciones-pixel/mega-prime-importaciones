# Estado verificable

## Validación automatizada de producción

El flujo de GitHub Actions ejecuta antes de publicar en `main`:

1. `node tests/core.mjs`: sintaxis de scripts inline, configuración, cliente REST, sesiones, validación y subida de archivos, importación XLS/XLSX, scripts del panel y recorrido de cotización del catálogo digital independiente.
2. `node tests/estimator.mjs`: cálculos de importación y compra local, tarifas NMF/TLC, cronogramas, componentes mixtos y específicos, partidas de 6/10 dígitos, Decreto 530, Excel, márgenes, costos y reportes.
3. `node tests/permissions.mjs` con PostgreSQL embebido PGlite 0.3.14: reproduce la secuencia SQL de `migraciones/`, roles propietario/editor/anónimo, RLS, registro de módulos, publicación con control de revisión, sesiones revocadas, Storage simulado y operaciones protegidas.

La publicación de GitHub Pages queda bloqueada si falla cualquiera de esas pruebas. El flujo de validación también se ejecuta cuando cambian `migraciones/` o `supabase/`.

PGlite ejecuta PostgreSQL real, pero Auth y Storage son simulados: no sustituye una prueba de integración contra todos los servicios de Supabase ni una prueba de penetración.

## Comprobaciones públicas realizadas

Se verificó que responden la portada, el catálogo digital, la entrada de preliquidación y las páginas públicas de tejas/cubiertas, policarbonato, cielo raso PVC, WPC, pisos SPC/acabados y herramientas/maquinaria. Se comprobaron los enlaces de navegación y los destinos públicos de contacto. El catálogo independiente ahora prepara la cotización con el número oficial configurado para ventas/cotizaciones, mientras que el catálogo embebido conserva el flujo de comunicación con la tienda principal.

## Límites de esta revisión

No se completó un recorrido interactivo autenticado en un navegador real para crear y guardar una liquidación, subir un archivo a Storage, editar y publicar el catálogo, aprobar reseñas, imprimir PDF ni verificar visualmente todos los tamaños de pantalla. Las comprobaciones HTTP del contenido público no sustituyen esas pruebas de interacción. Tampoco se enviaron cotizaciones, mensajes, pagos ni comunicaciones externas.

## Antes de publicar: entorno Supabase de ensayo

1. Crear propietario y dos editores por invitación. Abrir ventanas/perfiles independientes. Un anónimo no debe leer miembros, consultas, contactos, historial ni cola. Un editor no debe modificar miembros mediante REST ni invocar restauración o administración de cuentas.
2. Editar un texto, previsualizar, guardar, recargar y verlo desde un teléfono y otro PC. Medir desde guardar hasta mostrar el nuevo texto: debe ser inferior a 180 segundos con red normal. Confirmar actualización también en catálogo digital.
3. Abrir dos editores en la misma revisión. Publicar en uno; en el otro el guardado debe fallar por conflicto y conservar el borrador.
4. Subir imagen y video, verificar reproducción y acceso desde otro dispositivo. Reemplazar URL, borrar archivo propio y comprobar que un editor no borra archivos ajenos. Enviar tipos no permitidos y más de 50 MB directamente a Storage: debe rechazarlos.
5. Publicar estado con vencimiento a dos minutos; confirmar que desaparece y que un anónimo no lo puede recuperar con REST al vencer.
6. Suspender editor con sesión abierta e intentar guardar por REST inmediatamente: debe denegarse. Probar revocación global, sesión individual y cierre de sesión. Esperar renovación de token y volver a intentar: también debe rechazarse.
7. Configurar Resend, verificar correo alternativo, rechazar token usado/vencido y comprobar notificaciones a ambos correos. Probar recuperación por correo principal, caducidad y segundo uso del mismo enlace; verificar notificación de cambio con SMTP real. Probar invitaciones. Nunca compartir las contraseñas de editores con el administrador.
8. Guardar versión, restaurar y comprobar que se conservó la versión anterior. Exportar backup de datos y medios, verificar hashes y restaurar en un proyecto de prueba aislado siguiendo el procedimiento del proveedor.
9. Configurar Turnstile con dominio de ensayo, registrar consulta con consentimiento y token válido; rechazar token faltante/reutilizado y origen distinto. Gestionar estado como editor.
10. Importar documentos propios con teléfonos conocidos: Word, XLS, XLSX, PDF con texto, PDF escaneado; comprobar normalización, duplicados, revisión de falsos positivos y exportación. El escaneado debe informar que necesita OCR.
11. Configurar cuenta de pruebas Meta, plantilla y destinatario autorizado. Encolar envío, comprobar resultado y cancelación. Detener el worker tras reclamar un trabajo: al reiniciarlo no debe reenviar el trabajo y debe marcarlo incierto al vencer el plazo. Confirmar que los tokens no salen en respuestas, logs ni archivos públicos.
12. Comprobar móvil, accesibilidad, mapa real, redes, enlaces de WhatsApp, impresión, calculadoras y cotizaciones. Revisar datos demostrativos, márgenes, textos e imágenes antes de aprobar diseño.

## Funciones aún no incluidas

OCR integrado; webhook de confirmación de entrega/lectura de Meta; reacciones; asistente con IA generativa. El chatbot incluido es FAQ. Los enlaces temporales y notificaciones se delegan a Supabase y requieren configuración externa. No se ha hecho una auditoría de penetración ni se garantiza ausencia de vulnerabilidades.
