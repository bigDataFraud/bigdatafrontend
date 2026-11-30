# Detección de fraude

Frontend Next.js con pantalla de inicio de sesión en español.

## Desarrollo

1. Instala las dependencias con `npm install`.
2. Copia `.env.example` a `.env.local` y configura `API_BASE_URL` con la URL
   del backend NestJS de `../big-data-api` (por defecto, `http://localhost:3000`).
3. Inicia el backend según sus instrucciones.
4. Ejecuta el frontend (usa el puerto 3001 para no interferir con NestJS):

   ```bash
   npm run dev
   ```

5. Abre http://localhost:3001.

## Autenticación

- La Server Action de Next.js envía exclusivamente `{ email, password }` a
  `POST /auth/login` y verifica el perfil con `GET /auth/me`.
- El token no se devuelve al navegador como JSON ni se guarda en localStorage:
  se conserva en una cookie HttpOnly, SameSite=Lax y Secure en producción.
  El servidor de producción debe usar HTTPS.
- La contraseña debe tener entre 12 y 128 caracteres, según el contrato del backend.
- Las peticiones a NestJS salen desde el servidor Next.js, no desde el navegador.
- Registro en `/registro`: envía solo `email` y `password` a `POST /auth/register`.
  La confirmación de contraseña se valida en Next.js y no se envía a NestJS.
  El nombre completo es opcional, no se envía ni se almacena porque no forma
  parte del contrato actual. El registro no inicia sesión automáticamente.
- El login redirige según el perfil verificado: administrador a `/admin/metricas`,
  operador a `/operador/alertas` y usuario final a `/usuario/transacciones`.
- La fecha del encabezado usa la zona horaria `America/Bogota`.

## Verificación

```bash
npm run lint
npm test
npm run build
```

Las pruebas de autenticación usan respuestas simuladas de NestJS; no modifican
datos del backend.

## Métricas de administración

- `/admin/metricas` verifica la cookie y el rol actual con `GET /auth/me` en el
  servidor antes de cargar datos. Usuarios finales y operadores no tienen acceso.
  Una sesión ausente o vencida vuelve al login.
- Los indicadores provienen de `GET /admin/metricas?desde=…&hasta=…`.
  La tasa usa transacciones analizadas, no el total. Fraudes confirmados y falsos
  positivos se calculan únicamente desde las resoluciones de casos cerrados.
- El período predeterminado va desde el inicio del mes actual hasta hoy, en
  Colombia. El selector acepta hasta 31 días.
- El contrato no ofrece una serie temporal: la gráfica consulta el mismo endpoint
  por cada día, en lotes de cuatro solicitudes concurrentes (máximo 31 consultas).
  No reintenta automáticamente ante errores o límites de peticiones.
- El modelo proviene de `GET /admin/modelos`. `creadoEn` se presenta como fecha
  de registro, no de activación. No se inventa una versión cuando no hay activa.
- El menú del perfil permite cerrar sesión. Las cuatro secciones de
  administración comparten la misma navegación.

## Configuración de detección

- `/admin/deteccion` requiere el rol actual `ADMINISTRADOR`, verificado tanto al
  abrir la página como en cada Server Action de escritura.
- Carga `GET /admin/umbral` y `GET /admin/reglas`. El umbral se guarda con
  `PUT /admin/umbral` enviando únicamente `{ umbral }`, number entre 0 y 1.
- Activar/desactivar consulta primero el catálogo actual en el servidor y envía
  `PUT /admin/reglas/:id` con `{ nombre, tipo, parametros, severidad, activa }`.
  No se envía el UUID dentro del body ni se confían parámetros ocultos del cliente.
- La tabla usa los nombres, UUID, parámetros y severidades reales. Las
  descripciones respetan `MONTO_MAYOR` (**>**, no ≥),
  `RATIO_PROMEDIO_30D_MAYOR` y `PRIMERA_CATEGORIA`.
- Severidades admitidas: Informativa, Alta y Crítica. No existe «Media» en el
  contrato. No se crean reglas ni límites de negocio de ejemplo cuando el
  catálogo está vacío.
- «Crear regla» abre un formulario conectado a `POST /admin/reglas` (HTTP 201).
  Solicita nombre (1–120 caracteres recortados), tipo, severidad y estado inicial,
  desactivado por defecto. Para monto y ratio requiere un número finito >0,
  enviado como `parametros.valor`; primera categoría envía `parametros:{}`.
  Solo se envían `{ nombre, tipo, parametros, severidad, activa }`.
- Las reglas activas se evalúan antes del modelo. Si se cumple una crítica,
  decide «Sospechosa» y abre caso sin consultar IA. Informativas y altas se
  conservan como evidencia, sin forzar el resultado. El formulario explica
  estos efectos antes de crear la regla.
- Los cambios se confirman con la API y refrescan la configuración. No hay
  reintentos automáticos de escritura; ante una respuesta incierta se indica
  recargar para verificar antes de repetir la operación.
- Las decisiones `origenDecision:"reglas"` aceptan puntaje, versión y umbral
  nulos y conservan las reglas históricas. Transacciones y alertas muestran
  «Detectada por regla crítica», sin inventar riesgo 0 ni versión de IA.
  Un parser compartido valida ambos orígenes; las decisiones de modelo siguen
  exigiendo puntaje real y versión. Nulos sin origen de reglas válido se rechazan.

## Gestión de usuarios

- `/admin/usuarios` conserva el topbar compartido y exige `ADMINISTRADOR`.
  Lista cuentas mediante `GET /admin/usuarios?page=…&limit=20&buscar=…`,
  con búsqueda por correo (hasta 80 caracteres) y paginación.
- El contrato no expone nombres. La tabla identifica por ID/correo y el panel
  indica que el nombre no está disponible. Nombre y correo no se envían en PATCH.
- La edición usa `PATCH /admin/usuarios/:id` con `activo` y, únicamente si se
  cambia y confirma explícitamente, `rol`. Permite además asignar, cambiar o
  quitar `clienteId`, con una confirmación independiente.
  El backend elimina automáticamente la asociación al pasar a Operador o
  Administrador; la interfaz advierte esta consecuencia.
- El servidor vuelve a consultar `/auth/me` en cada operación y evita desactivar
  o degradar la propia cuenta, incluso con formularios manipulados.
- Crear usuario usa `POST /auth/register` con solo `{ email, password }`,
  validación de 12–128 caracteres y confirmación de contraseña. La nueva cuenta
  es Usuario final y la sesión del administrador no se reemplaza.
- No hay eliminación física ni edición de contraseñas. La asociación con un
  cliente es necesaria para que un usuario final analice transacciones.
- Para asignar: Usuarios → Editar → rol Usuario final → buscar y seleccionar
  Cliente asociado → confirmar el cambio → Guardar cambios. «Sin cliente»
  desasocia enviando `clienteId:null`; los cambios de estado no alteran la
  asociación si no se solicita explícitamente.
- El selector usa búsqueda por nombre y paginación de `GET /admin/clientes`,
  mediante `/api/admin/clientes`, protegido para administradores. Un 409 indica
  que el cliente ya está asociado a otro usuario (relación uno a uno).
- El listado muestra el cliente asignado o «Sin asignar».
- El selector incluye «Crear cliente», conectado a `POST /admin/clientes` y
  protegido con el rol administrador. Solicita nombre, apellido, género M/F,
  ocupación, fecha de nacimiento, ciudad, estado/departamento, latitud y longitud.
  Envía solo esos nueve campos y exige HTTP 201.
- Los textos se recortan y validan con los límites del contrato; la fecha debe
  ser real y no futura en Colombia, latitud [-90,90] y longitud [-180,180].
  No se asignan coordenadas por defecto ni se reintenta automáticamente un POST.
- «Crear y seleccionar» incorpora el nuevo cliente al selector. Después se
  confirma la asociación y se pulsa «Guardar cambios» del usuario para enviar
  el PATCH. Crear el cliente no implica que la asociación ya esté guardada;
  ambas operaciones se muestran explícitamente y no se anidan formularios.

## Auditoría

- `/admin/auditoria` mantiene el topbar compartido y verifica `ADMINISTRADOR`
  mediante `/auth/me` antes de consultar eventos.
- Usa exclusivamente `GET /admin/auditoria` con `page,limit,desde,hasta,buscar`.
  Las fechas corresponden al evento, en Colombia; `buscar` busca sobre el elemento
  afectado, no sobre actor o acción. El período inicial es hoy en Colombia.
- Puede consultarse un rango de cualquier longitud, con límites opcionales.
  «Limpiar» omite ambas fechas y la búsqueda; la paginación conserva esos filtros.
- La API no ofrece filtros de actor/acción. Los selectores Usuario y Acción
  filtran solo la página cargada (20 registros), con su alcance indicado
  explícitamente. El total paginado sigue siendo el total de la consulta global.
- La identidad del administrador actual se resuelve a correo con su perfil
  verificado. Otros actores se muestran como los devuelve la API, incluyendo
  `sistema` o UUID. No se inventan correos ni se recorre todo el catálogo de usuarios.
- Los eventos conocidos tienen etiquetas legibles; los desconocidos conservan
  su código. Los detalles reales se muestran como JSON escapado y desplegable.
  No se inventan valores anteriores ni diferencias que el backend no devuelva.
- Esta pantalla es de solo lectura; no crea, modifica ni elimina eventos.

## Bandeja de alertas del operador

- `/operador/alertas` usa el mismo componente de topbar que administración,
  adaptado al rol Operador. No tiene panel lateral.
- Verifica el rol actual `OPERADOR` con `/auth/me` al abrir la vista y antes de
  cerrar un caso. Un administrador **no** hereda este permiso.
- Carga `GET /casos` con `page,limit,buscar,desde,hasta`: solo casos abiertos,
  ordenados por riesgo descendente por el backend. La búsqueda corresponde al ID
  de transacción y las fechas a la transacción, en Colombia.
- El caso seleccionado se mantiene por UUID en la URL. Se consulta mediante
  `GET /casos/:id`, usando las reglas históricas de la predicción, no el catálogo
  actual. Una predicción ausente no se muestra como riesgo cero ni «Sin alerta».
- El detalle muestra monto COP, comercio, cliente, categoría, origen y canal.
  La API no expone cuentas bancarias de origen/destino; no se inventan.
- Cerrar requiere `Fraude confirmado` o `Falso positivo`, comentario recortado
  de 1–2000 caracteres y confirmación explícita del carácter definitivo.
  `POST /casos/:id/cerrar` envía únicamente `{ resolucion, comentario }`.
- Tras el cierre se actualiza la bandeja (el caso desaparece del listado abierto)
  y se conserva el detalle con resolución, comentario, operador y fecha de revisión.
  No se implementa reapertura porque no existe en el contrato.
- Ante 409 se actualiza el estado sin repetir la escritura. Ante una respuesta
  incierta se pide actualizar antes de repetir. «Actualizar» solo vuelve a
  consultar los datos; no hay polling ni reintentos automáticos de cierre.

## Mis transacciones

- `/usuario/transacciones` usa el mismo topbar y estructura compartida, sin
  navegación lateral. Exige `USUARIO_FINAL` en la página, Server Actions y
  endpoints BFF de consulta. Administrador y Operador no heredan acceso.
- Se vuelve a consultar `/auth/me` para verificar rol y cliente. Una cuenta sin
  asociación muestra un aviso y no consulta ni registra transacciones. El cliente
  se deriva de la sesión, nunca de un campo oculto o query del navegador.
- El listado usa `GET /transacciones`, paginación y los filtros reales de ID,
  fechas de transacción, resultado o estado. Pendiente/Error se envían como
  `estado`, no como resultados de predicción.
- La columna «Revisión» muestra el veredicto del operador incluido en el `caso`
  de cada transacción: «En revisión» mientras el caso está abierto, y «Fraude
  confirmado» o «Falso positivo» cuando está cerrado, con la fecha de revisión y
  el comentario del operador. La resolución es definitiva y el usuario final no
  puede modificarla; las transacciones sin caso muestran «Sin caso». El ID del
  operador no se expone en la interfaz.
- La nueva transacción envía solo `{ comercioId, monto, canal }` a `POST /transacciones`.
  Exige HTTP 202. Monto COP >0 y ≤500000000, máximo dos decimales.
  Categoría según el comercio seleccionado (no se envía) y canal editable con
  select: Físico, Tarjeta, En línea, Punto de venta u Otro. El servidor valida
  estos valores y guarda el elegido sin recalcularlo desde la categoría.
  La fecha real la devuelve el backend después de registrar.
- El backend requiere la migración `20261122010000_manual_transaction_channels`
  para ampliar el enum de PostgreSQL con `fisico` y `tarjeta`, regenerar Prisma
  y reiniciar la API. El contrato mantiene compatibilidad con clientes anteriores
  que omiten `canal`: solo en ese caso el backend lo deriva del comercio.
- El catálogo de comercios tiene búsqueda y paginación; las opciones usan UUID
  reales. No se inventan marcas, categorías ni fechas de ejemplo.
- Pendiente y Error se distinguen de Sospechosa/Sin alerta. Si falta la predicción
  de una fila analizada se muestra «Sin resultado», nunca «Sin alerta».
- Reanalizar verifica primero propiedad y estado actual. Solo permite error sin
  predicción y usa `POST /transacciones/:id/reanalizar` **sin body**; no crea otra
  transacción ni reabre casos.
- Los recursos pendientes se consultan por BFF autenticado cada 5 segundos.
  Hay cancelación al desmontar, pausa en pestañas ocultas, espera progresiva,
  respeto de `Retry-After` y pausa tras errores repetidos. Los POST nunca se
  repiten automáticamente, porque no tienen una clave de idempotencia.
- «Importar CSV» abre la vista dedicada `/usuario/importar`. Envía
  exclusivamente el campo multipart `archivo`, sin fijar Content-Type/boundary.
  Se valida extensión, archivo no vacío y máximo 5 MiB en cliente y servidor.
  El backend valida las cinco columnas y el máximo de 10.000 filas.
- La vista muestra el recibo, progreso, conteos de errores y rechazos por fila.
  «Completada» no se interpreta como éxito total. No conserva ni reenvía el CSV
  automáticamente. Server Actions admiten 6 MiB para cubrir el multipart, pero
  el archivo sigue limitado a 5 MiB.

## Importar CSV

- `/usuario/importar` mantiene el topbar común, sin menú lateral, y tiene acceso
  exclusivo de Usuario final con cliente asociado.
- La zona de carga reutilizable permite seleccionar o arrastrar un único CSV.
  La misma validación de extensión, tamaño y archivo no vacío se aplica en
  cliente y servidor. El envío es explícito y nunca se repite automáticamente.
- Tras HTTP 202, la URL conserva el UUID del trabajo:
  `/usuario/importar?importacion=<uuid>&page=1`. Puede abrirse de nuevo para
  consultar su estado sin reenviar el archivo.
- La vista combina los endpoints documentados de detalle y filas de importación.
  Los pendientes se consultan cada 5 segundos con el polling privado existente,
  respetando permisos, cancelación y tiempos de espera.
- «Procesadas» procede de la API e incluye tanto analizadas como errores de
  análisis. «Rechazadas» corresponde a validación del CSV y tiene su tabla
  paginada con fila, campo y motivo reales.
- Las alertas se cuentan desde las predicciones de las filas consultadas.
  Solo se presentan como globales si la página contiene todas las filas
  aceptadas; en caso contrario se indica «Con alerta (esta página)».
  No se descargan todas las páginas ni se inventa un total que la API no ofrece.
- Los resultados de filas aceptadas también están paginados, muestran errores
  de análisis y enlazan con Mis transacciones para su consulta o reanálisis.
- El nombre del archivo se muestra a partir del envío actual, sin guardar el
  CSV ni persistir un nombre que la API no conserva. Al recuperar un trabajo
  por URL se indica esa limitación. `creadoEn` se etiqueta como fecha de
  registro; no se inventa una fecha de finalización.
