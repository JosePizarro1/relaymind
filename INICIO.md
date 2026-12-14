# Instalar RelayMind en Jira Cloud

Usa Node.js 22 o 24 y npm. Abre una terminal en la carpeta donde está package.json.

```sh
npm ci
npm run jira
```

1. Indica tu dominio Jira Cloud, por ejemplo empresa.atlassian.net, o pulsa Enter para trabajar en un sitio de desarrollo alojado por Atlassian. Este último usa la opción --demo-site de Forge. Es un sitio real en la nube. El espacio de desarrollador y el sitio Jira son independientes.
2. Completa el acceso en la terminal. Si Forge pide un token, créalo en tu cuenta Atlassian y úsalo solo en el campo seguro del CLI. Nunca lo publiques en el chat o Git. Si ya iniciaste sesión usa `npm run jira -- --connected`.
3. En el registro selecciona RelayMind como Developer Space. Conserva el ID local en manifest.yml. Si ya tienes una app registrada en otra copia del proyecto, reutiliza su ID antes de iniciar para evitar duplicados.
4. Forge validará el manifiesto, desplegará en development y solicitará instalar en Jira. Revisa los permisos y confirma el sitio. Necesitas autorización para instalar aplicaciones.
5. Abre Apps → RelayMind en ese Jira. Usa la clave de un proyecto que tenga incidencias terminadas y asignadas. Sin esos datos no se podrá medir cobertura.
6. En el mismo sitio comprueba RelayMind Coach en Rovo. El acceso depende de la configuración del sitio. Confluence es opcional y requiere acceso al espacio de destino.

Para actualizar una instalación existente del mismo sitio conserva el ID registrado y ejecuta `npm run jira -- --connected --upgrade`. Si Forge pide un cambio de permisos revísalo. No se publica en producción ni en Devpost.

[Crear token de Atlassian](https://id.atlassian.com/manage-profile/security/api-tokens) · [Forge CLI](https://developer.atlassian.com/platform/forge/cli-reference/install/)

Para habilitar Confluence, después de instalar Jira ejecuta `forge install -e development -p Confluence -s empresa.atlassian.net` con el dominio del mismo sitio de desarrollo. Comprueba ambas conexiones con `forge install list -e development`. RelayMind usa el permiso de lectura de usuarios de Jira para verificar la identidad de quien guarda el borrador de Rovo cuando la acción llega sin identificador de cuenta.
