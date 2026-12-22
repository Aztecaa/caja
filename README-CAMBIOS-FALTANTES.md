# Cambios de Faltantes y permisos

- Rol `faltantes`: solo puede abrir `/faltantes` y consultar `GET /api/faltantes`. No puede usar Caja, Stock, reportes ni Socket.IO.
- Solo `supervisor` puede cambiar el mínimo con `PUT /api/faltantes/:codigo/minimo`, desde el botón «Configurar mínimos» que muestra todo el catálogo.
- El stock mínimo por producto arranca en 0; un producto aparece cuando `stock < stock_minimo`.
- La pantalla actualiza la lista cada 15 segundos.

## Variables de Render
Agregar `USER3_USERNAME=distri`, `USER3_ROLE=faltantes` y `USER3_PASSWORD_HASH` con un hash bcrypt. Mantener la secuencia USER1, USER2, USER3 sin saltos. Para generar el hash en la carpeta backend: `node -e "require('bcrypt').hash('UNA_CLAVE_NUEVA', 12).then(console.log)"` (si Node usa módulos ESM, usar `node --input-type=module -e "import bcrypt from 'bcrypt'; console.log(await bcrypt.hash('UNA_CLAVE_NUEVA',12))"`). No volver a poner contraseñas en el código.

## Migración PostgreSQL
`npm start` ejecuta el esquema idempotente y la migración automática de `data/stock.json`, `data/bultos.json` y `data/lotes.json` si la tabla productos está vacía. Antes de desplegar, hacer un backup de la base y verificar `DATABASE_URL` con SSL según Render. El JSON `data/stock.json` incluido tiene los 148 productos adjuntos. Los 148 tienen `precioCosto=0`; el importador conserva el costo que ya exista en PostgreSQL cuando el JSON trae 0. Los productos nuevos quedan con costo 0 para completar. En una base Render que ya tenga productos, ejecutar desde la carpeta backend `npm run importar:stock` para combinar y actualizar por código. Para reemplazar la lista completa, solo si se confirmó que el JSON es la fuente definitiva, ejecutar `REEMPLAZAR_STOCK=true npm run importar:stock`.

## Importante
Este paquete no puede comprobar la conexión a la instancia Render ni aplicar variables del servicio. Probar login de supervisor, employee y distri después del deploy. Cambiar cualquier contraseña que haya sido compartida en el chat.
