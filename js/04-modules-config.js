/* 04-modules-config.js — Definición de módulos de la app (MODULES) y datos estáticos asociados
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   MODULE DEFINITIONS
   ============================================================ */
const EXT_KEYS = ['inventario_ext','inventario_ext_base'];
const INVENTARIO_KEYS = ['inventario','inventario_isp','inventario_anxanet', ...EXT_KEYS];
function esInventarioKey(k){ return INVENTARIO_KEYS.indexOf(k) !== -1; }
/* Inventarios con campo Código y generador de códigos (incluye Inventario Ext). */
function esInventarioConCodigo(k){ return esInventarioKey(k); }
const CICLOVIDA_DOC_HTML = "<p><strong>ANXANET / CICLO DE VIDA</strong></p>\n<p>Plan de ciclo de vida y previsi\u00f3n<br />\nde renovaci\u00f3n de hardware</p>\n<p>Infraestructura de comunicaciones y sistemas \u00b7 2026\u20132031</p>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 100%\" />\n</colgroup>\n<tbody>\n</tbody>\n</table></div>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 29%\" />\n<col style=\"width: 70%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th>Versi\u00f3n</th>\n<th>1.1</th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>Fecha de referencia</td>\n<td>18 de agosto de 2026</td>\n</tr>\n<tr class=\"even\">\n<td>Objetivo</td>\n<td>Base de planificaci\u00f3n CAPEX para renovaci\u00f3n de hardware por ciclo de vida</td>\n</tr>\n<tr class=\"odd\">\n<td>\u00c1mbito</td>\n<td>Nodos Anxanet, sistemas f\u00edsicos y equipamiento dedicado de cliente administrado por Anxanet</td>\n</tr>\n</tbody>\n</table></div>\n<h1 id=\"objetivo-alcance-y-criterio-de-an\u00e1lisis\">1. Objetivo, alcance y criterio de an\u00e1lisis</h1>\n<p>Este documento consolida el hardware f\u00edsico identificado en los nodos de Anxanet y clasifica su situaci\u00f3n de ciclo de vida con el objetivo de construir una previsi\u00f3n de renovaci\u00f3n e inversi\u00f3n. No sustituye a un dise\u00f1o de arquitectura ni a una cotizaci\u00f3n: identifica qu\u00e9 debe presupuestarse, con qu\u00e9 prioridad y en qu\u00e9 horizonte temporal.</p>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 100%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Criterio clave \u2014</strong> \u201cDiscontinued\u201d, \u201cRetired\u201d, \u201cPhase Out\u201d, \u201cEnd-of-Sale\u201d y \u201cEnd-of-Life\u201d no son sin\u00f3nimos. El informe conserva la terminolog\u00eda del fabricante y separa el estado oficial de la recomendaci\u00f3n interna de renovaci\u00f3n.</th>\n</tr>\n</thead>\n<tbody>\n</tbody>\n</table></div>\n<ul>\n<li><p>Se incluyen comunicaciones, radioenlaces, servidores f\u00edsicos, backup y almacenamiento de Anxanet.</p></li>\n<li><p>Los servidores f\u00edsicos de housing propiedad de CEMSSA, Granier y DinaScience se excluyen del CAPEX Anxanet.</p></li>\n<li><p>Los routers dedicados de VNG Aparcaments y Fundaci\u00f3n Camilo de Lellis se inventar\u00edan por estar administrados por Anxanet, pero se separan de la previsi\u00f3n base hasta decidir su tratamiento comercial.</p></li>\n<li><p>La cobertura de mantenimiento contratada por n\u00famero de serie puede extenderse m\u00e1s all\u00e1 del ciclo comercial del producto; debe verificarse antes de ejecutar cada compra.</p></li>\n</ul>\n<h2 id=\"identificaci\u00f3n-pendiente-o-limitada\">1.1. Identificaci\u00f3n pendiente o limitada</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 14%\" />\n<col style=\"width: 33%\" />\n<col style=\"width: 51%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Activo</strong></th>\n<th><strong>Identificaci\u00f3n disponible</strong></th>\n<th><strong>Tratamiento</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>FAINI Neapolis-TRD</td>\n<td>Fabricante/modelo exacto no disponible; enlace muy antiguo y sin acceso de gesti\u00f3n</td>\n<td>Se considera obsoleto operativamente. No se plantea reparar: si falla, sustituir el enlace completo.</td>\n</tr>\n<tr class=\"even\">\n<td>Cambium backup Eurostars/Dolce</td>\n<td>Familia PTP 650 identificada; subvariante/SKU exacto no visible en la captura</td>\n<td>Suficiente para valoraci\u00f3n por familia. Revisar SKU solo si se requiere una fecha EOS/EOL contractual exacta.</td>\n</tr>\n</tbody>\n</table></div>\n<h1 id=\"resumen-ejecutivo\">2. Resumen ejecutivo</h1>\n<p>La foto de 2026 muestra tres bolsas de inversi\u00f3n claramente diferenciadas. La primera es inmediata y est\u00e1 asociada a servidores HPE Gen9, radio PTP600 de Venca y al redise\u00f1o de la plataforma MikroTik cr\u00edtica. La segunda concentra la renovaci\u00f3n de routing de nodos, switching Huawei con avisos de ciclo de vida, Synology y acceso legacy. La tercera corresponde a Gen10 y otros equipos maduros pero todav\u00eda utilizables. Los Firebox M290 tienen un horizonte conocido y no requieren sustituci\u00f3n por EOL hasta antes de julio de 2031.</p>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 8%\" />\n<col style=\"width: 14%\" />\n<col style=\"width: 33%\" />\n<col style=\"width: 42%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Horizonte</strong></th>\n<th><strong>Enfoque</strong></th>\n<th><strong>Principales activos</strong></th>\n<th><strong>Criterio</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>P1 \u00b7 2026-27</td>\n<td>Renovaci\u00f3n / dise\u00f1o inmediato</td>\n<td>Gen9, core MikroTik, PTP600 Venca, reserva FAINI</td>\n<td>Evitar que una aver\u00eda obligue a recomponer servicios cr\u00edticos sobre plataformas discontinuadas.</td>\n</tr>\n<tr class=\"even\">\n<td>P2 \u00b7 2027-28</td>\n<td>Renovaci\u00f3n programada</td>\n<td>CCR1009/RB1100, Huawei, Synology, Aruba 2530, ALFOplus2</td>\n<td>Segunda ola: nodos/agregaci\u00f3n, transporte y equipos maduros.</td>\n</tr>\n<tr class=\"odd\">\n<td>P3 \u00b7 2028-29</td>\n<td>Renovaci\u00f3n preventiva</td>\n<td>Gen10, EdgeSwitch, revisi\u00f3n PTP650</td>\n<td>Alinear sistemas y acceso con plataformas m\u00e1s actuales.</td>\n</tr>\n<tr class=\"even\">\n<td>P4 \u00b7 2030-31</td>\n<td>Sustituci\u00f3n por EOL conocido</td>\n<td>2\u00d7 WatchGuard M290</td>\n<td>Migrar antes de 01/07/2031.</td>\n</tr>\n<tr class=\"odd\">\n<td>Sin urgencia</td>\n<td>Seguimiento</td>\n<td>Aruba 5406R zl2, UCK-G2-PLUS, Ceragon IP-50C</td>\n<td>No se ha localizado un motivo de lifecycle para sustituirlos ahora.</td>\n</tr>\n</tbody>\n</table></div>\n<h2 id=\"equipos-que-no-deben-generar-compra-de-sustituci\u00f3n\">2.1. Equipos que no deben generar compra de sustituci\u00f3n</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 24%\" />\n<col style=\"width: 31%\" />\n<col style=\"width: 43%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Activo</strong></th>\n<th><strong>Estado</strong></th>\n<th><strong>Decisi\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>ANX-TV-INT-ROS03</td>\n<td>CCR1009 legacy / en desuso</td>\n<td>Retirar tras validar que no existe tr\u00e1fico productivo. No sustituir.</td>\n</tr>\n<tr class=\"even\">\n<td>ANX-TV-INT-ROS05</td>\n<td>CCR1036 en proceso de retirada</td>\n<td>Migrar carga residual a ANX-TV-INT-ROS01. No sustituir.</td>\n</tr>\n</tbody>\n</table></div>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 100%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Stock MikroTik \u2014</strong> Existe stock de CCR1009, CCR1036 y CCR1072 para sustituci\u00f3n r\u00e1pida ante aver\u00eda. Este stock reduce el riesgo operativo inmediato, pero no elimina la necesidad de renovaci\u00f3n: el propio stock pertenece a familias discontinuadas.</th>\n</tr>\n</thead>\n<tbody>\n</tbody>\n</table></div>\n<h1 id=\"previsi\u00f3n-de-renovaci\u00f3n-por-horizonte\">3. Previsi\u00f3n de renovaci\u00f3n por horizonte</h1>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 7%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 3%\" />\n<col style=\"width: 25%\" />\n<col style=\"width: 9%\" />\n<col style=\"width: 34%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Horizonte</strong></th>\n<th><strong>Bloque de inversi\u00f3n</strong></th>\n<th><strong>Ud.</strong></th>\n<th><strong>Situaci\u00f3n actual</strong></th>\n<th><strong>Prioridad</strong></th>\n<th><strong>Acci\u00f3n recomendada</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>2026-27</td>\n<td>Servidores HPE Gen9</td>\n<td>6</td>\n<td>RETIRED/obsolete</td>\n<td>Prioridad alta</td>\n<td>Renovar hosts VMware y Veeam Gen9 de forma coordinada con migraci\u00f3n de cargas.</td>\n</tr>\n<tr class=\"even\">\n<td>2026-27</td>\n<td>Core/routers MikroTik cr\u00edticos</td>\n<td>4</td>\n<td>3\u00d7 CCR1072 + 1\u00d7 CCR1036 activos</td>\n<td>Prioridad alta</td>\n<td>Dise\u00f1ar plataforma sucesora y migrar por fases. El stock actual solo mitiga aver\u00edas.</td>\n</tr>\n<tr class=\"odd\">\n<td>2026-27</td>\n<td>Radio Venca PTP600/58600</td>\n<td>2</td>\n<td>EOL/discontinued</td>\n<td>Reserva de contingencia</td>\n<td>Sustituir enlace completo de backup.</td>\n</tr>\n<tr class=\"even\">\n<td>2026-27</td>\n<td>FAINI Neapolis-TRD</td>\n<td>1</td>\n<td>Modelo desconocido y obsolescencia operativa</td>\n<td>Reserva de contingencia</td>\n<td>Presupuestar sustituci\u00f3n completa si falla; no invertir en reparaci\u00f3n.</td>\n</tr>\n<tr class=\"odd\">\n<td>2027-28</td>\n<td>Routers MikroTik restantes</td>\n<td>6</td>\n<td>4\u00d7 CCR1009 + 2\u00d7 RB1100AHx2 activos</td>\n<td>Prioridad media-alta</td>\n<td>Unificar proyecto de renovaci\u00f3n de routing de nodos/agregaci\u00f3n.</td>\n</tr>\n<tr class=\"even\">\n<td>2027-28</td>\n<td>Huawei core/transporte</td>\n<td>7</td>\n<td>6\u00d7 S6730-H24X6C + 1\u00d7 S5735-S24T4X</td>\n<td>Prioridad media-alta</td>\n<td>Confirmar fechas exactas con partner Huawei y definir arquitectura sucesora.</td>\n</tr>\n<tr class=\"odd\">\n<td>2027-28</td>\n<td>Synology RS3617xs+</td>\n<td>1</td>\n<td>Phase Out</td>\n<td>Prioridad media-alta</td>\n<td>Renovar por ciclo de vida y por criticidad del repositorio de configuraciones.</td>\n</tr>\n<tr class=\"even\">\n<td>2027-28</td>\n<td>Aruba 2530</td>\n<td>3</td>\n<td>Legacy; fecha exacta EOL no confirmada</td>\n<td>Prioridad media</td>\n<td>2\u00d7 J9776A + 1\u00d7 J9773A.</td>\n</tr>\n<tr class=\"odd\">\n<td>2027-28</td>\n<td>SIAE ALFOplus2</td>\n<td>4</td>\n<td>Unidades antiguas; lifecycle p\u00fablico no confirmado</td>\n<td>Prioridad media</td>\n<td>Sustituci\u00f3n preventiva de los dos enlaces de contingencia.</td>\n</tr>\n<tr class=\"even\">\n<td>2028-29</td>\n<td>Servidores HPE Gen10</td>\n<td>3</td>\n<td>QuickSpecs RETIRED / proceso EOL anunciado</td>\n<td>Prioridad media</td>\n<td>2 hosts ESXi + 1 servidor Veeam.</td>\n</tr>\n<tr class=\"odd\">\n<td>2028-29</td>\n<td>Ubiquiti EdgeSwitch 8XP</td>\n<td>2</td>\n<td>Producto antiguo; sin EOL oficial localizado</td>\n<td>Prioridad baja-media</td>\n<td>Renovar si se mantiene su funci\u00f3n.</td>\n</tr>\n<tr class=\"even\">\n<td>2028-29</td>\n<td>Cambium PTP650 Eurostars</td>\n<td>2</td>\n<td>Familia a\u00fan publicada</td>\n<td>Revisi\u00f3n</td>\n<td>Sustituir solo si antig\u00fcedad, repuesto o disponibilidad lo aconsejan.</td>\n</tr>\n<tr class=\"odd\">\n<td>2030-31</td>\n<td>WatchGuard M290</td>\n<td>2</td>\n<td>EOS 01/08/2026 \u00b7 EOL 01/07/2031</td>\n<td>Obligatorio antes de EOL</td>\n<td>Neapolis + ADQA. No esperar a julio de 2031 para ejecutar migraci\u00f3n.</td>\n</tr>\n</tbody>\n</table></div>\n<h2 id=\"lectura-presupuestaria\">3.1. Lectura presupuestaria</h2>\n<p>La tabla anterior debe utilizarse como cartera de proyectos de renovaci\u00f3n. El importe econ\u00f3mico debe a\u00f1adirse despu\u00e9s de definir arquitectura objetivo, dimensionamiento y fabricante. En particular, no se recomienda reemplazar los MikroTik cr\u00edticos \u201cuno por uno\u201d por equivalentes actuales sin antes decidir si se mantiene la misma arquitectura o se consolida el routing de core y agregaci\u00f3n.</p>\n<h1 id=\"inventario-de-hardware-de-comunicaciones-por-nodo\">4. Inventario de hardware de comunicaciones por nodo</h1>\n<h2 id=\"equinix-barcelona\">4.1. Equinix Barcelona</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 12%\" />\n<col style=\"width: 16%\" />\n<col style=\"width: 2%\" />\n<col style=\"width: 15%\" />\n<col style=\"width: 16%\" />\n<col style=\"width: 8%\" />\n<col style=\"width: 26%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Activo</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>Ud.</strong></th>\n<th><strong>Funci\u00f3n</strong></th>\n<th><strong>Estado de lifecycle</strong></th>\n<th><strong>Horizonte</strong></th>\n<th><strong>Observaci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>ANX-TV-CORE-ROS01</td>\n<td>MikroTik CCR1072-1G-8S+</td>\n<td>1</td>\n<td>Core BGP/OSPF \u00b7 AS206076 \u00b7 GTT</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2026-27</td>\n<td>Cr\u00edtico. Renovaci\u00f3n de core debe dise\u00f1arse como proyecto, no como sustituci\u00f3n improvisada.</td>\n</tr>\n<tr class=\"even\">\n<td>ANX-TV-CORE-ROS03</td>\n<td>MikroTik CCR1072-1G-8S+</td>\n<td>1</td>\n<td>Core BGP/OSPF \u00b7 AS43926 \u00b7 NearIP</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2026-27</td>\n<td>Par redundante de Core01; no existe dependencia jer\u00e1rquica entre ambos.</td>\n</tr>\n<tr class=\"odd\">\n<td>ANX-TV-INT-ROS01</td>\n<td>MikroTik CCR1072-1G-8S+</td>\n<td>1</td>\n<td>Circuitos dedicados de alto valor XOC/Vodafone</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2026-27</td>\n<td>Cr\u00edtico. Asumir\u00e1 la carga residual de ROS05 y recuperar\u00e1 10.250.0.7.</td>\n</tr>\n<tr class=\"even\">\n<td>ANX-TV-INT-ROS04</td>\n<td>MikroTik CCR1009-7G-1C-1S+</td>\n<td>1</td>\n<td>NEBA / NEBA Oro / Sarenet / Mondial / PPPoE</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28</td>\n<td>Cr\u00edtico para servicios agregados de cliente.</td>\n</tr>\n<tr class=\"odd\">\n<td>ANX-TV-INT-ROS03</td>\n<td>MikroTik CCR1009-7G-1C-1S+</td>\n<td>1</td>\n<td>Servicios antiguos</td>\n<td>DISCONTINUED; equipo legacy</td>\n<td>Retirada</td>\n<td>No presupuestar sustituci\u00f3n: validar ausencia de tr\u00e1fico y retirar.</td>\n</tr>\n<tr class=\"even\">\n<td>ANX-TV-INT-ROS05</td>\n<td>MikroTik CCR1036-8G-2S+</td>\n<td>1</td>\n<td>Carga residual / referencias 10.250.0.7</td>\n<td>DISCONTINUED; en retirada</td>\n<td>Retirada</td>\n<td>No presupuestar sustituci\u00f3n. Migraci\u00f3n a ROS01 pendiente.</td>\n</tr>\n<tr class=\"odd\">\n<td>ANX-TV-CORE-SWCLU</td>\n<td>Huawei S6730-H24X6C</td>\n<td>2</td>\n<td>Core switching L2 Equinix</td>\n<td>Huawei publica avisos EOM/EOS para el modelo</td>\n<td>2027-28</td>\n<td>Confirmar hitos exactos en portal/partner Huawei antes de fijar presupuesto.</td>\n</tr>\n<tr class=\"even\">\n<td>ANX-TV-EDGE-SW01</td>\n<td>Huawei S5735-S24T4X</td>\n<td>1</td>\n<td>Gesti\u00f3n / monitorizaci\u00f3n / acceso auxiliar</td>\n<td>Huawei publica avisos de ciclo de vida para el modelo</td>\n<td>2027-28</td>\n<td>No es core de tr\u00e1fico, pero conviene alinear renovaci\u00f3n con el proyecto Huawei.</td>\n</tr>\n</tbody>\n</table></div>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 100%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Huawei \u2014</strong> Las p\u00e1ginas oficiales de soporte de S6730-H24X6C y S5735-S24T4X muestran anuncios de ciclo de vida para los modelos. La fecha exacta de cada hito debe validarse con el portal/partner Huawei antes de cerrar el CAPEX.</th>\n</tr>\n</thead>\n<tbody>\n</tbody>\n</table></div>\n<h2 id=\"anillo-gtd-tesa-oba-bitnap\">4.2. Anillo GTD / TESA / OBA / BitNAP</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 15%\" />\n<col style=\"width: 16%\" />\n<col style=\"width: 2%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 7%\" />\n<col style=\"width: 17%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Activo</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>Ud.</strong></th>\n<th><strong>Funci\u00f3n</strong></th>\n<th><strong>Estado de lifecycle</strong></th>\n<th><strong>Horizonte</strong></th>\n<th><strong>Observaci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>ANX-SIE-TESA-CLU</td>\n<td>Huawei S6730-H24X6C</td>\n<td>4</td>\n<td>Transporte TESA / Bluev\u00eda / NEBA / terceros</td>\n<td>Huawei publica avisos EOM/EOS para el modelo</td>\n<td>2027-28</td>\n<td>Miembros 1-2 OBA, 3 Equinix, 4 BitNAP. Activo cr\u00edtico de transporte.</td>\n</tr>\n</tbody>\n</table></div>\n<h2 id=\"neapolis\">4.3. Neapolis</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 15%\" />\n<col style=\"width: 16%\" />\n<col style=\"width: 2%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 7%\" />\n<col style=\"width: 17%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Activo</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>Ud.</strong></th>\n<th><strong>Funci\u00f3n</strong></th>\n<th><strong>Estado de lifecycle</strong></th>\n<th><strong>Horizonte</strong></th>\n<th><strong>Observaci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>ANX-NEA-CORE-ROS01</td>\n<td>MikroTik CCR1036-8G-2S+</td>\n<td>1</td>\n<td>Router core de nodo / OSPF</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2026-27</td>\n<td>Cr\u00edtico. Existe stock de CCR1036, pero tambi\u00e9n es plataforma discontinuada.</td>\n</tr>\n<tr class=\"even\">\n<td>ANX-NEA-INT-ROS01</td>\n<td>MikroTik CCR1009-8G-1S-1S+</td>\n<td>1</td>\n<td>Internet / redes Cloud</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28</td>\n<td>Cr\u00edtico para salida de Internet del Cloud.</td>\n</tr>\n<tr class=\"odd\">\n<td>ANX-NEA-CORE-SW01</td>\n<td>HPE Aruba 5406R zl2 \u00b7 chasis J9850A</td>\n<td>1</td>\n<td>Core switching de Neapolis</td>\n<td>Sin EOL p\u00fablico localizado; plataforma a\u00fan documentada por HPE</td>\n<td>Sin urgencia EOL</td>\n<td>Mantener bajo revisi\u00f3n; no se propone renovaci\u00f3n por ciclo de vida en este horizonte.</td>\n</tr>\n<tr class=\"even\">\n<td>ANX-NEA-INT-FB01</td>\n<td>WatchGuard Firebox M290</td>\n<td>1</td>\n<td>Firewall Cloud \u00b7 BOVPN \u00b7 publicaciones ADQA</td>\n<td>End-of-Sale 01/08/2026 \u00b7 EOL 01/07/2031</td>\n<td>2030-31</td>\n<td>Planificar sustituci\u00f3n antes de julio de 2031; migraci\u00f3n indicada por fabricante: M295.</td>\n</tr>\n<tr class=\"odd\">\n<td>ANX-NEA-NAS01</td>\n<td>Synology RS3617xs+</td>\n<td>1</td>\n<td>Repositorio de configuraciones / NAS</td>\n<td>Phase Out; DSM 7.4 es la \u00faltima versi\u00f3n actualizable</td>\n<td>2027-28</td>\n<td>Adem\u00e1s no tiene copia externa; la criticidad operativa justifica anticipar la renovaci\u00f3n.</td>\n</tr>\n<tr class=\"even\">\n<td>ANXNEAEDGE01</td>\n<td>HP Aruba 2530-24G J9776A</td>\n<td>1</td>\n<td>Switch de acceso</td>\n<td>Modelo legacy; fecha p\u00fablica EOL/EOS exacta no confirmada</td>\n<td>2027-28</td>\n<td>Planificar renovaci\u00f3n por antig\u00fcedad; validar hito exacto en portal Aruba/HPE.</td>\n</tr>\n<tr class=\"odd\">\n<td>ANXNEAEDGE02</td>\n<td>HP Aruba 2530-24G J9776A</td>\n<td>1</td>\n<td>Switch de acceso</td>\n<td>Modelo legacy; fecha p\u00fablica EOL/EOS exacta no confirmada</td>\n<td>2027-28</td>\n<td>Mismo criterio que EDGE01.</td>\n</tr>\n<tr class=\"even\">\n<td>ANXNEAEDGE03</td>\n<td>Ubiquiti EdgeSwitch 8XP</td>\n<td>1</td>\n<td>Switch de acceso/PoE</td>\n<td>Sin anuncio EOL oficial localizado; producto antiguo</td>\n<td>2028-29</td>\n<td>Renovaci\u00f3n no urgente por ciclo de vida, pero conviene retirar tecnolog\u00eda antigua.</td>\n</tr>\n<tr class=\"odd\">\n<td>ANXNEAEDGE04</td>\n<td>Ubiquiti EdgeSwitch 8XP</td>\n<td>1</td>\n<td>Switch de acceso/PoE</td>\n<td>Sin anuncio EOL oficial localizado; producto antiguo</td>\n<td>2028-29</td>\n<td>Mismo criterio que EDGE03.</td>\n</tr>\n<tr class=\"even\">\n<td>Control accesos Neapolis</td>\n<td>Ubiquiti UCK-G2-PLUS</td>\n<td>1</td>\n<td>Control de accesos f\u00edsicos / puertas</td>\n<td>Producto actual; sin EOL anunciado localizado</td>\n<td>Sin previsi\u00f3n</td>\n<td>Funci\u00f3n f\u00edsica relevante. Mantener firmware y copia de configuraci\u00f3n.</td>\n</tr>\n</tbody>\n</table></div>\n<h2 id=\"trd-montgr\u00f3s\">4.4. TRD Montgr\u00f3s</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 15%\" />\n<col style=\"width: 16%\" />\n<col style=\"width: 2%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 7%\" />\n<col style=\"width: 17%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Activo</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>Ud.</strong></th>\n<th><strong>Funci\u00f3n</strong></th>\n<th><strong>Estado de lifecycle</strong></th>\n<th><strong>Horizonte</strong></th>\n<th><strong>Observaci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>ANX-TRD-CORE-SW01</td>\n<td>HP Aruba 2530-24G-PoE+ J9773A</td>\n<td>1</td>\n<td>Switch principal TRD / PtP hospitales / FAINI</td>\n<td>Modelo legacy; fecha p\u00fablica EOL/EOS exacta no confirmada</td>\n<td>2027-28</td>\n<td>Planificar renovaci\u00f3n por antig\u00fcedad.</td>\n</tr>\n<tr class=\"even\">\n<td>ANX-TRD-EDGE-ROS01</td>\n<td>MikroTik RB1100AHx2</td>\n<td>1</td>\n<td>Router de nodo / OSPF</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28</td>\n<td>Activo para contingencia CSAPG.</td>\n</tr>\n<tr class=\"odd\">\n<td>FAINI Neapolis-TRD</td>\n<td>Radioenlace antiguo \u00b7 modelo exacto desconocido</td>\n<td>1</td>\n<td>Enlace WiMAX/Radio Neapolis-TRD</td>\n<td>Obsolescencia operativa: muy antiguo y sin acceso de gesti\u00f3n</td>\n<td>Reserva 2026-27</td>\n<td>No reparar. En caso de aver\u00eda, sustituir el enlace completo por tecnolog\u00eda actual.</td>\n</tr>\n<tr class=\"even\">\n<td>TRD-HSAA + TRD-HRSC</td>\n<td>SIAE Microelettronica ALFOplus2</td>\n<td>4</td>\n<td>2 enlaces PtP de contingencia CSAPG</td>\n<td>Ciclo de vida formal no confirmado p\u00fablicamente; unidades antiguas</td>\n<td>2027-28</td>\n<td>4 radios / 2 enlaces. Incluir en renovaci\u00f3n preventiva por edad y funci\u00f3n.</td>\n</tr>\n<tr class=\"odd\">\n<td>TRD-HCAP</td>\n<td>Ceragon IP-50C</td>\n<td>2</td>\n<td>Enlace PtP HCAP-TRD</td>\n<td>Familia actual en cat\u00e1logo Ceragon</td>\n<td>Sin urgencia EOL</td>\n<td>Extremo HCAP sustituido por unidad nueva en julio de 2026; extremo TRD es anterior.</td>\n</tr>\n</tbody>\n</table></div>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 100%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Radioenlace FAINI \u2014</strong> Se mantiene expl\u00edcitamente como excepci\u00f3n: el modelo no se conoce, el equipo es muy antiguo y no existe acceso de gesti\u00f3n. La estrategia acordada es no invertir en diagn\u00f3stico o reparaci\u00f3n de hardware legacy; ante fallo, sustituir el enlace completo con tecnolog\u00eda actual.</th>\n</tr>\n</thead>\n<tbody>\n</tbody>\n</table></div>\n<h2 id=\"ladaurada\">4.5. laDaurada</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 15%\" />\n<col style=\"width: 16%\" />\n<col style=\"width: 2%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 7%\" />\n<col style=\"width: 17%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Activo</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>Ud.</strong></th>\n<th><strong>Funci\u00f3n</strong></th>\n<th><strong>Estado de lifecycle</strong></th>\n<th><strong>Horizonte</strong></th>\n<th><strong>Observaci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>Router laDaurada</td>\n<td>MikroTik CCR1009-7G-1C-1S+</td>\n<td>1</td>\n<td>Nodo laDaurada / Marabanda / c\u00e1mara TV3</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28</td>\n<td>Sin camino alternativo de fibra; priorizar junto al resto de CCR1009.</td>\n</tr>\n</tbody>\n</table></div>\n<h2 id=\"sitges\">4.6. Sitges</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 15%\" />\n<col style=\"width: 16%\" />\n<col style=\"width: 2%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 7%\" />\n<col style=\"width: 17%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Activo</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>Ud.</strong></th>\n<th><strong>Funci\u00f3n</strong></th>\n<th><strong>Estado de lifecycle</strong></th>\n<th><strong>Horizonte</strong></th>\n<th><strong>Observaci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>ANXSTGINTROS01</td>\n<td>MikroTik RB1100AHx2</td>\n<td>1</td>\n<td>Nodo Hotel Cid / Gale\u00f3n / Pavillon / Platjador</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28</td>\n<td>Ruta principal XOC a Equinix.</td>\n</tr>\n<tr class=\"even\">\n<td>Backup Eurostars/Dolce</td>\n<td>Cambium PTP 650 family</td>\n<td>2</td>\n<td>1 enlace PtP de backup</td>\n<td>Familia PTP650 a\u00fan publicada por Cambium; subvariante exacta no visible</td>\n<td>Revisar 2028-29</td>\n<td>No hay evidencia para marcarlo EOL; valorar renovaci\u00f3n por antig\u00fcedad y disponibilidad de repuestos.</td>\n</tr>\n</tbody>\n</table></div>\n<h2 id=\"venca\">4.7. Venca</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 15%\" />\n<col style=\"width: 16%\" />\n<col style=\"width: 2%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 7%\" />\n<col style=\"width: 17%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Activo</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>Ud.</strong></th>\n<th><strong>Funci\u00f3n</strong></th>\n<th><strong>Estado de lifecycle</strong></th>\n<th><strong>Horizonte</strong></th>\n<th><strong>Observaci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>ANX-VEN-CORE-ROS01</td>\n<td>MikroTik CCR1009-8G-1S-1S+</td>\n<td>1</td>\n<td>Nodo Venca / Mondial / DivaBox</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28</td>\n<td>Redundancia v728 fibra + v729 radio con OSPF.</td>\n</tr>\n<tr class=\"even\">\n<td>v729 backup Venca</td>\n<td>Cambium / Motorola PTP 58600 (PTP 600 family)</td>\n<td>2</td>\n<td>1 enlace PtP de backup</td>\n<td>PTP 600 figura como discontinued/EOL en Cambium</td>\n<td>2026-27</td>\n<td>Sustituci\u00f3n prioritaria de ambos extremos del enlace.</td>\n</tr>\n</tbody>\n</table></div>\n<h2 id=\"adqa\">4.8. ADQA</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 15%\" />\n<col style=\"width: 16%\" />\n<col style=\"width: 2%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 7%\" />\n<col style=\"width: 17%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Activo</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>Ud.</strong></th>\n<th><strong>Funci\u00f3n</strong></th>\n<th><strong>Estado de lifecycle</strong></th>\n<th><strong>Horizonte</strong></th>\n<th><strong>Observaci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>Firewall ADQA</td>\n<td>WatchGuard Firebox M290</td>\n<td>1</td>\n<td>Firewall ADQA, standalone / sin HA</td>\n<td>End-of-Sale 01/08/2026 \u00b7 EOL 01/07/2031</td>\n<td>2030-31</td>\n<td>La ausencia de HA es un asunto de disponibilidad distinto al EOL.</td>\n</tr>\n</tbody>\n</table></div>\n<h1 id=\"radioenlaces-y-electr\u00f3nica-de-radio\">5. Radioenlaces y electr\u00f3nica de radio</h1>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 15%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 5%\" />\n<col style=\"width: 10%\" />\n<col style=\"width: 16%\" />\n<col style=\"width: 8%\" />\n<col style=\"width: 25%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Enlace</strong></th>\n<th><strong>Modelo/familia</strong></th>\n<th><strong>Cantidad</strong></th>\n<th><strong>Rol</strong></th>\n<th><strong>Estado</strong></th>\n<th><strong>Horizonte</strong></th>\n<th><strong>Acci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>Neapolis-TRD</td>\n<td>FAINI / modelo desconocido</td>\n<td>1 enlace</td>\n<td>Muy antiguo; sin gesti\u00f3n</td>\n<td>Obsolescencia operativa</td>\n<td>Reserva 2026-27</td>\n<td>Sustituir enlace completo al fallo.</td>\n</tr>\n<tr class=\"even\">\n<td>TRD-HSAA</td>\n<td>SIAE ALFOplus2</td>\n<td>2 radios</td>\n<td>Operativo</td>\n<td>Lifecycle p\u00fablico no confirmado</td>\n<td>2027-28</td>\n<td>Renovaci\u00f3n preventiva por edad.</td>\n</tr>\n<tr class=\"odd\">\n<td>TRD-HRSC</td>\n<td>SIAE ALFOplus2</td>\n<td>2 radios</td>\n<td>Operativo</td>\n<td>Lifecycle p\u00fablico no confirmado</td>\n<td>2027-28</td>\n<td>Renovaci\u00f3n preventiva por edad.</td>\n</tr>\n<tr class=\"even\">\n<td>TRD-HCAP</td>\n<td>Ceragon IP-50C</td>\n<td>2 radios</td>\n<td>Operativo</td>\n<td>Familia actual</td>\n<td>Sin urgencia</td>\n<td>Extremo HCAP nuevo desde julio 2026; extremo TRD anterior.</td>\n</tr>\n<tr class=\"odd\">\n<td>Sitges-Eurostars/Dolce</td>\n<td>Cambium PTP 650 family</td>\n<td>2 radios</td>\n<td>Backup</td>\n<td>Familia todav\u00eda publicada</td>\n<td>Revisar 2028-29</td>\n<td>No marcar EOL sin SKU exacto.</td>\n</tr>\n<tr class=\"even\">\n<td>Neapolis-Venca v729</td>\n<td>Cambium/Motorola PTP 58600 \u00b7 PTP600</td>\n<td>2 radios</td>\n<td>Backup OSPF</td>\n<td>PTP600 discontinued/EOL</td>\n<td>2026-27</td>\n<td>Renovar enlace completo.</td>\n</tr>\n</tbody>\n</table></div>\n<h1 id=\"hardware-de-sistemas\">6. Hardware de sistemas</h1>\n<p>El entorno VMware utiliza almacenamiento productivo local en los hosts. Por tanto, la renovaci\u00f3n de servidores no es \u00fanicamente una compra de hardware: debe coordinarse con migraci\u00f3n o restauraci\u00f3n de las VMs y con la capacidad de los repositorios Veeam.</p>\n<h2 id=\"hosts-vmware-y-servidores-veeam\">6.1. Hosts VMware y servidores Veeam</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 8%\" />\n<col style=\"width: 11%\" />\n<col style=\"width: 13%\" />\n<col style=\"width: 15%\" />\n<col style=\"width: 5%\" />\n<col style=\"width: 8%\" />\n<col style=\"width: 14%\" />\n<col style=\"width: 6%\" />\n<col style=\"width: 16%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Ubicaci\u00f3n</strong></th>\n<th><strong>Servidor</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>CPU</strong></th>\n<th><strong>RAM</strong></th>\n<th><strong>Service tag</strong></th>\n<th><strong>Lifecycle</strong></th>\n<th><strong>Horizonte</strong></th>\n<th><strong>Observaci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>anx-nea-esxi01</td>\n<td>HPE ProLiant DL360 Gen9</td>\n<td>2\u00d7 Xeon E5-2620 v3</td>\n<td>~80 GB</td>\n<td>CZJ5430CGK</td>\n<td>RETIRED/obsolete por HPE</td>\n<td>2026-27</td>\n<td>Host VMware; almacenamiento productivo local.</td>\n</tr>\n<tr class=\"even\">\n<td>Neapolis</td>\n<td>anx-nea-esxi02</td>\n<td>HPE ProLiant DL360 Gen9</td>\n<td>2\u00d7 Xeon E5-2650 v3</td>\n<td>~160 GB</td>\n<td>CZJ51001HF</td>\n<td>RETIRED/obsolete por HPE</td>\n<td>2026-27</td>\n<td>Host VMware; almacenamiento productivo local.</td>\n</tr>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>anx-nea-esxi04</td>\n<td>HPE ProLiant DL380 Gen9</td>\n<td>2\u00d7 Xeon E5-2699 v3</td>\n<td>512 GB</td>\n<td>CZJ6260BV7</td>\n<td>RETIRED/obsolete por HPE</td>\n<td>2026-27</td>\n<td>Host VMware; almacenamiento productivo local.</td>\n</tr>\n<tr class=\"even\">\n<td>Neapolis</td>\n<td>anx-nea-esxi05</td>\n<td>HPE ProLiant DL380 Gen9</td>\n<td>2\u00d7 Xeon E5-2690 v3</td>\n<td>512 GB</td>\n<td>CZ3603XDF1</td>\n<td>RETIRED/obsolete por HPE</td>\n<td>2026-27</td>\n<td>Host VMware; almacenamiento productivo local.</td>\n</tr>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>anx-nea-esxi06</td>\n<td>HPE ProLiant DL360 Gen9</td>\n<td>2\u00d7 Xeon E5-2630 v3</td>\n<td>~96 GB</td>\n<td>CZJ6020JMY</td>\n<td>RETIRED/obsolete por HPE</td>\n<td>2026-27</td>\n<td>Host VMware; almacenamiento productivo local.</td>\n</tr>\n<tr class=\"even\">\n<td>Equinix</td>\n<td>anx-tv-esxi02</td>\n<td>HPE ProLiant DL360 Gen10</td>\n<td>Xeon Silver 4114</td>\n<td>64 GB</td>\n<td>CZJ907016C</td>\n<td>QuickSpecs RETIRED; HPE public\u00f3 proceso EOL Gen10</td>\n<td>2028-29</td>\n<td>Host VMware. Verificar cobertura contractual por serial.</td>\n</tr>\n<tr class=\"odd\">\n<td>Equinix</td>\n<td>anx-tv-esxi03</td>\n<td>HPE ProLiant DL360 Gen10</td>\n<td>Xeon Silver 4114</td>\n<td>64 GB</td>\n<td>CZJ9070161</td>\n<td>QuickSpecs RETIRED; HPE public\u00f3 proceso EOL Gen10</td>\n<td>2028-29</td>\n<td>Host VMware. Verificar cobertura contractual por serial.</td>\n</tr>\n<tr class=\"even\">\n<td>Neapolis</td>\n<td>ANX-NEA-BCKP01</td>\n<td>HPE ProLiant DL380 Gen9</td>\n<td>Xeon E5-2620 v4</td>\n<td>32 GB</td>\n<td>No facilitado</td>\n<td>RETIRED/obsolete por HPE</td>\n<td>2026-27</td>\n<td>Veeam Backup \u00b7 ~36,4 TB \u00fatiles.</td>\n</tr>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>ANX-NEA-BCKP02</td>\n<td>HPE ProLiant DL380 Gen10</td>\n<td>Xeon Silver 4214</td>\n<td>32 GB</td>\n<td>No facilitado</td>\n<td>QuickSpecs RETIRED; HPE public\u00f3 proceso EOL Gen10</td>\n<td>2028-29</td>\n<td>Veeam Backup \u00b7 ~36,4 TB \u00fatiles.</td>\n</tr>\n</tbody>\n</table></div>\n<h2 id=\"consolidado-por-generaci\u00f3n\">6.2. Consolidado por generaci\u00f3n</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 11%\" />\n<col style=\"width: 5%\" />\n<col style=\"width: 27%\" />\n<col style=\"width: 42%\" />\n<col style=\"width: 11%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Generaci\u00f3n</strong></th>\n<th><strong>Cantidad</strong></th>\n<th><strong>Uso</strong></th>\n<th><strong>Estado</strong></th>\n<th><strong>Horizonte</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>HPE Gen9</td>\n<td>6</td>\n<td>5 hosts VMware + 1 Veeam</td>\n<td>QuickSpecs RETIRED; base de producto considerada obsolete/no longer for sale por HPE</td>\n<td>2026-27</td>\n</tr>\n<tr class=\"even\">\n<td>HPE Gen10</td>\n<td>3</td>\n<td>2 hosts VMware + 1 Veeam</td>\n<td>QuickSpecs RETIRED; existe aviso HPE de proceso EOL para DL360/DL380 Gen10</td>\n<td>2028-29</td>\n</tr>\n</tbody>\n</table></div>\n<h2 id=\"nas-de-configuraciones\">6.3. NAS de configuraciones</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 14%\" />\n<col style=\"width: 15%\" />\n<col style=\"width: 21%\" />\n<col style=\"width: 18%\" />\n<col style=\"width: 9%\" />\n<col style=\"width: 21%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Equipo</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>Funci\u00f3n</strong></th>\n<th><strong>Estado</strong></th>\n<th><strong>Horizonte</strong></th>\n<th><strong>Observaci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>ANX-NEA-NAS01</td>\n<td>Synology RS3617xs+</td>\n<td>Repositorio de configs; 6\u00d710 TB, 26,2 TB \u00fatiles</td>\n<td>Phase Out; DSM 7.4 \u00faltima versi\u00f3n actualizable</td>\n<td>2027-28</td>\n<td>No tiene copia fuera de Neapolis. La renovaci\u00f3n debe contemplar tambi\u00e9n una segunda copia del repositorio.</td>\n</tr>\n</tbody>\n</table></div>\n<h1 id=\"equipamiento-dedicado-a-cliente-administrado-por-anxanet\">7. Equipamiento dedicado a cliente administrado por Anxanet</h1>\n<p>Estos equipos est\u00e1n f\u00edsicamente en infraestructura Anxanet y son administrados por Anxanet, pero su ca\u00edda afecta al cliente correspondiente, no al backbone. Se mantienen separados de la previsi\u00f3n CAPEX base hasta decidir si la renovaci\u00f3n se asume internamente o se repercute al servicio.</p>\n<table style=\"width:100%;\">\n<colgroup>\n<col style=\"width: 16%\" />\n<col style=\"width: 15%\" />\n<col style=\"width: 15%\" />\n<col style=\"width: 2%\" />\n<col style=\"width: 18%\" />\n<col style=\"width: 11%\" />\n<col style=\"width: 18%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Cliente</strong></th>\n<th><strong>Activo</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>Ud.</strong></th>\n<th><strong>Lifecycle</strong></th>\n<th><strong>Horizonte orientativo</strong></th>\n<th><strong>Observaci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>VNG Aparcaments</td>\n<td>ANX-VNGP-EDGE-ROS01</td>\n<td>MikroTik RB3011UiAS-RM</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28 / decisi\u00f3n comercial</td>\n<td>Administrado por Anxanet; la ca\u00edda afecta solo a este cliente.</td>\n</tr>\n<tr class=\"even\">\n<td>Fundaci\u00f3n Camilo de Lellis / FHRSC</td>\n<td>ANX-FHS-INT-ROS01</td>\n<td>MikroTik RB1100</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28 / decisi\u00f3n comercial</td>\n<td>Administrado por Anxanet; la ca\u00edda afecta solo a este cliente.</td>\n</tr>\n</tbody>\n</table>\n<h2 id=\"housing-propiedad-de-cliente\">7.1. Housing propiedad de cliente</h2>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 18%\" />\n<col style=\"width: 81%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Cliente</strong></th>\n<th><strong>Tratamiento</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>CEMSSA</td>\n<td>Servidores f\u00edsicos propiedad/gesti\u00f3n del cliente. Fuera del CAPEX de hardware Anxanet.</td>\n</tr>\n<tr class=\"even\">\n<td>Granier</td>\n<td>Servidores f\u00edsicos propiedad/gesti\u00f3n del cliente. Fuera del CAPEX de hardware Anxanet.</td>\n</tr>\n<tr class=\"odd\">\n<td>DinaScience</td>\n<td>Servidores f\u00edsicos propiedad/gesti\u00f3n del cliente. Fuera del CAPEX de hardware Anxanet.</td>\n</tr>\n</tbody>\n</table></div>\n<h1 id=\"activos-sin-renovaci\u00f3n-por-lifecycle-en-el-horizonte-inmediato\">8. Activos sin renovaci\u00f3n por lifecycle en el horizonte inmediato</h1>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 18%\" />\n<col style=\"width: 21%\" />\n<col style=\"width: 29%\" />\n<col style=\"width: 30%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Activo</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>Estado</strong></th>\n<th><strong>Criterio</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>Core switch Neapolis</td>\n<td>HPE Aruba 5406R zl2 / J9850A</td>\n<td>HPE mantiene documentaci\u00f3n/product support; no se ha localizado EOL p\u00fablico del modelo</td>\n<td>No presupuestar por EOL ahora. Seguir revisando lifecycle.</td>\n</tr>\n<tr class=\"even\">\n<td>Control accesos Neapolis</td>\n<td>Ubiquiti UCK-G2-PLUS</td>\n<td>Producto actual y soporta UniFi Access</td>\n<td>Sin previsi\u00f3n de sustituci\u00f3n por lifecycle.</td>\n</tr>\n<tr class=\"odd\">\n<td>PtP HCAP-TRD</td>\n<td>Ceragon IP-50C</td>\n<td>Producto actual en cat\u00e1logo</td>\n<td>Sin previsi\u00f3n de sustituci\u00f3n por lifecycle; extremo HCAP nuevo julio 2026.</td>\n</tr>\n</tbody>\n</table></div>\n<h1 id=\"supuestos-cautelas-y-datos-a-validar-antes-de-aprobar-gasto\">9. Supuestos, cautelas y datos a validar antes de aprobar gasto</h1>\n<ul>\n<li><p>Huawei: obtener del partner/portal de soporte las fechas exactas de EOM, EOFS y EOS de los S6730-H24X6C y S5735-S24T4X antes de aprobar el proyecto de sustituci\u00f3n.</p></li>\n<li><p>Aruba 2530: no se ha localizado una fecha p\u00fablica oficial exacta de EOL/EOS para J9773A/J9776A; el horizonte se propone por antig\u00fcedad y condici\u00f3n de plataforma legacy, no por una fecha contractual confirmada.</p></li>\n<li><p>HPE: \u201cRETIRED/obsolete\u201d en QuickSpecs refleja estado de producto, no necesariamente la cobertura del contrato de soporte de un servidor concreto. Validar service tag y entitlement antes de cada sustituci\u00f3n.</p></li>\n<li><p>Eurostars: la captura permite identificar familia Cambium PTP650, pero no el SKU exacto. No se marca EOL sin esa precisi\u00f3n.</p></li>\n<li><p>SIAE ALFOplus2: no se ha localizado una tabla p\u00fablica oficial de lifecycle. Se propone renovaci\u00f3n preventiva por antig\u00fcedad y papel de contingencia.</p></li>\n<li><p>FAINI: modelo desconocido de forma consciente; la estrategia de continuidad es reemplazar el enlace completo si falla.</p></li>\n<li><p>La previsi\u00f3n econ\u00f3mica en euros requiere un segundo paso: arquitectura objetivo, dimensionamiento, elecci\u00f3n de fabricante y cotizaci\u00f3n. Este documento define qu\u00e9 l\u00edneas deben presupuestarse y en qu\u00e9 orden.</p></li>\n</ul>\n<h1 id=\"fuentes-de-lifecycle-consultadas\">10. Fuentes de lifecycle consultadas</h1>\n<p>Consulta realizada el 18/08/2026. Se han priorizado fuentes oficiales de fabricante. Cuando no existe fecha p\u00fablica accesible, el informe lo indica expresamente en lugar de inferirla.</p>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 4%\" />\n<col style=\"width: 37%\" />\n<col style=\"width: 58%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Ref.</strong></th>\n<th><strong>Fuente oficial</strong></th>\n<th><strong>URL</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>S1</td>\n<td>MikroTik CCR1072-1G-8S+ \u2014 Discontinued</td>\n<td>https://mikrotik.com/product/CCR1072-1G-8Splus</td>\n</tr>\n<tr class=\"even\">\n<td>S2</td>\n<td>MikroTik CCR1036-8G-2S+ \u2014 Discontinued</td>\n<td>https://mikrotik.com/product/CCR1036-8G-2Splus</td>\n</tr>\n<tr class=\"odd\">\n<td>S3</td>\n<td>MikroTik CCR1009-7G-1C-1S+ \u2014 Discontinued</td>\n<td>https://mikrotik.com/product/CCR1009-7G-1C-1Splus</td>\n</tr>\n<tr class=\"even\">\n<td>S4</td>\n<td>MikroTik CCR1009-8G-1S-1S+ \u2014 Discontinued</td>\n<td>https://mikrotik.com/product/CCR1009-8G-1S-1Splus</td>\n</tr>\n<tr class=\"odd\">\n<td>S5</td>\n<td>MikroTik RB1100AHx2 \u2014 Discontinued</td>\n<td>https://mikrotik.com/product/RB1100AHx2</td>\n</tr>\n<tr class=\"even\">\n<td>S6</td>\n<td>MikroTik RB3011UiAS-RM \u2014 Discontinued</td>\n<td>https://mikrotik.com/product/RB3011UiAS-RM</td>\n</tr>\n<tr class=\"odd\">\n<td>S7</td>\n<td>MikroTik RB1100 \u2014 Discontinued</td>\n<td>https://mikrotik.com/product/RB1100</td>\n</tr>\n<tr class=\"even\">\n<td>S8</td>\n<td>WatchGuard End-of-Life Policy \u2014 Firebox M290</td>\n<td>https://www.watchguard.com/wgrd-trust-center/end-of-life-policy</td>\n</tr>\n<tr class=\"odd\">\n<td>S9</td>\n<td>WatchGuard End-of-Sale Announcement for M290</td>\n<td>https://www.watchguard.com/wgrd-blog/end-sale-announcement-m290</td>\n</tr>\n<tr class=\"even\">\n<td>S10</td>\n<td>Synology Product Support Status \u2014 Phase Out</td>\n<td>https://www.synology.com/es-es/products/status?status=Phase+Out</td>\n</tr>\n<tr class=\"odd\">\n<td>S11</td>\n<td>Synology DSM Release Notes \u2014 DSM 7.4 last upgrade for RS3617xs+</td>\n<td>https://www.synology.com/releaseNote/DSM</td>\n</tr>\n<tr class=\"even\">\n<td>S12</td>\n<td>HPE ProLiant DL360 Gen9 QuickSpecs \u2014 RETIRED/obsolete</td>\n<td>https://www.hpe.com/psnow/doc/c04346229</td>\n</tr>\n<tr class=\"odd\">\n<td>S13</td>\n<td>HPE ProLiant DL380 Gen9 QuickSpecs \u2014 RETIRED/obsolete</td>\n<td>https://www.hpe.com/psnow/doc/c04346247</td>\n</tr>\n<tr class=\"even\">\n<td>S14</td>\n<td>HPE ProLiant DL360 Gen10 QuickSpecs \u2014 RETIRED</td>\n<td>https://www.hpe.com/psnow/doc/a00008159enus</td>\n</tr>\n<tr class=\"odd\">\n<td>S15</td>\n<td>HPE ProLiant DL380 Gen10 QuickSpecs \u2014 RETIRED</td>\n<td>https://www.hpe.com/psnow/doc/a00008180enus</td>\n</tr>\n<tr class=\"even\">\n<td>S16</td>\n<td>HPE ProLiant DL360/DL380 Gen10 \u2014 EOL process notice</td>\n<td>https://support.hpe.com/hpesc/public/docDisplay?docId=a00139049en_us&amp;docLocale=en_US</td>\n</tr>\n<tr class=\"odd\">\n<td>S17</td>\n<td>HPE Aruba 5400R zl2 product/support documentation</td>\n<td>https://www.hpe.com/psnow/doc/a00135897enw</td>\n</tr>\n<tr class=\"even\">\n<td>S18</td>\n<td>HPE Aruba 2530-24G J9776A support page</td>\n<td>https://support.hpe.com/hpesc/public/docDisplay?docId=c03624853&amp;docLocale=en_US&amp;page=GUID-D39191CB-9A0C-43AE-88C1-D066629A5AC0.html</td>\n</tr>\n<tr class=\"odd\">\n<td>S19</td>\n<td>HPE Aruba 2530-24G-PoE+ J9773A support page</td>\n<td>https://support.hpe.com/hpesc/public/docDisplay?docId=c03624853&amp;docLocale=en_US&amp;page=GUID-6987D9D4-39CD-4EF0-B96C-4ABFE68323E9.html</td>\n</tr>\n<tr class=\"even\">\n<td>S20</td>\n<td>Huawei CloudEngine S6730-H24X6C support page \u2014 EOM/EOS notices listed</td>\n<td>https://support.huawei.com/enterprise/es/switches/cloudengine-s6730-h24x6c-pid-250538959</td>\n</tr>\n<tr class=\"odd\">\n<td>S21</td>\n<td>Huawei CloudEngine S5735-S24T4X support page \u2014 lifecycle notices listed</td>\n<td>https://support.huawei.com/enterprise/fr/switches/cloudengine-s5735-s24t4x-pid-250703522</td>\n</tr>\n<tr class=\"even\">\n<td>S22</td>\n<td>Cambium Networks Product Lifecycle</td>\n<td>https://www.cambiumnetworks.com/support/product-lifecycle/</td>\n</tr>\n<tr class=\"odd\">\n<td>S23</td>\n<td>Cambium Networks PTP 600 \u2014 Discontinued</td>\n<td>https://www.cambiumnetworks.com/products/backhaul/ptp-600/</td>\n</tr>\n<tr class=\"even\">\n<td>S24</td>\n<td>Cambium Networks PTP 650 product page</td>\n<td>https://www.cambiumnetworks.com/products/backhaul/ptp-650/</td>\n</tr>\n<tr class=\"odd\">\n<td>S25</td>\n<td>Ubiquiti CloudKey+ UCK-G2-PLUS technical specifications</td>\n<td>https://techspecs.ui.com/unifi/cameras-nvrs/unifi-cloudkey-plus</td>\n</tr>\n<tr class=\"even\">\n<td>S26</td>\n<td>Ubiquiti EdgeSwitch XP current technical/store page</td>\n<td>https://techspecs.ui.com/uisp/wired/es-16xp?subcategory=all-wired</td>\n</tr>\n<tr class=\"odd\">\n<td>S27</td>\n<td>Ceragon IP-50C current product page</td>\n<td>https://www.ceragon.com/products/ip-50c</td>\n</tr>\n<tr class=\"even\">\n<td>S28</td>\n<td>SIAE Microelettronica corporate/product site</td>\n<td>https://www.siaemic.com/</td>\n</tr>\n</tbody>\n</table></div>\n<h1 id=\"anexo-a.-inventario-consolidado\">Anexo A. Inventario consolidado</h1>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 14%\" />\n<col style=\"width: 19%\" />\n<col style=\"width: 22%\" />\n<col style=\"width: 2%\" />\n<col style=\"width: 25%\" />\n<col style=\"width: 14%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Ubicaci\u00f3n/bloque</strong></th>\n<th><strong>Activo</strong></th>\n<th><strong>Modelo</strong></th>\n<th><strong>Ud.</strong></th>\n<th><strong>Lifecycle</strong></th>\n<th><strong>Horizonte</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>Equinix Barcelona</td>\n<td>ANX-TV-CORE-ROS01</td>\n<td>MikroTik CCR1072-1G-8S+</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2026-27</td>\n</tr>\n<tr class=\"even\">\n<td>Equinix Barcelona</td>\n<td>ANX-TV-CORE-ROS03</td>\n<td>MikroTik CCR1072-1G-8S+</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2026-27</td>\n</tr>\n<tr class=\"odd\">\n<td>Equinix Barcelona</td>\n<td>ANX-TV-INT-ROS01</td>\n<td>MikroTik CCR1072-1G-8S+</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2026-27</td>\n</tr>\n<tr class=\"even\">\n<td>Equinix Barcelona</td>\n<td>ANX-TV-INT-ROS04</td>\n<td>MikroTik CCR1009-7G-1C-1S+</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"odd\">\n<td>Equinix Barcelona</td>\n<td>ANX-TV-INT-ROS03</td>\n<td>MikroTik CCR1009-7G-1C-1S+</td>\n<td>1</td>\n<td>DISCONTINUED; equipo legacy</td>\n<td>Retirada</td>\n</tr>\n<tr class=\"even\">\n<td>Equinix Barcelona</td>\n<td>ANX-TV-INT-ROS05</td>\n<td>MikroTik CCR1036-8G-2S+</td>\n<td>1</td>\n<td>DISCONTINUED; en retirada</td>\n<td>Retirada</td>\n</tr>\n<tr class=\"odd\">\n<td>Equinix Barcelona</td>\n<td>ANX-TV-CORE-SWCLU</td>\n<td>Huawei S6730-H24X6C</td>\n<td>2</td>\n<td>Huawei publica avisos EOM/EOS para el modelo</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"even\">\n<td>Equinix Barcelona</td>\n<td>ANX-TV-EDGE-SW01</td>\n<td>Huawei S5735-S24T4X</td>\n<td>1</td>\n<td>Huawei publica avisos de ciclo de vida para el modelo</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"odd\">\n<td>Anillo GTD / TESA / OBA / BitNAP</td>\n<td>ANX-SIE-TESA-CLU</td>\n<td>Huawei S6730-H24X6C</td>\n<td>4</td>\n<td>Huawei publica avisos EOM/EOS para el modelo</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"even\">\n<td>Neapolis</td>\n<td>ANX-NEA-CORE-ROS01</td>\n<td>MikroTik CCR1036-8G-2S+</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2026-27</td>\n</tr>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>ANX-NEA-INT-ROS01</td>\n<td>MikroTik CCR1009-8G-1S-1S+</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"even\">\n<td>Neapolis</td>\n<td>ANX-NEA-CORE-SW01</td>\n<td>HPE Aruba 5406R zl2 \u00b7 chasis J9850A</td>\n<td>1</td>\n<td>Sin EOL p\u00fablico localizado; plataforma a\u00fan documentada por HPE</td>\n<td>Sin urgencia EOL</td>\n</tr>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>ANX-NEA-INT-FB01</td>\n<td>WatchGuard Firebox M290</td>\n<td>1</td>\n<td>End-of-Sale 01/08/2026 \u00b7 EOL 01/07/2031</td>\n<td>2030-31</td>\n</tr>\n<tr class=\"even\">\n<td>Neapolis</td>\n<td>ANX-NEA-NAS01</td>\n<td>Synology RS3617xs+</td>\n<td>1</td>\n<td>Phase Out; DSM 7.4 es la \u00faltima versi\u00f3n actualizable</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>ANXNEAEDGE01</td>\n<td>HP Aruba 2530-24G J9776A</td>\n<td>1</td>\n<td>Modelo legacy; fecha p\u00fablica EOL/EOS exacta no confirmada</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"even\">\n<td>Neapolis</td>\n<td>ANXNEAEDGE02</td>\n<td>HP Aruba 2530-24G J9776A</td>\n<td>1</td>\n<td>Modelo legacy; fecha p\u00fablica EOL/EOS exacta no confirmada</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>ANXNEAEDGE03</td>\n<td>Ubiquiti EdgeSwitch 8XP</td>\n<td>1</td>\n<td>Sin anuncio EOL oficial localizado; producto antiguo</td>\n<td>2028-29</td>\n</tr>\n<tr class=\"even\">\n<td>Neapolis</td>\n<td>ANXNEAEDGE04</td>\n<td>Ubiquiti EdgeSwitch 8XP</td>\n<td>1</td>\n<td>Sin anuncio EOL oficial localizado; producto antiguo</td>\n<td>2028-29</td>\n</tr>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>Control accesos Neapolis</td>\n<td>Ubiquiti UCK-G2-PLUS</td>\n<td>1</td>\n<td>Producto actual; sin EOL anunciado localizado</td>\n<td>Sin previsi\u00f3n</td>\n</tr>\n<tr class=\"even\">\n<td>TRD Montgr\u00f3s</td>\n<td>ANX-TRD-CORE-SW01</td>\n<td>HP Aruba 2530-24G-PoE+ J9773A</td>\n<td>1</td>\n<td>Modelo legacy; fecha p\u00fablica EOL/EOS exacta no confirmada</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"odd\">\n<td>TRD Montgr\u00f3s</td>\n<td>ANX-TRD-EDGE-ROS01</td>\n<td>MikroTik RB1100AHx2</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"even\">\n<td>TRD Montgr\u00f3s</td>\n<td>FAINI Neapolis-TRD</td>\n<td>Radioenlace antiguo \u00b7 modelo exacto desconocido</td>\n<td>1</td>\n<td>Obsolescencia operativa: muy antiguo y sin acceso de gesti\u00f3n</td>\n<td>Reserva 2026-27</td>\n</tr>\n<tr class=\"odd\">\n<td>TRD Montgr\u00f3s</td>\n<td>TRD-HSAA + TRD-HRSC</td>\n<td>SIAE Microelettronica ALFOplus2</td>\n<td>4</td>\n<td>Ciclo de vida formal no confirmado p\u00fablicamente; unidades antiguas</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"even\">\n<td>TRD Montgr\u00f3s</td>\n<td>TRD-HCAP</td>\n<td>Ceragon IP-50C</td>\n<td>2</td>\n<td>Familia actual en cat\u00e1logo Ceragon</td>\n<td>Sin urgencia EOL</td>\n</tr>\n<tr class=\"odd\">\n<td>laDaurada</td>\n<td>Router laDaurada</td>\n<td>MikroTik CCR1009-7G-1C-1S+</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"even\">\n<td>Sitges</td>\n<td>ANXSTGINTROS01</td>\n<td>MikroTik RB1100AHx2</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"odd\">\n<td>Sitges</td>\n<td>Backup Eurostars/Dolce</td>\n<td>Cambium PTP 650 family</td>\n<td>2</td>\n<td>Familia PTP650 a\u00fan publicada por Cambium; subvariante exacta no visible</td>\n<td>Revisar 2028-29</td>\n</tr>\n<tr class=\"even\">\n<td>Venca</td>\n<td>ANX-VEN-CORE-ROS01</td>\n<td>MikroTik CCR1009-8G-1S-1S+</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28</td>\n</tr>\n<tr class=\"odd\">\n<td>Venca</td>\n<td>v729 backup Venca</td>\n<td>Cambium / Motorola PTP 58600 (PTP 600 family)</td>\n<td>2</td>\n<td>PTP 600 figura como discontinued/EOL en Cambium</td>\n<td>2026-27</td>\n</tr>\n<tr class=\"even\">\n<td>ADQA</td>\n<td>Firewall ADQA</td>\n<td>WatchGuard Firebox M290</td>\n<td>1</td>\n<td>End-of-Sale 01/08/2026 \u00b7 EOL 01/07/2031</td>\n<td>2030-31</td>\n</tr>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>anx-nea-esxi01</td>\n<td>HPE ProLiant DL360 Gen9</td>\n<td>1</td>\n<td>RETIRED/obsolete por HPE</td>\n<td>2026-27</td>\n</tr>\n<tr class=\"even\">\n<td>Neapolis</td>\n<td>anx-nea-esxi02</td>\n<td>HPE ProLiant DL360 Gen9</td>\n<td>1</td>\n<td>RETIRED/obsolete por HPE</td>\n<td>2026-27</td>\n</tr>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>anx-nea-esxi04</td>\n<td>HPE ProLiant DL380 Gen9</td>\n<td>1</td>\n<td>RETIRED/obsolete por HPE</td>\n<td>2026-27</td>\n</tr>\n<tr class=\"even\">\n<td>Neapolis</td>\n<td>anx-nea-esxi05</td>\n<td>HPE ProLiant DL380 Gen9</td>\n<td>1</td>\n<td>RETIRED/obsolete por HPE</td>\n<td>2026-27</td>\n</tr>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>anx-nea-esxi06</td>\n<td>HPE ProLiant DL360 Gen9</td>\n<td>1</td>\n<td>RETIRED/obsolete por HPE</td>\n<td>2026-27</td>\n</tr>\n<tr class=\"even\">\n<td>Equinix</td>\n<td>anx-tv-esxi02</td>\n<td>HPE ProLiant DL360 Gen10</td>\n<td>1</td>\n<td>QuickSpecs RETIRED; HPE public\u00f3 proceso EOL Gen10</td>\n<td>2028-29</td>\n</tr>\n<tr class=\"odd\">\n<td>Equinix</td>\n<td>anx-tv-esxi03</td>\n<td>HPE ProLiant DL360 Gen10</td>\n<td>1</td>\n<td>QuickSpecs RETIRED; HPE public\u00f3 proceso EOL Gen10</td>\n<td>2028-29</td>\n</tr>\n<tr class=\"even\">\n<td>Neapolis</td>\n<td>ANX-NEA-BCKP01</td>\n<td>HPE ProLiant DL380 Gen9</td>\n<td>1</td>\n<td>RETIRED/obsolete por HPE</td>\n<td>2026-27</td>\n</tr>\n<tr class=\"odd\">\n<td>Neapolis</td>\n<td>ANX-NEA-BCKP02</td>\n<td>HPE ProLiant DL380 Gen10</td>\n<td>1</td>\n<td>QuickSpecs RETIRED; HPE public\u00f3 proceso EOL Gen10</td>\n<td>2028-29</td>\n</tr>\n<tr class=\"even\">\n<td>Cliente: VNG Aparcaments</td>\n<td>ANX-VNGP-EDGE-ROS01</td>\n<td>MikroTik RB3011UiAS-RM</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28 / decisi\u00f3n comercial</td>\n</tr>\n<tr class=\"odd\">\n<td>Cliente: Fundaci\u00f3n Camilo de Lellis / FHRSC</td>\n<td>ANX-FHS-INT-ROS01</td>\n<td>MikroTik RB1100</td>\n<td>1</td>\n<td>DISCONTINUED por fabricante</td>\n<td>2027-28 / decisi\u00f3n comercial</td>\n</tr>\n</tbody>\n</table></div>\n<h1 id=\"anexo-b.-identificaci\u00f3n-de-radioenlaces-aportada-por-anxanet\">Anexo B. Identificaci\u00f3n de radioenlaces aportada por Anxanet</h1>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 18%\" />\n<col style=\"width: 33%\" />\n<col style=\"width: 48%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Sistema</strong></th>\n<th><strong>Dato identificado</strong></th>\n<th><strong>Evidencia / observaci\u00f3n</strong></th>\n</tr>\n</thead>\n<tbody>\n<tr class=\"odd\">\n<td>SIAE ALFOplus2</td>\n<td>TRD-HSAA / TRD-HRSC \u00b7 23 GHz \u00b7 firmware N50052 01.06.00</td>\n<td>Captura Web Local Craft Terminal de Anxanet, 18/08/2026.</td>\n</tr>\n<tr class=\"even\">\n<td>Ceragon IP-50C</td>\n<td>ANX-HCAP-TRD-PTP01 \u00b7 running version 13.10.0.0.161</td>\n<td>Captura de gesti\u00f3n Ceragon. Extremo HCAP sustituido en julio 2026.</td>\n</tr>\n<tr class=\"odd\">\n<td>Cambium PTP650 family</td>\n<td>ANX-CID-DOL-PTP01 \u00b7 software 50650-01-47</td>\n<td>Captura de gesti\u00f3n del enlace de backup Hotel Cid-Eurostars/Dolce.</td>\n</tr>\n<tr class=\"even\">\n<td>Cambium/Motorola PTP58600</td>\n<td>ANX-NEA-VEN-ENL01 \u00b7 software 58600-10-04</td>\n<td>Captura de gesti\u00f3n del backup v729 Neapolis-Venca.</td>\n</tr>\n</tbody>\n</table></div>\n<div class=\"table-scroll\"><table>\n<colgroup>\n<col style=\"width: 100%\" />\n</colgroup>\n<thead>\n<tr class=\"header\">\n<th><strong>Resultado \u2014</strong> El inventario queda suficientemente identificado para iniciar la fase de presupuestaci\u00f3n. La \u00fanica excepci\u00f3n consciente es el enlace FAINI, que se tratar\u00e1 como sustituci\u00f3n completa ante fallo. Para Huawei, Aruba 2530 y algunos radios antiguos, el horizonte propuesto es de planificaci\u00f3n interna cuando el fabricante no publica una fecha exacta accesible.</th>\n</tr>\n</thead>\n<tbody>\n</tbody>\n</table></div>\n";

/* Lista de horas para el desplegable de la Agenda, cada 15 minutos
   (00:00, 00:15, 00:30... hasta 23:45). */
function _generarOpcionesHora(){
  const horas = [''];
  for(let h=0; h<24; h++){
    for(let m=0; m<60; m+=15){
      horas.push(String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0'));
    }
  }
  return horas;
}
const MODULES = {
  clientes: {
    label:'Clientes', icon:'👤', color:'#0369A1', section:'Principal',
    singular:'Cliente',
    fields:[
      {key:'nombre', label:'Nombre *', type:'text', required:true},
      {key:'imagen', label:'Foto / Logo', type:'image'},
      {key:'empresa', label:'Empresa', type:'text'},
      {key:'nif', label:'NIF / CIF', type:'text'},
      {key:'telefono', label:'Teléfono', type:'text'},
      {key:'email', label:'Email', type:'email'},
      {key:'calle', label:'Calle y número', type:'text'},
      {key:'poblacion', label:'Población', type:'text'},
      {key:'cp', label:'Código postal', type:'text'},
      {key:'provincia', label:'Provincia', type:'text'},
      {key:'pais', label:'País', type:'text', default:'España'},
      {key:'notas', label:'Notas', type:'textarea', full:true},
    ],
    columns:[['imagen','Foto'],['nombre','Nombre'],['empresa','Empresa'],['telefono','Teléfono'],['email','Email'],['poblacion','Población']],
    search:['nombre','empresa','nif','telefono','email'],
    sort:'nombre',
    render:{ imagen: v=>renderThumb(v) },
  },
  inventario: {
    label:'Inventario ADTI', icon:'📦', color:'#7C3AED', section:'Principal',
    singular:'Artículo',
    fields:[
      {key:'nombre', label:'Productos *', type:'text', required:true},
      {key:'imagen', label:'Imagen del producto', type:'image'},
      {key:'codigo', label:'Código', type:'text'},
      {key:'categoria', label:'Categoría', type:'text', datalist:true},
      {key:'estadoProducto', label:'Estado del producto', type:'select', options:['Nuevo','Refurbished','Pendiente revisión'], default:'Nuevo'},
      {key:'equivalencia', label:'Wingest', type:'text'},
      {key:'dolibar', label:'Dolibar', type:'text'},
      {key:'modelo', label:'Modelo', type:'text', datalist:true},
      {key:'stock', label:'Stock', type:'number', default:0, min:0},
      {key:'precio', label:'Precio (€)', type:'number', step:'0.01', default:0, min:0},
      {key:'proveedor', label:'Proveedor', type:'text'},
      {key:'ubicacion', label:'Ubicación', type:'text'},
      {key:'distancia', label:'Distancia / Medida', type:'text'},
      {key:'notas', label:'Notas', type:'textarea', full:true},
    ],
    columns:[['imagen','Foto','5%'],['inventarioOrigen','Inv.','6%'],['codigo','Código','5%'],['nombre','Productos','12%'],['modelo','Modelo','9%'],['equivalencia','Wingest','9%'],['dolibar','Dolibar','8%'],['categoria','Categoría','6%'],['estadoProducto','Estado','8%'],['stock','Stock','5%'],['precio','Precio','5%'],['proveedor','Proveedor','6%'],['ubicacion','Ubicación','8%'],['distancia','Distancia/Medida','8%']],
    search:['nombre','codigo','categoria','proveedor','ubicacion','distancia','equivalencia','dolibar','modelo'],
    sort:'nombre',
    render:{ imagen: v=>renderThumb(v),
             inventarioOrigen:()=> `<span class="cat-tag" style="background:#7C3AED33;color:#6D28D9;font-weight:700;">ADTI</span>`,
             nombre:v=>`<span style="font-size:12px;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>`,
             equivalencia:v=>v? `<span style="font-size:12px;color:#15803D;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>` : '',
             modelo:v=>v? `<span style="font-size:12px;font-weight:600;color:#1D4ED8;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>` : '<span style="color:var(--text-faint)">—</span>',
             categoria:v=>v? `<span class="cat-tag" style="${catTagStyle(v)}">${esc(v)}</span>` : '<span style="color:var(--text-faint)">—</span>',
             estadoProducto:v=>({Nuevo:'badge-green',Refurbished:'badge-blue','Pendiente revisión':'badge-amber'}[v]?`<span class="badge ${({Nuevo:'badge-green',Refurbished:'badge-blue','Pendiente revisión':'badge-amber'})[v]}">${v}</span>`:(v||'')),
             stock:v=>v<=0?'<span class="badge badge-red">0</span>':(v<5?`<span class="badge badge-amber">${v}</span>`:`<span class="badge badge-green">${v}</span>`),
             precio:v=>v?('€\u00A0'+Number(v).toFixed(2)):'',
             notas:v=>{ if(!v) return ''; const t=esc(v); return `<span style="display:block;white-space:normal;word-break:break-word;">${t}</span>`; } }
  },
  inventario_isp: {
    label:'Inventario ISP', icon:'🌐', color:'#0891B2', section:'Principal',
    singular:'Artículo',
    fields:[
      {key:'nombre', label:'Productos *', type:'text', required:true},
      {key:'imagen', label:'Imagen del producto', type:'image'},
      {key:'codigo', label:'Código', type:'text'},
      {key:'categoria', label:'Categoría', type:'text', datalist:true},
      {key:'estadoProducto', label:'Estado del producto', type:'select', options:['Nuevo','Refurbished','Pendiente revisión'], default:'Nuevo'},
      {key:'equivalencia', label:'Wingest', type:'text'},
      {key:'dolibar', label:'Dolibar', type:'text'},
      {key:'modelo', label:'Modelo', type:'text', datalist:true},
      {key:'stock', label:'Stock', type:'number', default:0, min:0},
      {key:'precio', label:'Precio (€)', type:'number', step:'0.01', default:0, min:0},
      {key:'proveedor', label:'Proveedor', type:'text'},
      {key:'ubicacion', label:'Ubicación', type:'text'},
      {key:'distancia', label:'Distancia / Medida', type:'text'},
      {key:'notas', label:'Notas', type:'textarea', full:true},
    ],
    columns:[['imagen','Foto','5%'],['inventarioOrigen','Inv.','6%'],['codigo','Código','5%'],['nombre','Productos','12%'],['modelo','Modelo','9%'],['equivalencia','Wingest','9%'],['dolibar','Dolibar','8%'],['categoria','Categoría','6%'],['estadoProducto','Estado','8%'],['stock','Stock','5%'],['precio','Precio','5%'],['proveedor','Proveedor','6%'],['ubicacion','Ubicación','8%'],['distancia','Distancia/Medida','8%']],
    search:['nombre','codigo','categoria','proveedor','ubicacion','distancia','equivalencia','dolibar','modelo'],
    sort:'nombre',
    render:{ imagen: v=>renderThumb(v),
             inventarioOrigen:()=> `<span class="cat-tag" style="background:#0891B233;color:#0E7490;font-weight:700;">ISP</span>`,
             nombre:v=>`<span style="font-size:12px;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>`,
             equivalencia:v=>v? `<span style="font-size:12px;color:#15803D;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>` : '',
             modelo:v=>v? `<span style="font-size:12px;font-weight:600;color:#1D4ED8;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>` : '<span style="color:var(--text-faint)">—</span>',
             categoria:v=>v? `<span class="cat-tag" style="${catTagStyle(v)}">${esc(v)}</span>` : '<span style="color:var(--text-faint)">—</span>',
             estadoProducto:v=>({Nuevo:'badge-green',Refurbished:'badge-blue','Pendiente revisión':'badge-amber'}[v]?`<span class="badge ${({Nuevo:'badge-green',Refurbished:'badge-blue','Pendiente revisión':'badge-amber'})[v]}">${v}</span>`:(v||'')),
             stock:v=>v<=0?'<span class="badge badge-red">0</span>':(v<5?`<span class="badge badge-amber">${v}</span>`:`<span class="badge badge-green">${v}</span>`),
             precio:v=>v?('€\u00A0'+Number(v).toFixed(2)):'',
             notas:v=>{ if(!v) return ''; const t=esc(v); return `<span style="display:block;white-space:normal;word-break:break-word;">${t}</span>`; } }
  },
  inventario_anxanet: {
    label:'Inventario ANXANET', icon:'📡', color:'#E11D48', section:'Principal',
    singular:'Artículo',
    fields:[
      {key:'nombre', label:'Productos *', type:'text', required:true},
      {key:'imagen', label:'Imagen del producto', type:'image'},
      {key:'codigo', label:'Código', type:'text'},
      {key:'categoria', label:'Categoría', type:'text', datalist:true},
      {key:'estadoProducto', label:'Estado del producto', type:'select', options:['Nuevo','Refurbished','Pendiente revisión'], default:'Nuevo'},
      {key:'equivalencia', label:'Wingest', type:'text'},
      {key:'dolibar', label:'Dolibar', type:'text'},
      {key:'modelo', label:'Modelo', type:'text', datalist:true},
      {key:'stock', label:'Stock', type:'number', default:0, min:0},
      {key:'precio', label:'Precio (€)', type:'number', step:'0.01', default:0, min:0},
      {key:'proveedor', label:'Proveedor', type:'text'},
      {key:'ubicacion', label:'Ubicación', type:'text'},
      {key:'distancia', label:'Distancia / Medida', type:'text'},
      {key:'notas', label:'Notas', type:'textarea', full:true},
    ],
    columns:[['imagen','Foto','5%'],['inventarioOrigen','Inv.','6%'],['codigo','Código','5%'],['nombre','Productos','12%'],['modelo','Modelo','9%'],['equivalencia','Wingest','9%'],['dolibar','Dolibar','8%'],['categoria','Categoría','6%'],['estadoProducto','Estado','8%'],['stock','Stock','5%'],['precio','Precio','5%'],['proveedor','Proveedor','6%'],['ubicacion','Ubicación','8%'],['distancia','Distancia/Medida','8%']],
    search:['nombre','codigo','categoria','proveedor','ubicacion','distancia','equivalencia','dolibar','modelo'],
    sort:'nombre',
    render:{ imagen: v=>renderThumb(v),
             inventarioOrigen:()=> `<span class="cat-tag" style="background:#E11D4833;color:#BE123C;font-weight:700;">ANXANET</span>`,
             nombre:v=>`<span style="font-size:12px;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>`,
             equivalencia:v=>v? `<span style="font-size:12px;color:#15803D;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>` : '',
             modelo:v=>v? `<span style="font-size:12px;font-weight:600;color:#1D4ED8;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>` : '<span style="color:var(--text-faint)">—</span>',
             categoria:v=>v? `<span class="cat-tag" style="${catTagStyle(v)}">${esc(v)}</span>` : '<span style="color:var(--text-faint)">—</span>',
             estadoProducto:v=>({Nuevo:'badge-green',Refurbished:'badge-blue','Pendiente revisión':'badge-amber'}[v]?`<span class="badge ${({Nuevo:'badge-green',Refurbished:'badge-blue','Pendiente revisión':'badge-amber'})[v]}">${v}</span>`:(v||'')),
             stock:v=>v<=0?'<span class="badge badge-red">0</span>':(v<5?`<span class="badge badge-amber">${v}</span>`:`<span class="badge badge-green">${v}</span>`),
             precio:v=>v?('€\u00A0'+Number(v).toFixed(2)):'',
             notas:v=>{ if(!v) return ''; const t=esc(v); return `<span style="display:block;white-space:normal;word-break:break-word;">${t}</span>`; } }
  },
  inventario_ext: {
    label:'Ext · Material de cliente', icon:'♻️', color:'#7C3AED', section:'Principal',
    singular:'Producto',
    fields:[
      {key:'nombre', label:'Nombre del producto *', type:'text', required:true},
      {key:'imagen', label:'Imagen del producto', type:'image'},
      {key:'codigo', label:'Código', type:'text'},
      {key:'cliente', label:'Cliente de origen', type:'text', datalist:true},
      {key:'origen', label:'Origen *', type:'select', options:['Usado de cliente','Retirado de cliente','Nuevo'], default:'Usado de cliente'},
      {key:'categoria', label:'Categoría', type:'text', datalist:true},
      {key:'precio', label:'Precio unitario (€)', type:'number', step:'0.01', default:0, min:0},
      {key:'stock', label:'Cantidad en stock', type:'number', default:0, min:0},
      {key:'stockMin', label:'Stock mínimo de alerta', type:'number', default:1, min:0},
      {key:'ubicacion', label:'Ubicación / Notas', type:'text', full:true},
    ],
    columns:[['imagen','Foto','5%'],['codigo','Código','8%'],['nombre','Producto','18%'],['cliente','Cliente','12%'],['origen','Origen','9%'],['categoria','Categoría','10%'],['precio','Precio unit.','7%'],['stock','Stock','6%'],['stockMin','Mín.','4%'],['ubicacion','Ubicación / Notas','13%']],
    search:['nombre','codigo','cliente','categoria','ubicacion','origen'],
    sort:'nombre',
    render:{ imagen: v=>renderThumb(v),
             codigo:v=>`<span style="font-weight:600;color:var(--text-dim);white-space:nowrap;">${esc(v||'')}</span>`,
             nombre:v=>`<span style="font-weight:600;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>`,
             origen:v=> v==='Usado de cliente' ? '<span class="badge" style="background:#EDE9FE;color:#6D28D9;">Usado</span>' : (v==='Retirado de cliente' ? '<span class="badge" style="background:#FFEDD5;color:#C2410C;">Retirado</span>' : '<span class="badge badge-green">Nuevo</span>'),
             categoria:v=>v? `<span class="cat-tag" style="${catTagStyle(v)}">${esc(v)}</span>` : '<span style="color:var(--text-faint)">—</span>',
             stock:v=>v<=0?'<span class="badge badge-red">0</span>':(v<5?`<span class="badge badge-amber">${v}</span>`:`<span class="badge badge-green">${v}</span>`),
             precio:v=>v?`<span style="white-space:nowrap;">€ ${Number(v).toFixed(2)}</span>`:'',
             ubicacion:v=>v?`<span style="white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>`:'' }
  },
  inventario_ext_base: {
    label:'Ext · Stock Base', icon:'🏬', color:'#0F766E', section:'Principal',
    singular:'Producto',
    fields:[
      {key:'nombre', label:'Nombre del producto *', type:'text', required:true},
      {key:'imagen', label:'Imagen del producto', type:'image'},
      {key:'codigo', label:'Código', type:'text'},
      {key:'categoria', label:'Categoría', type:'text', datalist:true},
      {key:'proveedor', label:'Proveedor', type:'text'},
      {key:'precio', label:'Precio unitario (€)', type:'number', step:'0.01', default:0, min:0},
      {key:'stock', label:'Cantidad que hay', type:'number', default:0, min:0},
      {key:'stockMin', label:'Cantidad que tiene que haber', type:'number', default:1, min:0},
      {key:'ubicacion', label:'Ubicación', type:'text'},
      {key:'notas', label:'Notas', type:'textarea', full:true},
    ],
    columns:[['imagen','Foto','5%'],['codigo','Código','8%'],['nombre','Producto','22%'],['categoria','Categoría','10%'],['proveedor','Proveedor','11%'],['precio','Precio unit.','7%'],['stock','Hay','6%'],['stockMin','Debe haber','7%'],['falta','Falta','6%'],['ubicacion','Ubicación','12%']],
    search:['nombre','codigo','categoria','proveedor','ubicacion','notas'],
    sort:'nombre',
    render:{ imagen: v=>renderThumb(v),
             codigo:v=>`<span style="font-weight:600;color:var(--text-dim);white-space:nowrap;">${esc(v||'')}</span>`,
             nombre:v=>`<span style="font-weight:600;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>`,
             categoria:v=>v? `<span class="cat-tag" style="${catTagStyle(v)}">${esc(v)}</span>` : '<span style="color:var(--text-faint)">—</span>',
             precio:v=>v?`<span style="white-space:nowrap;">€ ${Number(v).toFixed(2)}</span>`:'',
             stock:(v,it)=>{ const n = Number(v)||0, min = Number(it && it.stockMin)||0; return n < min ? `<span class="badge badge-red">${n}</span>` : (n === min && min > 0 ? `<span class="badge badge-amber">${n}</span>` : `<span class="badge badge-green">${n}</span>`); },
             falta:(v,it)=>{ const f = (Number(it && it.stockMin)||0) - (Number(it && it.stock)||0); return f > 0 ? `<span class="badge badge-red">faltan ${f}</span>` : '<span style="color:var(--text-faint)">✓</span>'; },
             ubicacion:v=>v?`<span style="white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>`:'' }
  },
  tareas: {
    label:'Tareas', icon:'✅', color:'#4F46E5', section:'Principal',
    singular:'Tarea',
    fields:[
      {key:'descripcion', label:'Descripción *', type:'text', required:true, full:true},
      {key:'imagen', label:'Foto adjunta', type:'image'},
      {key:'inicio', label:'Fecha inicio', type:'date'},
      {key:'vencimiento', label:'Fecha vencimiento', type:'date'},
      {key:'prioridad', label:'Prioridad', type:'select', options:['Baja','Media','Alta'], default:'Media'},
      {key:'completada', label:'Completada', type:'checkbox'},
    ],
    columns:[['imagen','Foto'],['descripcion','Descripción'],['vencimiento','Vencimiento'],['prioridad','Prioridad'],['completada','Estado']],
    search:['descripcion'],
    sort:'descripcion',
    render:{
      imagen:v=>renderThumb(v),
      vencimiento:v=>fmtDate(v),
      prioridad:v=>({Alta:'badge-red',Media:'badge-amber',Baja:'badge-gray'}[v]?`<span class="badge ${({Alta:'badge-red',Media:'badge-amber',Baja:'badge-gray'})[v]}">${v}</span>`:v),
      completada:v=>v?'<span class="badge badge-green">Hecha</span>':'<span class="badge badge-blue">Pendiente</span>'
    }
  },
  agenda: {
    label:'Agenda', icon:'📅', color:'#DB2777', section:'Principal',
    singular:'Cita',
    fields:[
      {key:'titulo', label:'Título *', type:'text', required:true},
      {key:'fecha', label:'Fecha *', type:'date', required:true},
      {key:'hora', label:'Hora', type:'select', options:_generarOpcionesHora(), placeholder:'Elige una hora'},
      {key:'categoria', label:'Tipo', type:'select', options:['Reunión','Entrega','Visita','Llamada','Revisión','Otro'], default:'Reunión'},
      {key:'lugar', label:'Lugar', type:'text'},
      {key:'clienteId', label:'Cliente relacionado', type:'ref', ref:'clientes', refLabel:'nombre'},
      {key:'notas', label:'Notas', type:'textarea', full:true},
      {key:'completada', label:'Ya pasada / hecha', type:'checkbox'},
    ],
    columns:[['fecha','Fecha'],['hora','Hora'],['titulo','Título'],['categoria','Tipo'],['lugar','Lugar'],['completada','Estado']],
    search:['titulo','lugar','notas'],
    sort:'titulo',
    render:{
      fecha:v=>fmtDate(v),
      categoria:v=>({Reunión:'badge-blue',Entrega:'badge-green',Visita:'badge-amber',Llamada:'badge-gray',Revisión:'badge-red',Otro:'badge-gray'}[v]?`<span class="badge ${({Reunión:'badge-blue',Entrega:'badge-green',Visita:'badge-amber',Llamada:'badge-gray',Revisión:'badge-red',Otro:'badge-gray'})[v]}">${v}</span>`:(v||'')),
      completada:v=>v?'<span class="badge badge-green">Hecha</span>':'<span class="badge badge-blue">Pendiente</span>'
    }
  },
  albaranes: {
    label:'Albaranes', icon:'📄', color:'#EA580C', section:'Principal',
    singular:'Albarán',
    fields:[
      {key:'numero', label:'Número *', type:'text', required:true},
      {key:'direccionRemitente', label:'Dirección del remitente (quién lo envía)', type:'textarea', full:true},
      {key:'clienteId', label:'Cliente', type:'ref', ref:'clientes', refLabel:'nombre'},
      {key:'direccionEntrega', label:'Dirección de entrega', type:'textarea', full:true},
      {key:'fecha', label:'Fecha', type:'date'},
      {key:'estado', label:'Estado', type:'select', options:['Pendiente','Entregado','Facturado'], default:'Pendiente'},
      {key:'items', label:'Productos entregados', type:'lineitems'},
      {key:'imagen', label:'Foto / escaneo', type:'image'},
      {key:'sinPrecio', label:'Albarán sin precios (solo cantidades)', type:'checkbox', default:false},
      {key:'iva', label:'IVA (%)', type:'number', step:'0.01', default:21, visible:(get)=> !get('sinPrecio')},
      {key:'total', label:'Total (€, con IVA)', type:'number', step:'0.01', readOnly:true, visible:(get)=> !get('sinPrecio'),
        computeFrom:(get)=>{
          let items = []; try{ items = JSON.parse(get('items')||'[]'); }catch(e){}
          const subtotal = items.reduce((s,it)=> s + (Number(it.precio)||0)*(Number(it.cantidad)||0), 0);
          const iva = Number(get('iva'))||0;
          return (subtotal * (1 + iva/100)).toFixed(2);
        }
      },
      {key:'contenido', label:'Notas / detalle', type:'textarea', full:true},
      {key:'firmaEntrega', label:'Firma de quien entrega', type:'signature'},
      {key:'firmaRecibe', label:'Firma de quien recibe', type:'signature'},
    ],
    columns:[['imagen','Foto'],['numero','Número'],['clienteId','Cliente'],['fecha','Fecha'],['estado','Estado'],['items','Productos'],['total','Total']],
    search:['numero','contenido','direccionRemitente'],
    sort:'numero',
    render:{
      imagen:v=>renderThumb(v),
      fecha:v=>fmtDate(v),
      total:v=>v?('€\u00A0'+Number(v).toFixed(2)):'',
      estado:v=>({Pendiente:'badge-amber',Entregado:'badge-blue',Facturado:'badge-green'}[v]?`<span class="badge ${({Pendiente:'badge-amber',Entregado:'badge-blue',Facturado:'badge-green'})[v]}">${v}</span>`:v),
      clienteId:(v,item,refCache)=>refLabelLookup((refCache&&refCache.clientes)||[], v, 'nombre'),
      items:v=>{
        let arr=[]; try{ arr = JSON.parse(v||'[]'); }catch(e){ arr=[]; }
        if(!arr.length) return '<span style="color:var(--text-faint)">—</span>';
        const totalQty = arr.reduce((s,it)=> s + (Number(it.cantidad)||0), 0);
        return `${arr.length} producto${arr.length===1?'':'s'} <span style="color:var(--text-faint)">(${totalQty} ud.)</span>`;
      }
    }
  },
  vehiculos: {
    label:'Vehículos', icon:'🚗', color:'#065F46', section:'Módulos',
    singular:'Vehículo',
    fields:[
      {key:'matricula', label:'Matrícula *', type:'text', required:true},
      {key:'imagen', label:'Foto del vehículo', type:'image'},
      {key:'marca', label:'Marca', type:'text'},
      {key:'modelo', label:'Modelo', type:'text'},
      {key:'anio', label:'Año', type:'number'},
      {key:'conductor', label:'Conductor asignado', type:'text'},
      {key:'itv', label:'Próxima ITV', type:'date'},
      {key:'seguro', label:'Vencimiento seguro', type:'date'},
      {key:'km', label:'Kilometraje', type:'number'},
      {key:'proximaRevisionKm', label:'Próxima revisión (km)', type:'number'},
      {key:'citaTaller', label:'Revisión (cita taller)', type:'date'},
      {key:'taller', label:'Taller', type:'text', datalist:true},
      {key:'notas', label:'Notas', type:'textarea', full:true},
    ],
    columns:[['imagen','Foto','5%'],['matricula','Matrícula','7%'],['marca','Marca','7%'],['modelo','Modelo','7%'],['conductor','Conductor','8%'],['itv','ITV','8%'],['seguro','Seguro','8%'],['km','Revisión','6%'],['citaTaller','Cita taller','9%'],['taller','Taller','13%'],['notas','Notas','12%']],
    search:['matricula','marca','modelo','conductor','taller'],
    sort:'matricula',
    render:{
      imagen:v=>renderThumb(v),
      itv:v=>_renderFechaVehiculo(v),
      seguro:v=>_renderFechaVehiculo(v),
      citaTaller:v=>_renderFechaVehiculo(v),
      km:(v,item)=>{
        const km = Number(v)||0;
        const limite = Number(item.proximaRevisionKm)||0;
        if(!limite) return `<span class="mono">${km.toLocaleString('es-ES')} km</span>`;
        const pasado = km >= limite;
        const cerca = !pasado && (limite - km) <= 1000;
        const color = pasado ? '#E11D48' : (cerca ? '#D97706' : 'var(--text-dim)');
        const aviso = pasado ? ' ⚠️ tocaba a los '+limite.toLocaleString('es-ES')+' km' : (cerca ? ' · quedan '+(limite-km).toLocaleString('es-ES')+' km' : '');
        return `<span class="mono" style="color:${color};">${km.toLocaleString('es-ES')} km${aviso}</span>`;
      },
      notas:v=>v ? `<span style="white-space:normal;word-break:break-word;display:inline-block;font-size:12.5px;color:var(--text-dim);">${esc(v)}</span>` : '<span style="color:var(--text-faint)">—</span>',
    }
  },
  transportista: {
    label:'Almacén Entradas', icon:'🚛', color:'#B45309', section:'Módulos',
    singular:'Entrada',
    fields:[
      {key:'nombre', label:'Producto *', type:'text', required:true},
      {key:'fecha', label:'Fecha de entrada', type:'date', default:()=>fechaLocalISO()},
      {key:'empresa', label:'Proveedor', type:'text'},
      {key:'telefono', label:'Teléfono', type:'text'},
      {key:'email', label:'Email', type:'email'},
      {key:'vehiculo', label:'Estado de recepción', type:'select', options:['Recibido','Pendiente','Parcial'], default:'Recibido'},
      {key:'zona', label:'Empresa de transporte', type:'select', options:['SEUR','MRW','Correos Express','DHL','GLS','TNT','UPS','FedEx','Nacex','Transporte propio','Otro']},
      {key:'inventarioTipo', label:'Inventario', type:'select', options:['ADTI','ISP','ANXANET'], default:'ADTI'},
      {key:'productoId', label:'Producto de Inventario (elígelo aquí para que se actualice el stock)', type:'ref', ref:'inventario', refLabel:'nombre', full:true},
      {key:'cantidad', label:'Cantidad entregada', type:'number', default:0, min:0, required:true, requireNonZero:true},
      {key:'imagen', label:'Foto de la entrega (albarán, paquete…)', type:'image'},
      {key:'notas', label:'Notas', type:'textarea', full:true, requiredIf:{field:'vehiculo', values:['Pendiente','Parcial']}},
    ],
    columns:[['productoImg','Foto','5%'],['codigoInv','Código','8%'],['nombre','Productos','13%'],['wingestInv','Wingest','8%'],['dolibarInv','Dolibar','8%'],['fecha','Fecha','7%'],['vehiculo','Estado','9%'],['empresa','Proveedor','9%'],['cantidad','Cantidad','7%'],['reverted','Estado stock','9%']],
    search:['nombre','empresa','telefono','zona','fecha'],
    sort:'nombre',
    render:{
      productoId: (v,item,refCache) => { const n = refLabelLookup((refCache&&refCache[_inventarioKeyFromTipo(item.inventarioTipo)])||[], v, 'nombre'); return n ? `<span style="white-space:normal;word-break:break-word;display:inline-block;">${n}</span>` : n; },
      codigoInv: (v,item,refCache) => {
        const prod = item.productoId ? (refCache && refCache[_inventarioKeyFromTipo(item.inventarioTipo)] || []).find(p=>p.id===item.productoId) : null;
        const codigo = prod && prod.codigo;
        return codigo ? `<span style="white-space:normal;word-break:break-word;display:inline-block;">${esc(codigo)}</span>` : '<span style="color:var(--text-faint);">—</span>';
      },
      wingestInv: (v,item,refCache) => {
        const prod = item.productoId ? (refCache && refCache[_inventarioKeyFromTipo(item.inventarioTipo)] || []).find(p=>p.id===item.productoId) : null;
        const wingest = prod && prod.equivalencia;
        return wingest ? `<span style="white-space:normal;word-break:break-word;display:inline-block;">${esc(wingest)}</span>` : '<span style="color:var(--text-faint);">—</span>';
      },
      dolibarInv: (v,item,refCache) => {
        const prod = item.productoId ? (refCache && refCache[_inventarioKeyFromTipo(item.inventarioTipo)] || []).find(p=>p.id===item.productoId) : null;
        const dolibar = prod && prod.dolibar;
        return dolibar ? `<span style="white-space:normal;word-break:break-word;display:inline-block;">${esc(dolibar)}</span>` : '<span style="color:var(--text-faint);">—</span>';
      },
      productoImg: (v,item,refCache) => renderThumb(item.imagen || refImageLookup((refCache&&refCache[_inventarioKeyFromTipo(item.inventarioTipo)])||[], item.productoId)),
      fecha: v => v ? fmtDate(v) : '<span style="color:var(--text-faint);">—</span>',
      vehiculo: v=>({Recibido:'badge-green',Pendiente:'badge-red',Parcial:'badge-amber'}[v]?`<span class="badge ${({Recibido:'badge-green',Pendiente:'badge-red',Parcial:'badge-amber'})[v]}">${v}</span>`:(v||'')),
      reverted: v => v ? '<span class="badge badge-gray">Revertido</span>' : '<span class="badge badge-blue">Aplicado</span>' },
    stockEffect:{ field:'productoId', qtyField:'cantidad', sign:1, compute:(rec)=>{ const qty = Number(rec.cantidad)||0; return qty ? [{qty:qty}] : []; } },
  },
  almacen: {
    label:'Almacén Salida', icon:'🏭', color:'#0F766E', section:'Módulos',
    singular:'Salida',
    fields:[
      {key:'ubicacion', label:'Código / referencia (texto libre) *', type:'text', required:true},
      {key:'fecha', label:'Fecha de salida', type:'date'},
      {key:'zona', label:'Origen del producto', type:'text'},
      {key:'destino', label:'Destino del producto', type:'text'},
      {key:'responsable', label:'Responsable del producto', type:'text'},
      {key:'estante', label:'Ubicación', type:'text'},
      {key:'inventarioTipo', label:'Inventario', type:'select', options:['ADTI','ISP','ANXANET'], default:'ADTI'},
      {key:'productoId', label:'Producto de Inventario (elígelo aquí para que se actualice el stock)', type:'ref', ref:'inventario', refLabel:'nombre', full:true},
      {key:'contenido', label:'Contenido / descripción', type:'text'},
      {key:'tipo', label:'Tipo de movimiento', type:'select', options:['Salida','Prestado','Devuelto'], default:'Salida'},
      {key:'devolucionTipo', label:'¿Devolución completa o parcial?', type:'select', options:['Completa','Parcial'], default:'Completa',
        visible:(get)=> get('tipo')==='Devuelto'},
      {key:'cantidad', label:'Cantidad (se resta del inventario)', type:'number', default:0, min:0,
        dynamicLabel:(get)=> get('tipo')==='Devuelto'
          ? (get('devolucionTipo')==='Parcial' ? 'Cantidad total a gestionar (se reparte abajo)' : 'Cantidad devuelta (se suma al inventario)')
          : 'Cantidad (se resta del inventario)',
        required:true,
        requireNonZero:true},
      {key:'cantidadQueda', label:'Cantidad que se queda el cliente (ya descontada, no resta de nuevo)', type:'number', default:0, min:0,
        visible:(get)=> get('tipo')==='Devuelto' && get('devolucionTipo')==='Parcial',
        required:(get)=> get('tipo')==='Devuelto' && get('devolucionTipo')==='Parcial'},
      {key:'cantidadDevuelve', label:'Cantidad que devuelve (suma al inventario)', type:'number', default:0, min:0,
        visible:(get)=> get('tipo')==='Devuelto' && get('devolucionTipo')==='Parcial',
        readOnly:true,
        computeFrom:(get)=>{
          const total = Number(get('cantidad'))||0;
          const queda = Number(get('cantidadQueda'))||0;
          return Math.max(0, total - queda);
        }},
      {key:'imagen', label:'Foto de la ubicación / estantería', type:'image'},
      {key:'notas', label:'Notas', type:'textarea', full:true},
    ],
    columns:[['productoImg','Foto','5%'],['productoId','Productos','12%'],['movimiento','Movimiento','10%'],['fecha','Fecha','7%'],['ubicacion','Código producto','8%'],['estante','Ubicación','8%'],['zona','Origen','7%'],['destino','Destino','7%'],['responsable','Responsable','7%'],['origenAlbaranId','Procedencia','7%'],['reverted','Estado stock','7%']],
    search:['ubicacion','estante','zona','destino','responsable','contenido','fecha'],
    sort:'ubicacion',
    render:{
      productoId: (v,item,refCache) => {
        const invList = (refCache && refCache[_inventarioKeyFromTipo(item.inventarioTipo)]) || [];
        const prod = v ? invList.find(p=>p.id===v) : null;
        if(prod) return `<span style="white-space:normal;word-break:break-word;display:inline-block;">${esc(prod.nombre)}</span>`;
        // Sin producto enlazado (típico en movimientos antiguos de la app
        // anterior, donde ese producto puede que ya no exista en
        // Inventario) — se muestra el texto libre de "Contenido /
        // descripción" en su lugar, para no dejar la columna en blanco.
        if(item.contenido) return `<span style="white-space:normal;word-break:break-word;display:inline-block;opacity:.75;font-style:italic;" title="Sin enlazar a Inventario — texto de Contenido/descripción">${esc(item.contenido)}</span>`;
        return '<span style="color:var(--text-faint)">—</span>';
      },
      productoImg: (v,item,refCache) => renderThumb(item.imagen || refImageLookup((refCache&&refCache[_inventarioKeyFromTipo(item.inventarioTipo)])||[], item.productoId)),
      movimiento: (v,item) => {
        // Si el movimiento está revertido, se muestra apagado (gris) para
        // que se note a simple vista que ya no está activo, en vez de
        // seguir viéndose exactamente igual que cuando sí sumaba/restaba.
        const wrap = item.reverted ? (html)=> `<span style="opacity:.55;text-decoration:line-through;">${html}</span>` : (html)=>html;
        if(item.tipo === 'Devuelto'){
          if(item.devolucionTipo === 'Parcial'){
            const q = Number(item.cantidadQueda)||0, d = Number(item.cantidadDevuelve)||0;
            const cls1 = item.reverted ? 'badge-gray' : 'badge-amber';
            const cls2 = item.reverted ? 'badge-gray' : 'badge-green';
            // Apiladas una encima de otra (en vez de en la misma línea) para
            // que no se corten ni se amontonen en columnas estrechas.
            return wrap(`<div style="display:flex;flex-direction:column;gap:3px;align-items:flex-start;">
              <span class="badge ${cls1}" style="white-space:nowrap;">🔸 Cliente: ${q}</span>
              <span class="badge ${cls2}" style="white-space:nowrap;">↩️ Devuelve: ${d}</span>
            </div>`);
          }
          const cls = item.reverted ? 'badge-gray' : 'badge-green';
          return wrap(`<span class="badge ${cls}">Devuelto: ${Number(item.cantidad)||0}</span>`);
        }
        const cls = item.reverted ? 'badge-gray' : (item.tipo==='Prestado' ? 'badge-blue' : 'badge-red');
        return wrap(`<span class="badge ${cls}">${esc(item.tipo||'Salida')}: ${Number(item.cantidad)||0}</span>`);
      },
      fecha: v => v ? fmtDate(v) : '<span style="color:var(--text-faint);">—</span>',
      ubicacion: (v,item,refCache) => {
        // El código real de Inventario manda siempre que el producto esté
        // enlazado; el texto libre solo se usa si no hay producto enlazado.
        const prod = item.productoId ? (refCache && refCache[_inventarioKeyFromTipo(item.inventarioTipo)] || []).find(p=>p.id===item.productoId) : null;
        const codigo = (prod && prod.codigo) || v || '';
        return codigo ? `<span style="white-space:normal;word-break:break-word;display:inline-block;">${esc(codigo)}</span>` : '<span style="color:var(--text-faint);">—</span>';
      },
      origenAlbaranId: v => v ? `<span class="badge badge-blue" title="Esta línea se generó sola desde ese albarán. Si la editas, deja de sincronizarse.">📄 Desde albarán</span>` : '<span style="color:var(--text-faint);">Manual</span>',
      reverted: v => v ? '<span class="badge badge-gray">Revertido</span>' : '<span class="badge badge-blue">Aplicado</span>' },
    stockEffect:{
      field:'productoId',
      compute:(rec)=>{
        const tipo = rec.tipo || 'Salida';
        if(tipo === 'Devuelto'){
          if(rec.devolucionTipo === 'Parcial'){
            // "Cantidad que se queda el cliente" NO resta aquí: esas unidades
            // ya se descontaron del inventario cuando salieron originalmente
            // (por una Salida o un Prestado anteriores). Un registro de
            // Devolución solo debe SUMAR lo que físicamente vuelve.
            const devuelve = Number(rec.cantidadDevuelve)||0;
            return devuelve ? [{qty:devuelve}] : [];
          }
          const qty = Number(rec.cantidad)||0;
          return qty ? [{qty:qty}] : [];
        }
        const qty = Number(rec.cantidad)||0;
        return qty ? [{qty:-qty}] : [];
      }
    },
  },
  servicio_tecnico: {
    label:'Serv. Técnico', icon:'🔧', color:'#E11D48', section:'Módulos',
    singular:'Orden de servicio',
    fields:[
      {key:'clienteId', label:'Cliente', type:'ref', ref:'clientes', refLabel:'nombre'},
      {key:'equipo', label:'Equipo *', type:'text', required:true},
      {key:'imagen', label:'Foto del equipo / avería', type:'image'},
      {key:'problema', label:'Problema / avería', type:'textarea', full:true},
      {key:'estado', label:'Estado', type:'select', options:['Recibido','En reparación','Reparado','Entregado'], default:'Recibido'},
      {key:'fecha_entrada', label:'Fecha entrada', type:'date'},
      {key:'fecha_salida', label:'Fecha salida', type:'date'},
      {key:'tecnico', label:'Técnico asignado', type:'text'},
    ],
    columns:[['imagen','Foto'],['equipo','Equipo'],['clienteId','Cliente'],['estado','Estado'],['fecha_entrada','Entrada'],['tecnico','Técnico']],
    search:['equipo','problema','tecnico'],
    sort:'equipo',
    render:{
      imagen:v=>renderThumb(v),
      fecha_entrada:v=>fmtDate(v),
      estado:v=>({Recibido:'badge-blue','En reparación':'badge-amber',Reparado:'badge-green',Entregado:'badge-gray'}[v]?`<span class="badge ${({Recibido:'badge-blue','En reparación':'badge-amber',Reparado:'badge-green',Entregado:'badge-gray'})[v]}">${v}</span>`:v),
      clienteId:(v,item,refCache)=>refLabelLookup((refCache&&refCache.clientes)||[], v, 'nombre')
    }
  },
  tornilleria: {
    label:'Tornillería', icon:'🔩', color:'#57534E', section:'Módulos',
    singular:'Referencia',
    fields:[
      {key:'referencia', label:'Referencia *', type:'text', required:true},
      {key:'imagen', label:'Foto', type:'image'},
      {key:'tipo', label:'Tipo', type:'select', options:['Tornillo','Tuerca','Arandela','Tirafondo','Otro']},
      {key:'medida', label:'Medida', type:'text'},
      {key:'material', label:'Material', type:'text'},
      {key:'stock', label:'Stock', type:'number', default:0, min:0},
      {key:'ubicacion', label:'Ubicación', type:'text'},
      {key:'notas', label:'Notas', type:'textarea', full:true},
    ],
    columns:[['imagen','Foto'],['referencia','Referencia'],['tipo','Tipo'],['medida','Medida'],['stock','Stock'],['ubicacion','Ubicación']],
    search:['referencia','tipo','medida','material'],
    sort:'referencia',
    render:{ imagen:v=>renderThumb(v), stock:v=>v<=0?'<span class="badge badge-red">0</span>':(v<10?`<span class="badge badge-amber">${v}</span>`:`<span class="badge badge-green">${v}</span>`)}
  },
  manuales: {
    label:'Manuales de Instalación', icon:'📘', color:'#C026D3', section:'Módulos',
    singular:'Manual',
    fields:[
      // Opcional: enlazar con un producto real de Inventario (ADTI o ISP).
      // Al elegirlo, se autorrellenan Modelo/Marca si estaban vacíos — pero
      // se puede seguir escribiendo Modelo/Marca a mano sin enlazar nada,
      // para equipos que no están en Inventario (o que no son "productos"
      // como tal: racks vacíos, mobiliario, etc.).
      {key:'inventarioTipo', label:'Inventario', type:'select', options:['ADTI','ISP','ANXANET'], default:'ADTI'},
      {key:'productoRef', label:'Producto de Inventario (opcional)', type:'ref', ref:'inventario', refLabel:'nombre', noCrearDesdeAqui:true},
      {key:'modelo', label:'Modelo *', type:'text', required:true, datalist:true},
      {key:'marca', label:'Marca / Fabricante', type:'text', datalist:true},
      {key:'tipo', label:'Tipo', type:'select', options:['Switch','Router','Servidor','Patch Panel','Firewall','UPS','Bandeja/Organizador','Otro']},
      {key:'unidadesU', label:'Tamaño (U)', type:'number', min:0},
      {key:'notas', label:'Notas de instalación', type:'textarea', full:true},
    ],
    // No hay forma de mostrar de verdad el contenido de una búsqueda dentro
    // de la app sin una API de pago (esto es una app 100% local, sin
    // servidor propio) — así que en vez de eso, el botón de la lupa abre
    // una búsqueda ya hecha en una pestaña nueva del navegador, lista para
    // entrar al manual que corresponda. Ver buildModuleTableHtml (botón
    // data-buscar-montaje) y buscarManualMontaje().
    columns:[['modelo','Modelo'],['marca','Marca'],['tipo','Tipo'],['unidadesU','Tamaño (U)'],['productoRef','Producto enlazado']],
    search:['modelo','marca','tipo'],
    sort:'modelo',
    render:{
      productoRef: (v,item,refCache) => {
        const n = refLabelLookup((refCache&&refCache[_inventarioKeyFromTipo(item.inventarioTipo)])||[], v, 'nombre');
        return v ? `🔗 ${n}` : n;
      }
    },
  },
  fibra: {
    label:'Latiguillos', icon:'🔌', color:'#0284C7', section:'Fibra Óptica',
    singular:'Latiguillo',
    fields:[
      {key:'referencia', label:'Referencia *', type:'text', required:true},
      {key:'imagen', label:'Foto', type:'image'},
      {key:'conector', label:'Tipo de conector', type:'select', options:['SC','LC','FC','ST','E2000']},
      {key:'longitud', label:'Longitud (m)', type:'number', step:'0.1', min:0},
      {key:'color', label:'Color', type:'text'},
      {key:'stock', label:'Stock', type:'number', default:0, min:0},
      {key:'notas', label:'Notas', type:'textarea', full:true},
    ],
    columns:[['imagen','Foto'],['referencia','Referencia'],['conector','Conector'],['longitud','Longitud (m)'],['color','Color'],['stock','Stock']],
    search:['referencia','conector','color'],
    sort:'referencia',
    render:{ imagen:v=>renderThumb(v), stock:v=>v<=0?'<span class="badge badge-red">0</span>':(v<5?`<span class="badge badge-amber">${v}</span>`:`<span class="badge badge-green">${v}</span>`)}
  },
  pigtails: {
    label:'Pigtail, Conectores, Atenuadores', icon:'🪢', color:'#0D9488', section:'Fibra Óptica',
    singular:'Componente',
    fields:[
      {key:'referencia', label:'Referencia *', type:'text', required:true},
      {key:'imagen', label:'Foto', type:'image'},
      {key:'tipo', label:'Tipo', type:'select', options:['Pigtail','Conector','Adaptador','Atenuador']},
      {key:'conector', label:'Tipo de conector', type:'text'},
      {key:'atenuacion', label:'Atenuación (dB)', type:'number', step:'0.1', min:0},
      {key:'stock', label:'Stock', type:'number', default:0, min:0},
      {key:'notas', label:'Notas', type:'textarea', full:true},
    ],
    columns:[['imagen','Foto'],['referencia','Referencia'],['tipo','Tipo'],['conector','Conector'],['atenuacion','Atenuación (dB)'],['stock','Stock']],
    search:['referencia','tipo','conector'],
    sort:'referencia',
    render:{ imagen:v=>renderThumb(v), stock:v=>v<=0?'<span class="badge badge-red">0</span>':(v<5?`<span class="badge badge-amber">${v}</span>`:`<span class="badge badge-green">${v}</span>`)}
  },
  cablesred: {
    label:'Cable de Red', icon:'🖧', color:'#16A34A', section:'Fibra Óptica',
    singular:'Cable de red',
    fields:[
      {key:'referencia', label:'Referencia *', type:'text', required:true},
      {key:'imagen', label:'Foto', type:'image'},
      {key:'categoria', label:'Categoría', type:'select', options:['Cat5e','Cat6','Cat6A','Cat7','Cat8']},
      {key:'longitud', label:'Longitud (m)', type:'number', step:'0.1', min:0},
      {key:'color', label:'Color', type:'text'},
      {key:'stock', label:'Stock', type:'number', default:0, min:0},
      {key:'notas', label:'Notas', type:'textarea', full:true},
    ],
    columns:[['imagen','Foto'],['referencia','Referencia'],['categoria','Categoría'],['longitud','Longitud (m)'],['color','Color'],['stock','Stock']],
    search:['referencia','categoria','color'],
    sort:'referencia',
    render:{ imagen:v=>renderThumb(v), stock:v=>v<=0?'<span class="badge badge-red">0</span>':(v<5?`<span class="badge badge-amber">${v}</span>`:`<span class="badge badge-green">${v}</span>`)}
  },
  ciclovida: {
    label:'Ciclo de Vida Hardware', icon:'🔌', color:'#D97706', section:'Infraestructura IT',
    singular:'Equipo',
    fields:[
      {key:'nombre', label:'Activo *', type:'text', required:true},
      {key:'modelo', label:'Modelo', type:'text', datalist:true},
      {key:'inventarioTipo', label:'Inventario donde está el repuesto', type:'select', options:['ADTI','ISP']},
      {key:'productoVinculado', label:'Producto vinculado en Inventario (opcional — si no lo eliges, se busca automáticamente por el Modelo)', type:'ref', ref:'inventario', refLabel:'nombre', full:true},
      {key:'fabricante', label:'Fabricante', type:'text', datalist:true},
      {key:'categoria', label:'Categoría', type:'select', options:['Router','Switch','Servidor','Radioenlace','Firewall','NAS','Control de accesos','Otro']},
      {key:'ubicacion', label:'Ubicación / Nodo', type:'text', datalist:true},
      {key:'cantidad', label:'Unidades', type:'number', default:1},
      {key:'funcion', label:'Función', type:'text'},
      {key:'estadoLifecycle', label:'Estado de lifecycle', type:'select', options:['Discontinued (fabricante)','Retired / Obsolete','Phase Out','End-of-Sale','End-of-Life','Legacy (sin fecha confirmada)','Sin EOL localizado','Producto actual','Retirada (no sustituir)']},
      {key:'horizonte', label:'Horizonte', type:'select', options:['2026-27','2027-28','2028-29','2030-31','Reserva de contingencia','Revisar 2028-29','Sin urgencia','Sin previsión','Retirada']},
      {key:'prioridad', label:'Prioridad', type:'select', options:['Alta','Media-alta','Media','Baja-media','Reserva de contingencia','Seguimiento','Sin previsión']},
      {key:'estadoRenovacion', label:'Estado de renovación', type:'select', options:['Pendiente','Presupuestado','En curso','Completado','Descartado'], default:'Pendiente'},
      {key:'fechaLimite', label:'Fecha límite (si hay EOL confirmado)', type:'date'},
      {key:'responsable', label:'Responsable', type:'text'},
      {key:'accionRecomendada', label:'Acción recomendada', type:'textarea'},
      {key:'observaciones', label:'Observaciones', type:'textarea', full:true},
    ],
    columns:[['nombre','Activo','12%'],['modelo','Modelo','13%'],['ubicacion','Ubicación / Nodo','9%'],['categoria','Categoría','8%'],['horizonte','Horizonte','8%'],['estadoLifecycle','Estado lifecycle','10%'],['prioridad','Prioridad','8%'],['estadoRenovacion','Renovación','9%'],['ubicacionStock','Ubicación y stock','13%']],
    search:['nombre','modelo','fabricante','ubicacion','funcion','observaciones','accionRecomendada'],
    sort:'nombre',
    render:{
      nombre:v=>`<span style="font-weight:700;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>`,
      modelo:(v,item,refCache)=>{
        if(!v) return '<span style="color:var(--text-faint)">—</span>';
        const invADTI = (refCache && refCache.inventario) || [];
        const invISP = (refCache && refCache.inventario_isp) || [];
        const {enADTI, enISP} = _modeloEnInventario(v, invADTI, invISP, item.categoria);
        const disponible = enADTI || enISP;
        const color = disponible ? '#059669' : '#E11D48';
        const dot = disponible ? '🟢' : '🔴';
        let etiquetaInv = '';
        if(enADTI && enISP) etiquetaInv = ' (ADTI + ISP)';
        else if(enADTI) etiquetaInv = ' (ADTI)';
        else if(enISP) etiquetaInv = ' (ISP)';
        return `<span style="color:${color};white-space:normal;word-break:break-word;display:inline-block;" title="${disponible?'Modelo disponible en Inventario'+etiquetaInv:'Modelo no encontrado en Inventario'}">${dot} ${esc(v)}${etiquetaInv?`<span style="opacity:.65;font-size:11px;">${etiquetaInv}</span>`:''}</span>`;
      },
      ubicacionStock:(v,item,refCache)=>{
        if(!item.modelo) return '<span style="color:var(--text-faint)">—</span>';
        const invADTI = (refCache && refCache.inventario) || [];
        const invISP = (refCache && refCache.inventario_isp) || [];
        const {productosADTI, productosISP} = _modeloEnInventario(item.modelo, invADTI, invISP, item.categoria);
        // Si hay varios productos que apuntan a la MISMA ubicación (típico
        // de duplicados en Inventario que solo cambian may/minúsculas o un
        // espacio), se muestra esa ubicación UNA sola vez — con el stock
        // TAL CUAL está en ese producto de Inventario, sin sumar nada de
        // los demás que coincidan (para no inventar un total que no está
        // puesto de verdad en ningún sitio).
        function agrupar(lista){
          const grupos = new Map();
          lista.forEach(p=>{
            const clave = _normNombreProducto(p.ubicacion || 'sin ubicación puesta');
            if(!grupos.has(clave)){
              grupos.set(clave, { ubicacion: p.ubicacion || 'sin ubicación puesta', producto: p });
            }
          });
          return [...grupos.values()];
        }
        function fmt(prefijo, modulo, grupo){
          const stock = Number(grupo.producto.stock) || 0;
          const badge = stock<=0 ? '<span class="badge badge-red">0 ud.</span>' : (stock<5 ? `<span class="badge badge-amber">${stock} ud.</span>` : `<span class="badge badge-green">${stock} ud.</span>`);
          return `<span class="ciclovida-stock-link" style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:2px;" data-goto-producto="${esc(grupo.producto.id)}" data-goto-producto-modulo="${modulo}" data-goto-producto-termino="${esc(item.modelo)}" data-goto-producto-buscar="${esc(grupo.producto.codigo || grupo.producto.nombre || '')}" title="Ver opciones para este producto">${esc(prefijo)} · ${esc(grupo.ubicacion)}</span> ${badge}`;
        }
        const lineas = [
          ...agrupar(productosADTI).map(g=> fmt('ADTI', 'inventario', g)),
          ...agrupar(productosISP).map(g=> fmt('ISP', 'inventario_isp', g)),
        ];
        if(!lineas.length) return '<span style="color:var(--text-faint)">—</span>';
        return `<span style="font-size:12px;white-space:normal;word-break:break-word;display:inline-block;">${lineas.join('<br>')}</span>`;
      },
      horizonte:v=>{
        const colores = {'2026-27':'badge-red','2027-28':'badge-amber','2028-29':'badge-blue','2030-31':'badge-amber','Retirada':'badge-gray'};
        return v ? `<span class="badge ${colores[v]||'badge-gray'}">${esc(v)}</span>` : '<span style="color:var(--text-faint)">—</span>';
      },
      estadoLifecycle:v=>v? `<span style="font-size:12px;white-space:normal;word-break:break-word;display:inline-block;">${esc(v)}</span>` : '<span style="color:var(--text-faint)">—</span>',
      prioridad:v=>{
        const colores = {'Alta':'badge-red','Media-alta':'badge-amber','Media':'badge-blue','Baja-media':'badge-gray','Reserva de contingencia':'badge-gray','Seguimiento':'badge-gray','Sin previsión':'badge-gray'};
        return v ? `<span class="badge ${colores[v]||'badge-gray'}">${esc(v)}</span>` : '<span style="color:var(--text-faint)">—</span>';
      },
      estadoRenovacion:v=>{
        const colores = {'Pendiente':'badge-red','Presupuestado':'badge-amber','En curso':'badge-blue','Completado':'badge-green','Descartado':'badge-gray'};
        return `<span class="badge ${colores[v]||'badge-red'}">${v||'Pendiente'}</span>`;
      },
    }
  },
};

const SECTION_ORDER = ['Principal','Módulos','Fibra Óptica','Infraestructura IT'];



/* ===== Los dos inventarios Ext funcionan igual que ADTI e ISP =====
   Mismos campos, columnas, búsqueda y herramientas (se copian de ADTI), con lo propio
   de cada uno: "Material de cliente" añade Cliente y Origen; "Stock Base" añade la
   cantidad que tiene que haber y cuánto falta. Se redefinen en su misma posición del menú. */
(function(){
  const A = MODULES.inventario;
  const antiguoExt = MODULES.inventario_ext, antiguoBase = MODULES.inventario_ext_base;
  const despuesDe = (arr, clave, nuevos)=>{ const i = arr.findIndex(x=> (Array.isArray(x) ? x[0] : x.key) === clave); const c = arr.slice(); c.splice(i+1, 0, ...nuevos); return c; };
  const tag = (txt, bg, fg)=> ()=> `<span class="cat-tag" style="background:${bg};color:${fg};font-weight:700;">${txt}</span>`;
  // Material de cliente
  MODULES.inventario_ext = {
    ...A, label:'Ext · Material de cliente', icon:'♻️', color:'#D97706',
    fields: despuesDe(A.fields, 'codigo', [
      {key:'cliente', label:'Cliente de origen', type:'text', datalist:true},
      {key:'origen', label:'Origen *', type:'select', options:['Usado de cliente','Retirado de cliente','Nuevo'], default:'Usado de cliente'},
    ]),
    columns: despuesDe(A.columns, 'nombre', [['cliente','Cliente','8%'],['origen','Origen','7%']]),
    search: [...A.search, 'cliente','origen'],
    render: { ...A.render, inventarioOrigen: tag('CLIENTE','#D9770633','#B45309'),
              cliente: v=> v ? `<span style="font-size:12px;">${esc(v)}</span>` : '',
              origen: antiguoExt.render.origen },
  };
  // Stock Base
  MODULES.inventario_ext_base = {
    ...A, label:'Ext · Stock Base', icon:'🏬', color:'#0F766E',
    fields: despuesDe(A.fields, 'stock', [{key:'stockMin', label:'Cantidad que tiene que haber', type:'number', default:1, min:0}]),
    columns: despuesDe(A.columns, 'stock', [['stockMin','Debe haber','6%'],['falta','Falta','5%']]),
    render: { ...A.render, inventarioOrigen: tag('BASE','#0F766E33','#0F766E'),
              stock: antiguoBase.render.stock, falta: antiguoBase.render.falta },
  };
})();

/* ===== La nota del producto se ve a simple vista en la tabla =====
   Si un producto tiene Notas (p.ej. "para aprovechar"), aparece debajo del nombre
   en un recuadro ámbar — sin tener que abrir la ficha. También se puede buscar por ella. */
(function(){
  INVENTARIO_KEYS.forEach(k=>{
    const m = MODULES[k]; if(!m || !m.render || !m.render.nombre) return;
    const base = m.render.nombre;
    m.render.nombre = function(v, item, ...resto){
      const html = base.call(this, v, item, ...resto);
      const nota = item && typeof item.notas === 'string' ? item.notas.trim() : '';
      if(!nota) return html;
      return html + `<span title="${esc(nota)}" style="display:block;margin-top:4px;padding:3px 8px;border-radius:8px;background:#FEF3C7;color:#92400E;font-size:11.5px;font-weight:600;line-height:1.3;white-space:normal;word-break:normal;overflow-wrap:break-word;max-width:340px;">📝 ${esc(nota.length>140 ? nota.slice(0,140)+'…' : nota)}</span>`;
    };
    if(Array.isArray(m.search) && m.search.indexOf('notas') === -1) m.search.push('notas');
  });
})();
