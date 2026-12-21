# Avisos internos por WhatsApp

La tienda guarda la consulta después de validarla con Turnstile. El aviso se dirige al número autorizado del propietario. El cliente nunca recibe este aviso. El mensaje solo usa una plantilla sin parámetros. Los datos del cliente permanecen en la bandeja privada.

## Revisar la configuración durante la pausa

En Mensajes y cotizaciones, el propietario puede abrir «Avisos de consultas en mi WhatsApp» y pulsar «Actualizar». La comprobación lee los ajustes internos y el estado de los avisos para el destino guardado. No reserva avisos ni contacta con Meta. El panel muestra solo los últimos cuatro dígitos del destino. Que una clave esté guardada no demuestra su vigencia, la aprobación de la plantilla ni la verificación del negocio.

Con el modo `off` se conservan los avisos pendientes de las consultas abiertas. Marcar una consulta como resuelta cancela su aviso pendiente si aún no se ha iniciado el envío. Reabrirla mantiene el historial y no genera otro aviso. Las alertas en proceso y las confirmaciones de entrega se conservan.

Si falla el último aviso, se muestra el código numérico que devolvió Meta, cuando esté disponible. Los eventos de prueba enviados desde el panel de Meta sin relación con un aviso de la tienda no se atribuyen a las consultas.

## Activación con WhatsApp Cloud API

1. Usar un remitente de la plataforma distinto del destinatario. Para conservar una cuenta ya activa en WhatsApp Business, comprobar la [coexistencia de Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users) con un proveedor compatible. Este código usa Graph API y los eventos firmados por Meta. Si el proveedor ofrece solo una API propia se necesita adaptar la integración.
2. Abrir el [borrador del propietario](https://megaprimeimportaciones.com/panel.html?seccion=plantilla-whatsapp). Se propone una sola plantilla de utilidad en español (`es`) llamada `aviso_consulta_mega_prime`, con el cuerpo que aparece en la vista previa, sin variables, encabezado, pie ni botones. Antes de presentarla, comprobar la cuenta remitente en WhatsApp Manager. La plantilla avisa de ambos tipos de solicitud. El [enlace a la bandeja](https://megaprimeimportaciones.com/panel.html?seccion=mensajes) abre Mensajes y cotizaciones para el propietario autenticado, donde se distingue el tipo. Copiar la propuesta no la presenta a Meta ni guarda ajustes de envío.
3. Instalar en orden las migraciones de supabase/migrations que terminan en owner_chat_alert_delivery.sql y guard_owner_chat_alerts.sql y publicar las funciones inquiry y chat-whatsapp con su dependencia _shared/chat-alert.ts. No iniciar el antiguo proceso chat-notifications.mjs en paralelo.
4. En los secretos de las funciones de Supabase, configurar WHATSAPP_TOKEN con permiso whatsapp_business_messaging, WHATSAPP_PHONE_ID con el identificador del remitente y WHATSAPP_NOTIFY_TO con el destino internacional completo, incluido el signo +. WHATSAPP_NOTIFY_TEMPLATE y WHATSAPP_NOTIFY_LANGUAGE deben coincidir con la plantilla aprobada. El idioma predeterminado es es. META_GRAPH_VERSION admite una versión compatible de la API y usa v25.0 de manera predeterminada.
5. Configurar WHATSAPP_APP_SECRET con el secreto de la aplicación de Meta y WHATSAPP_VERIFY_TOKEN con un valor aleatorio independiente. En el panel de Meta, validar la URL https://cwjzokilpccpaziaoktv.supabase.co/functions/v1/chat-whatsapp con el segundo valor y suscribir la aplicación al campo messages de la cuenta de WhatsApp. La validación de la URL por sí sola no confirma la suscripción. Mantener las credenciales fuera del chat, el repositorio y el navegador público.
6. En el panel de la tienda, abrir Mensajes y cotizaciones y luego Avisos de consultas en mi WhatsApp. Comprobar que el número autorizado coincide. Con autorización para una prueba y tras revisar las tarifas de Meta, definir WHATSAPP_NOTIFY_MODE como manual. Confirmar el envío de un único aviso pendiente. Revisar la recepción en el teléfono y pulsar Actualizar para ver el estado. Una respuesta de aceptación todavía no confirma la entrega.
7. Con autorización para los posibles cargos recurrentes, cambiar WHATSAPP_NOTIFY_MODE a automatic. Hacer una consulta nueva desde la tienda y verificar en el panel un solo aviso entregado. El cambio no procesa el historial. Para suspender los envíos, desactivar la preferencia o cambiar el modo a off. Si la variable no existe, los envíos quedan desactivados.

## Comprobación

Los estados incierto y fallido requieren revisión antes de cualquier acción adicional. Una confirmación firmada de Meta puede reconciliar una solicitud sin respuesta. Se conserva la primera confirmación de entrega o lectura y se ignoran los eventos tardíos que intenten deshacerla.

Las pruebas locales de tests/chat-whatsapp.mjs, tests/inquiry.mjs y tests/audit-store.mjs usan respuestas simuladas. Las de tests/permissions.mjs usan PostgreSQL embebido. Ninguna envía mensajes reales.
