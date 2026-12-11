# wrapped-wrapper
App para centralizar la descarga de datos e historial de la cuenta de diferentes fuentes (Spotify, discord, samsung health, etc.)

## Discord

Selecciona Discord y sube el `package.zip` descargado desde los ajustes de
privacidad de Discord. El análisis se realiza localmente en el navegador; no se
envía el paquete a ningún servidor. También se aceptan JSON de mensajes sueltos.

Al importar el ZIP, se presenta un recorrido anual de historias verticales
9:16 con actividad de mensajes, reacciones, servidores y chats privados, además
de una tarjeta resumen descargable como PNG. La exportación de Discord no
incluye duración de llamadas, sesiones de juego ni percentiles comparativos;
esas métricas se muestran como no disponibles en lugar de estimarse. Las cifras
de emojis corresponden a reacciones registradas y las comunidades/chats se
ordenan por mensajes del año más reciente presente en el historial.

El panel permite filtrar por año y rango de fechas, explorar servidores y chats
privados, buscar y ordenar mensajes, consultar actividad por mes/hora y exportar
los resultados filtrados a CSV. Se muestra un inventario de los archivos del
paquete y algunos datos de perfil no sensibles. Los archivos que no sean JSON,
así como JSON no compatibles, como adjuntos multimedia, se contabilizan pero no se abren. La exportación de
Discord no proporciona necesariamente duración de llamadas; el panel ordena los
chats por cantidad de mensajes y no estima tiempo compartido.

## Samsung Health

Selecciona Samsung Health y sube el ZIP exportado desde la aplicación o sus CSV
individuales. La importación se procesa en el navegador e interpreta registros
de pasos, sueño, actividad, distancia, calorías y frecuencia cardiaca cuando
están disponibles. El panel incluye filtros por mes y fechas, búsqueda, orden,
medias diarias, tendencias mensuales, comparativa de sueño y pasos, y exportación
CSV de los registros filtrados. La correlación es descriptiva y no implica
causalidad; los archivos sin columnas reconocidas se omiten.
No es necesario que la exportación incluya todas las categorías: se muestran
las métricas reconocidas que estén disponibles, incluso si solo hay datos de
sueño u otra categoría.

## Google Takeout

En [takeout.google.com](https://takeout.google.com), crea las exportaciones de
YouTube y YouTube Music, Chrome y Mi Actividad como ZIP separados si lo
prefieres. Por ejemplo, puedes seleccionar juntos
`takeout-2025-01-01-001.zip` y `takeout-2025-01-01-002.zip`; no hace falta
descomprimirlos. También se aceptan los archivos sueltos `watch-history.json`,
`search-history.json` y `BrowserHistory.json`. Para Mi Actividad, sube el ZIP
para conservar las rutas del producto y clasificar su HTML/JSON correctamente.

Incluye el historial de visualización y búsquedas de YouTube, el historial del
navegador en Chrome y, en Mi Actividad, YouTube, YouTube Music y Búsqueda.
Selecciona JSON cuando Takeout ofrezca ese formato; los historiales de Mi
Actividad también se pueden leer en HTML. La aplicación combina las actividades
reconocidas, muestra actividad por mes, permite buscar y filtrar los eventos,
exportarlos a CSV y consultar el inventario de archivos por producto.

El análisis es local. Se interpretan únicamente los historiales compatibles;
otros datos de los ZIP (por ejemplo Gmail, Drive, Fotos, contactos, calendario,
compras o información de cuenta) se enumeran por ruta y categoría, pero sus
contenidos no se abren ni se analizan. El contenido disponible depende de los
productos y opciones que se hayan marcado al solicitar la exportación.
