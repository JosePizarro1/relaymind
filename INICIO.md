# RelayMind · Inicio rápido

## ¿Dónde se ve dentro de Jira?

Abre **JIRA-PREVIEW.html** después de extraer el ZIP. Esta simulación incluye el menú exterior ilustrativo. La interfaz interna se compila con un adaptador de prueba. No se conecta a Jira, Confluence ni Rovo.

1. En Apps → RelayMind escribe OPS y pulsa Scan Jira.
2. En OPS / RelayMind se abre el mismo tablero con el proyecto ya seleccionado.
3. En OPS-311 pulsa Abrir RelayMind. Este panel contextual muestra el proceso y otros tickets relacionados.

Para la instalación real sigue los pasos de desarrollo de abajo. Forge instala la aplicación en el sitio de prueba. No necesitas una extensión en tu navegador. El sitio debe tener tickets completados y asignados para mostrar resultados reales. En la página global también puedes elegir Explore sample data.

## Desde el ZIP

Extrae toda la carpeta y abre DEMO.html con Chrome o Edge. No necesitas instalar nada para esta demo. La interfaz y la presentación están en inglés para el jurado.

1. En **Simulate absence** selecciona a Maya Chen. Observa el proceso sin cobertura.
2. Pulsa **Review priority process**, **Start handover** y **Use sample interview**.
3. Revisa las respuestas ficticias y marca la casilla. En la práctica escribe “Leo verificó el saldo sin duplicar el pago de prueba”. Marca la segunda casilla y guarda con **Save handover**.
4. Comprueba el cambio de 100 a 55, repite la simulación y descarga la guía en Markdown. **Reset demo** elimina las notas de ejemplo.

## Desarrollo en Windows o macOS

Abre la carpeta que contiene package.json en VS Code y ejecuta en la terminal, con Node.js 22 o 24 y npm disponibles.

```sh
node --version
npm ci
npm run verify
npm install -g @forge/cli@latest
forge login
forge whoami
```

Completa el acceso solo en tu terminal o navegador. Nunca pegues tokens en el chat, el repositorio ni el manifiesto. Para la primera instalación, el manifiesto contiene un ID de ejemplo. Registra una sola vez y elige el Developer Space RelayMind.

```sh
forge register RelayMind
forge lint
forge deploy -e development
forge install --demo-site -e development
```

Revisa los permisos y las condiciones que presente la CLI antes de continuar. Elige Jira como producto principal. Vincula Confluence solo si lo vas a probar. Si ya registraste la app, conserva tu ID local y omite el registro en las siguientes sesiones. No reemplaces el ID de una instalación existente. Para cambios, repite la compilación y el despliegue. Si cambian los permisos, actualiza la instalación mediante la CLI.

## Validación real pendiente

- Consulta **Cost dashboard** y verifica el acceso a Rovo y los límites del sitio antes de probar el agente. No se ha confirmado un saldo concreto.
- En Jira crea un proyecto de pruebas con dos responsables y varias incidencias terminadas del mismo componente. Abre Apps → RelayMind. Introduce la clave del proyecto y pulsa **Scan Jira**. La etiqueta debe cambiar de SAMPLE DATA a JIRA.
- Guarda un borrador. Repite el escaneo y comprueba que se conserva. Otra cuenta debe tener sus propios borradores.
- En Rovo selecciona RelayMind Coach y pregunta “What process in OPS needs a handover? Cite the tickets.” Sustituye OPS por tu clave. Comprueba las referencias en Jira.
- Si tienes Confluence conectado, usa un espacio de prueba restringido. Revisa la guía, introduce el ID numérico del espacio, confirma y verifica que la página omita las notas de práctica.
- Antes del concurso prueba la instalación de producción en un segundo sitio, habilita la distribución para los jueces, prepara el enlace y el video. El ZIP por sí solo no constituye una entrega en Devpost.

[Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/) · [Distribución](https://developer.atlassian.com/platform/forge/distribute-your-apps/)

## Práctica y ausencia simultánea

En el formulario aprobado, selecciona **Start blind rehearsal**. El reemplazo responde tres preguntas sin ver la guía en el panel. Con **Compare answers** el revisor contrasta las respuestas. **Record rehearsal** conserva en el borrador el resultado y los temas pendientes. Una práctica verbal por sí sola no baja el riesgo. Registra por separado una ejecución observada.

Después de guardar la práctica de Maya con Leo como reemplazo, abre **What if**, selecciona a Maya y en **Also away** elige a Leo. Comprueba qué procesos vuelven a quedar sin cobertura. El puntaje representa la situación habitual y la cobertura cambia con la simulación.
